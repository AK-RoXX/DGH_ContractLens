"""
Text extraction service for PDF and DOCX files.
Extracts page-aware text and splits into overlapping chunks for embedding.
Chunk size is adaptive based on total document length for optimal performance
on both small (< 20 pages) and large (60–100+ pages) contracts.
"""
import logging
from typing import List, Dict

logger = logging.getLogger(__name__)


def extract_text_from_pdf(file_path: str) -> List[Dict]:
    """
    Extracts text from a digital PDF file page by page using PyMuPDF.
    Returns: [{"page_number": int, "text": str}, ...]
    """
    import fitz  # PyMuPDF

    pages = []
    try:
        doc = fitz.open(file_path)
        for i, page in enumerate(doc):
            text = page.get_text("text")
            if text.strip():
                pages.append({"page_number": i + 1, "text": text.strip()})
        doc.close()
    except Exception as e:
        logger.error(f"PDF extraction failed for {file_path}: {e}")
        raise
    return pages


def extract_text_from_docx(file_path: str) -> List[Dict]:
    """
    Extracts text from a DOCX file, grouping paragraphs into pseudo-pages
    of 40 paragraphs each (DOCX has no explicit page breaks via python-docx).
    Returns: [{"page_number": int, "text": str}, ...]
    """
    from docx import Document

    pages = []
    try:
        doc = Document(file_path)
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        page_size = 40
        for i in range(0, len(paragraphs), page_size):
            pages.append({
                "page_number": (i // page_size) + 1,
                "text": "\n".join(paragraphs[i : i + page_size]),
            })
    except Exception as e:
        logger.error(f"DOCX extraction failed for {file_path}: {e}")
        raise
    return pages


def _adaptive_chunk_params(total_pages: int):
    """
    Returns (chunk_size, overlap) tuned to document length.
    Larger docs get bigger chunks → fewer embeddings → faster indexing.
    """
    if total_pages < 20:
        return 1200, 200   # fine-grained for short contracts
    elif total_pages < 60:
        return 2000, 300   # balanced for medium contracts
    else:
        return 3000, 400   # coarse for 60–100+ page contracts


def chunk_text(pages: List[Dict]) -> List[Dict]:
    """
    Splits page-aware text into overlapping chunks for vector embedding.
    Chunk size is chosen automatically based on total page count.
    Each chunk retains its source page_number for RAG citations.

    Returns: [{"page_number": int, "text": str, "chunk_index": int}, ...]
    """
    total_pages = len(pages)
    chunk_size, overlap = _adaptive_chunk_params(total_pages)
    logger.info(
        f"Chunking {total_pages} pages with chunk_size={chunk_size}, overlap={overlap}"
    )

    chunks = []
    chunk_index = 0

    for page in pages:
        text = page["text"]
        page_num = page["page_number"]
        if not text.strip():
            continue

        start = 0
        while start < len(text):
            end = start + chunk_size
            chunk = text[start:end].strip()
            if chunk:
                chunks.append({
                    "page_number": page_num,
                    "text": chunk,
                    "chunk_index": chunk_index,
                })
                chunk_index += 1
            start += chunk_size - overlap

    return chunks


def get_full_text(pages: List[Dict]) -> str:
    """Concatenates all page texts into a single string for LLM analysis."""
    return "\n\n".join(p["text"] for p in pages)
