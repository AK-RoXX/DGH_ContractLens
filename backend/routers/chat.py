"""
Chat router — manages RAG-powered chat sessions scoped to contracts.
Each session maintains conversation history for multi-turn dialogue.
Enforces authentication and scopes conversation history to contract owners.
"""
import json
import logging
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import Session, select

from config import settings
from database.config import get_session
from database.models import Contract, ChatSession, Message, Clause, Risk
from services.gemini import GeminiService
from services.vector_store import VectorStoreService
from services.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/chat", tags=["Chat"])


class CreateSessionRequest(BaseModel):
    contract_id: str
    title: str = "New Chat"


class ChatRequest(BaseModel):
    session_id: str
    query: str


def _get_gemini() -> GeminiService:
    return GeminiService(settings.GEMINI_API_KEY)


def _get_vector_store() -> VectorStoreService:
    return VectorStoreService(
        persist_dir=settings.CHROMA_DIR,
        pinecone_api_key=settings.PINECONE_API_KEY,
        index_name=settings.PINECONE_INDEX_NAME,
        gemini_api_key=settings.GEMINI_API_KEY,
    )


def _verify_session_ownership(chat_session: ChatSession, session: Session, current_user: dict) -> Contract:
    """Verifies that the session belongs to a contract owned by the current user."""
    contract = session.get(Contract, chat_session.contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    user_id = current_user.get("sub")
    if user_id and contract.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to this chat session.",
        )
    return contract


# ──────────────────────────────────────────────────────────────────────────────
# POST /api/chat/sessions — Create a chat session
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/sessions", status_code=201, response_model=ChatSession)
def create_session(
    body: CreateSessionRequest,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    """Creates a new chat session for a contract owned by the calling user."""
    contract = session.get(Contract, body.contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    user_id = current_user.get("sub")
    if user_id and contract.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. You can only chat with your own contracts."
        )

    if contract.status != "completed":
        raise HTTPException(
            409,
            detail="Contract must be fully processed before starting a chat session.",
        )

    chat_session = ChatSession(
        contract_id=body.contract_id,
        title=body.title,
    )
    session.add(chat_session)
    session.commit()
    session.refresh(chat_session)
    return chat_session


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/chat/sessions/{session_id}/messages — Fetch message history
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/sessions/{session_id}/messages", response_model=List[Message])
def get_messages(
    session_id: str,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    """Returns all messages in a chat session ordered chronologically."""
    chat_session = session.get(ChatSession, session_id)
    if not chat_session:
        raise HTTPException(404, detail="Chat session not found.")

    _verify_session_ownership(chat_session, session, current_user)

    messages = session.exec(
        select(Message)
        .where(Message.session_id == session_id)
        .order_by(Message.created_at)
    ).all()
    return messages


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/chat/sessions — List all sessions for a contract
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/sessions", response_model=List[ChatSession])
def list_sessions(
    contract_id: str,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    """Returns all chat sessions for a contract."""
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    user_id = current_user.get("sub")
    if user_id and contract.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied."
        )

    sessions = session.exec(
        select(ChatSession)
        .where(ChatSession.contract_id == contract_id)
        .order_by(ChatSession.created_at.desc())
    ).all()
    return sessions


# ──────────────────────────────────────────────────────────────────────────────
# POST /api/chat — Send a message and get an AI response
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/")
def chat(
    body: ChatRequest,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    """
    Processes a user message using the RAG pipeline:
      1. Load and authorize chat session and contract
      2. Retrieve vectors from Pinecone Cloud / ChromaDB
      3. Call Gemini 2.5 Flash Q&A
      4. Persist messages and return response
    """
    # Validate session & ownership
    chat_session = session.get(ChatSession, body.session_id)
    if not chat_session:
        raise HTTPException(404, detail="Chat session not found.")

    contract = _verify_session_ownership(chat_session, session, current_user)
    if contract.status != "completed":
        raise HTTPException(409, detail="Contract is not fully processed.")

    # Load conversation history
    history = session.exec(
        select(Message)
        .where(Message.session_id == body.session_id)
        .order_by(Message.created_at)
    ).all()

    history_dicts = [{"sender": m.sender, "content": m.content} for m in history]

    # RAG search (using unified VectorStoreService supporting Pinecone & Chroma)
    chunks = _get_vector_store().search(contract.id, body.query, top_k=5)

    if not chunks:
        logger.warning(f"No chunks retrieved from vector index for contract {contract.id}")

    # Load pre-computed analysis from SQL database
    db_clauses = session.exec(select(Clause).where(Clause.contract_id == contract.id)).all()
    db_risks = session.exec(select(Risk).where(Risk.contract_id == contract.id)).all()

    clauses_list = [c.model_dump() for c in db_clauses]
    risks_list = [r.model_dump() for r in db_risks]

    # Get AI response
    result = _get_gemini().chat_with_context(
        chunks,
        history_dicts,
        body.query,
        clauses=clauses_list,
        risks=risks_list
    )

    # Persist user message
    user_msg = Message(
        session_id=body.session_id,
        sender="user",
        content=body.query,
    )
    session.add(user_msg)

    # Persist AI response with citations
    ai_msg = Message(
        session_id=body.session_id,
        sender="ai",
        content=result["answer"],
        citations=json.dumps(result.get("citations", [])),
    )
    session.add(ai_msg)
    session.commit()
    session.refresh(ai_msg)

    return {
        "message_id": ai_msg.id,
        "answer": result["answer"],
        "citations": result.get("citations", []),
    }
