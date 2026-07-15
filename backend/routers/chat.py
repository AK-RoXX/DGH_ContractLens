"""
Chat router — manages RAG-powered chat sessions scoped to contracts.
Each session maintains conversation history for multi-turn dialogue.
"""
import json
import logging
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from config import settings
from database.config import get_session
from database.models import Contract, ChatSession, Message
from services.gemini import GeminiService
from services.vector_store import VectorStoreService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/chat", tags=["Chat"])


# ──────────────────────────────────────────────────────────────────────────────
# Request / Response schemas
# ──────────────────────────────────────────────────────────────────────────────

class CreateSessionRequest(BaseModel):
    contract_id: str
    title: str = "New Chat"


class ChatRequest(BaseModel):
    session_id: str
    query: str


# ──────────────────────────────────────────────────────────────────────────────
# POST /api/chat/sessions — Create a chat session
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/sessions", status_code=201, response_model=ChatSession)
def create_session(body: CreateSessionRequest, session: Session = Depends(get_session)):
    """Creates a new chat session for a contract."""
    contract = session.get(Contract, body.contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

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
def get_messages(session_id: str, session: Session = Depends(get_session)):
    """Returns all messages in a chat session ordered chronologically."""
    chat_session = session.get(ChatSession, session_id)
    if not chat_session:
        raise HTTPException(404, detail="Chat session not found.")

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
def list_sessions(contract_id: str, session: Session = Depends(get_session)):
    """Returns all chat sessions for a contract."""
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
def chat(body: ChatRequest, session: Session = Depends(get_session)):
    """
    Processes a user message using the RAG pipeline:
      1. Load chat session and contract
      2. Embed user query via text-embedding-004
      3. Search ChromaDB for top-5 relevant contract chunks
      4. Call Gemini 2.5 Flash with chunks + conversation history
      5. Persist user and AI messages to PostgreSQL
      6. Return AI response with citations
    """
    # Validate session
    chat_session = session.get(ChatSession, body.session_id)
    if not chat_session:
        raise HTTPException(404, detail="Chat session not found.")

    contract = session.get(Contract, chat_session.contract_id)
    if not contract or contract.status != "completed":
        raise HTTPException(409, detail="Contract is not fully processed.")

    # Load conversation history
    history = session.exec(
        select(Message)
        .where(Message.session_id == body.session_id)
        .order_by(Message.created_at)
    ).all()

    history_dicts = [{"sender": m.sender, "content": m.content} for m in history]

    # RAG: search ChromaDB by text (ChromaDB embeds the query automatically)
    vector_store = VectorStoreService(settings.CHROMA_DIR)
    chunks = vector_store.search(contract.id, body.query, top_k=5)

    if not chunks:
        logger.warning(f"No chunks found in ChromaDB for contract {contract.id}")

    # Get AI response
    result = gemini.chat_with_context(chunks, history_dicts, body.query)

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
