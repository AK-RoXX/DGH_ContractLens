"""
Vector store service supporting both local ChromaDB (local development)
and Pinecone Cloud (production serverless Vercel deployments).

Uses Pinecone's native Inference API with llama-text-embed-v2 for cloud embeddings.
"""
import uuid
import logging
from typing import List, Dict, Optional

from pinecone import Pinecone

try:
    import chromadb
except ImportError:
    chromadb = None

logger = logging.getLogger(__name__)


class VectorStoreService:
    def __init__(
        self,
        persist_dir: str = "./chroma_db",
        pinecone_api_key: str = "",
        index_name: str = "contractlens",
        gemini_api_key: str = "",
    ):
        self.use_pinecone = bool(pinecone_api_key and index_name)
        self.index_name = index_name
        self.gemini_api_key = gemini_api_key

        if self.use_pinecone:
            logger.info("Initializing cloud Pinecone vector store service.")
            self.pc = Pinecone(api_key=pinecone_api_key)
            self.index = self.pc.Index(index_name)
        else:
            logger.info("Initializing local ChromaDB vector store service.")
            if chromadb is None:
                raise ImportError(
                    "ChromaDB is not installed. To run the application locally without Pinecone, "
                    "please install it by running: pip install chromadb"
                )
            self.chroma_client = chromadb.PersistentClient(path=persist_dir)

    def _namespace_name(self, contract_id: str) -> str:
        """Standardizes namespace string for Pinecone / collection name for Chroma."""
        return f"contract_{contract_id.replace('-', '_')}"

    def _get_pinecone_embeddings(self, texts: List[str], input_type: str = "passage") -> List[List[float]]:
        """Calls Pinecone's Inference API to generate embeddings using llama-text-embed-v2."""
        if not texts:
            return []

        # Batch in sizes of 30 to prevent payload limits
        batch_size = 30
        all_embeddings = []

        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            response = self.pc.inference.embed(
                model="llama-text-embed-v2",
                inputs=batch,
                parameters={
                    "input_type": input_type,
                    "truncate": "END"
                }
            )
            # Response is a list of embedding objects with a 'values' attribute/key
            batch_vectors = [item["values"] for item in response]
            all_embeddings.extend(batch_vectors)

        return all_embeddings

    def index_contract(self, contract_id: str, chunks: List[Dict]) -> None:
        """
        Generates embeddings and indexes contract chunks in Pinecone or ChromaDB.
        """
        ns = self._namespace_name(contract_id)

        if not chunks:
            return

        if self.use_pinecone:
            logger.info(f"Indexing {len(chunks)} chunks in Pinecone namespace: {ns}")
            documents = [c["text"] for c in chunks]
            
            # 1. Generate cloud Llama embeddings via Pinecone Inference API
            embeddings = self._get_pinecone_embeddings(documents, input_type="passage")
            
            # 2. Package Pinecone payloads
            vectors = []
            for i, chunk in enumerate(chunks):
                vectors.append({
                    "id": str(uuid.uuid4()),
                    "values": embeddings[i],
                    "metadata": {
                        "text": chunk["text"],
                        "page_number": chunk["page_number"],
                        "chunk_index": chunk["chunk_index"],
                    }
                })

            # 3. Upsert to Pinecone
            self.index.upsert(vectors=vectors, namespace=ns)
            logger.info(f"Successfully upserted vectors to Pinecone for contract {contract_id}")
        else:
            # Fallback to local Chroma
            # Drop existing collection to allow re-indexing
            try:
                self.chroma_client.delete_collection(ns)
            except Exception:
                pass

            collection = self.chroma_client.create_collection(
                name=ns,
                metadata={"hnsw:space": "cosine"},
            )

            ids = [str(uuid.uuid4()) for _ in chunks]
            documents = [c["text"] for c in chunks]
            metadatas = [
                {"page_number": c["page_number"], "chunk_index": c["chunk_index"]}
                for c in chunks
            ]
            collection.add(ids=ids, documents=documents, metadatas=metadatas)
            logger.info(f"Successfully indexed {len(chunks)} chunks in local Chroma collection {ns}")

    def search(self, contract_id: str, query: str, top_k: int = 5) -> List[Dict]:
        """
        Finds the top-K semantically similar chunks for a contract.
        """
        ns = self._namespace_name(contract_id)

        if self.use_pinecone:
            try:
                # 1. Embed query via Pinecone Inference API (type="query")
                query_vector = self._get_pinecone_embeddings([query], input_type="query")[0]
                
                # 2. Query Pinecone
                response = self.index.query(
                    namespace=ns,
                    vector=query_vector,
                    top_k=top_k,
                    include_metadata=True
                )
                
                chunks = []
                for match in response.get("matches", []):
                    meta = match.get("metadata", {})
                    chunks.append({
                        "document": meta.get("text", ""),
                        "metadata": {
                            "page_number": meta.get("page_number", 1),
                            "chunk_index": meta.get("chunk_index", 0),
                        },
                        # Distance proxy
                        "distance": 1.0 - match.get("score", 0.0),
                    })
                return chunks
            except Exception as e:
                logger.error(f"Pinecone query failure for {contract_id}: {e}")
                return []
        else:
            # Fallback to local Chroma
            try:
                collection = self.chroma_client.get_collection(ns)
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
        """Removes all indexed chunks associated with this contract."""
        ns = self._namespace_name(contract_id)
        if self.use_pinecone:
            try:
                self.index.delete(delete_all=True, namespace=ns)
                logger.info(f"Deleted Pinecone namespace: {ns}")
            except Exception as e:
                logger.warning(f"Could not delete Pinecone namespace: {e}")
        else:
            try:
                self.chroma_client.delete_collection(ns)
                logger.info(f"Deleted ChromaDB collection: {ns}")
            except Exception:
                pass
