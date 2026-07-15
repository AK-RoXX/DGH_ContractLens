import uuid
from datetime import datetime
from typing import Optional
from sqlmodel import SQLModel, Field


class Contract(SQLModel, table=True):
    """
    Stores metadata, extracted text, AI-generated summaries, and
    granular processing progress for each uploaded contract document.
    """
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    title: str
    file_path: str
    file_type: str                      # "PDF" | "DOCX"
    status: str = "pending"             # pending | processing | completed | failed

    # Rate limiting & auditing
    client_ip: Optional[str] = Field(default=None)
    user_id: Optional[str] = Field(default=None, index=True)

    # Processing progress (updated by background task)
    processing_step: str = "pending"    # human-readable current step
    progress_pct: int = 0               # 0–100
    page_count: int = 0
    chunk_count: int = 0
    error_message: Optional[str] = Field(default=None)

    # AI-generated content
    raw_text: Optional[str] = Field(default=None)
    executive_summary: Optional[str] = Field(default=None)
    legal_summary: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Clause(SQLModel, table=True):
    """A structured legal clause identified by the Clause Detection agent."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    contract_id: str = Field(foreign_key="contract.id", index=True)
    clause_type: str
    extracted_text: str
    explanation: str
    confidence_score: float = 0.5
    page_number: int = 1
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Risk(SQLModel, table=True):
    """A legal risk or vulnerability identified by the Risk Analysis agent."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    contract_id: str = Field(foreign_key="contract.id", index=True)
    severity: str                       # "High" | "Medium" | "Low"
    example_text: str
    reason: str
    recommendation: str
    page_number: int = 1
    created_at: datetime = Field(default_factory=datetime.utcnow)


class ChatSession(SQLModel, table=True):
    """A conversation session scoped to a specific contract."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    contract_id: str = Field(foreign_key="contract.id", index=True)
    title: str = "New Chat"
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Message(SQLModel, table=True):
    """A single message within a chat session."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    session_id: str = Field(foreign_key="chatsession.id", index=True)
    sender: str                         # "user" | "ai"
    content: str
    citations: Optional[str] = Field(default=None)   # JSON-encoded citation list
    created_at: datetime = Field(default_factory=datetime.utcnow)


class ContractComparison(SQLModel, table=True):
    """
    Stores the result of comparing two contract versions (V1 vs V2).
    All analysis fields are JSON-encoded strings for broad PostgreSQL compatibility.
    """
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    contract_v1_id: str = Field(foreign_key="contract.id", index=True)
    contract_v2_id: str = Field(foreign_key="contract.id", index=True)
    user_id: Optional[str] = Field(default=None, index=True)
    status: str = "processing"          # processing | completed | failed

    # Text-level diff stats (JSON)
    diff_summary: Optional[str] = Field(default=None)

    # Gemini semantic analysis outputs (JSON)
    semantic_analysis: Optional[str] = Field(default=None)   # narrative string
    obligation_changes: Optional[str] = Field(default=None)  # [{change_type, description, impact}]
    clause_delta: Optional[str] = Field(default=None)        # {added, removed, modified}
    risk_delta: Optional[str] = Field(default=None)          # {new_high, new_medium, resolved, overall}

    error_message: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow)
