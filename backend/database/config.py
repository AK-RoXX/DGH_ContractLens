from sqlmodel import SQLModel, create_engine, Session
from config import settings
from typing import Generator

# Create engine — pool_pre_ping=True is recommended for Neon serverless PostgreSQL
# which suspends idle connections, causing connection drops on wake.
engine = create_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=10,
)


def init_db() -> None:
    """
    Creates all SQLModel table schemas in the database.
    Called once on application startup.
    """
    # Import models here so SQLModel.metadata is populated before create_all
    import database.models  # noqa: F401
    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    """
    FastAPI dependency that provides a transactional database session.
    Automatically commits on success and rolls back on error.
    """
    with Session(engine) as session:
        yield session
