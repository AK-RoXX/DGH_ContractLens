"""
ChromaDB vector store service.
Uses ChromaDB's built-in ONNX embedding function (all-MiniLM-L6-v2 via onnxruntime)
— no external API calls needed for embeddings.
Swap this service for Pinecone/Qdrant in production by matching the interface.
"""
import uuid
import logging
from typing import List, Dict

import chromadb

logger = logging.getLogger(__name__)


class VectorStoreService:
    """
    Wrapper around ChromaDB for storing and querying contract chunk embeddings.
    Each contract gets its own named collection.
    ChromaDB handles all embedding internally via its default ONNX model.
    """

    def __init__(self, persist_dir: str = "./chroma_db"):
        self.client = chromadb.PersistentClient(path=persist_dir)

    def _collection_name(self, contract_id: str) -> str:
        """Normalize contract UUID to a valid ChromaDB collection name."""
        return f"contract_{contract_id.replace('-', '_')}"

    def index_contract(self, contract_id: str, chunks: List[Dict]) -> None:
        """
        Creates (or recreates) a ChromaDB collection for the contract
        and stores all chunks. ChromaDB automatically embeds the documents
        using its built-in all-MiniLM-L6-v2 ONNX model.

        Args:
            contract_id: UUID string of the contract.
            chunks: List of {"page_number", "text", "chunk_index"} dicts.
        """
        name = self._collection_name(contract_id)

        # Drop existing collection to allow re-indexing
        try:
            self.client.delete_collection(name)
        except Exception:
            pass

        collection = self.client.create_collection(
            name=name,
            metadata={"hnsw:space": "cosine"},
        )

        if not chunks:
            return

        ids = [str(uuid.uuid4()) for _ in chunks]
        documents = [c["text"] for c in chunks]
        metadatas = [
            {"page_number": c["page_number"], "chunk_index": c["chunk_index"]}
            for c in chunks
        ]

        # ChromaDB embeds the documents automatically using its built-in model
        collection.add(ids=ids, documents=documents, metadatas=metadatas)
        logger.info(f"Indexed {len(chunks)} chunks for contract {contract_id}")

    def search(self, contract_id: str, query: str, top_k: int = 5) -> List[Dict]:
        """
        Performs semantic search using a plain-text query.
        ChromaDB embeds the query automatically and returns the top-K
        most similar chunks.

        Returns:
            List of {"document": str, "metadata": dict, "distance": float}
        """
        name = self._collection_name(contract_id)

        try:
            collection = self.client.get_collection(name)
        except Exception:
            logger.warning(f"No ChromaDB collection found for contract {contract_id}")
            return []

        count = collection.count()
        if count == 0:
            return []

        results = collection.query(
            query_texts=[query],
            n_results=min(top_k, count),
            include=["documents", "metadatas", "distances"],
        )

        chunks = []
        for i in range(len(results["ids"][0])):
            chunks.append({
                "document": results["documents"][0][i],
                "metadata": results["metadatas"][0][i],
                "distance": results["distances"][0][i],
            })

        return chunks

    def delete_contract(self, contract_id: str) -> None:
        """Removes the contract's vector collection from ChromaDB."""
        name = self._collection_name(contract_id)
        try:
            self.client.delete_collection(name)
            logger.info(f"Deleted ChromaDB collection for contract {contract_id}")
        except Exception:
            pass
