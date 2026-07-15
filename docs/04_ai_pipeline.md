# AI Pipeline & RAG Specification

This document details the text processing, embedding, storage, and retrieval workflows of ContractLens AI.

---

## 1. Pipeline Architecture

The pipeline processes raw contract files (PDF and DOCX) to build a semantic knowledge graph for risk assessment, clause extraction, and interactive retrieval.

```
+------------------+
|  Upload Contract |
+------------------+
         |
         v
+------------------+       No (Digital)       +---------------------+
| Is Scanned PDF?  |------------------------->|   PyMuPDF Parser    |
+------------------+                          +---------------------+
         | Yes                                           |
         v                                               v
+------------------+                          +---------------------+
| OCR Extraction   |<-------------------------|  Layout Extraction  |
|  (Tesseract /    |                          |   (Unstructured)    |
|   Unstructured)  |                          +---------------------+
+------------------+                                     |
         |                                               |
         +-----------------------+-----------------------+
                                 |
                                 v
                      +---------------------+
                      |    Text Cleaning    |
                      +---------------------+
                                 |
                                 v
                      +---------------------+
                      |  Semantic Chunking  |
                      +---------------------+
                                 |
                                 v
                      +---------------------+
                      |   BAAI BGE-M3       |
                      |   Embeddings        |
                      +---------------------+
                                 |
                                 v
                      +---------------------+
                      | Vector Database     |
                      | (Pinecone / Qdrant) |
                      +---------------------+
```

---

## 2. Pipeline Stages

### 2.1 File Upload & Verification
- Original contract files are uploaded via the FastAPI endpoint and written directly to a private bucket in **Supabase Storage**.
- Files are parsed based on MIME-type:
  - **DOCX**: Handled using specialized Python DOCX libraries (e.g., `python-docx`).
  - **PDF**: Verified for scanned status (raster images vs. text layers).

### 2.2 OCR and Text Extraction
- **Digital PDFs**: Extracted using **PyMuPDF** for rapid, precise structure mapping.
- **Scanned PDFs**: Routed through **Tesseract OCR** inside a layout-preserving container.
- **Layout Structuring**: **Unstructured** parses complex layout structures (tables, signatures, headings).
- **Text Cleaning**: A post-processing utility strips header/footer clutter, page numbering noise, and repairs broken hyphenations.

### 2.3 Semantic Chunking
- Standard token/character limit chunking often splits clauses mid-sentence. ContractLens AI uses **Semantic Chunking**.
- **Chunk Size**: Target limit of ~500 tokens.
- **Chunk Overlap**: Dynamic overlap of ~100 tokens, boundaries aligning with sentence closures to prevent semantic cutoff.
- **Hierarchical metadata**: Each chunk is annotated with:
  - `page_number`
  - `paragraph_number`
  - `sentence_range`
  - `parent_section_heading` (if detected)

### 2.4 Embedding Generation
- **Model**: **BAAI BGE-M3** (Beijing Academy of Artificial Intelligence).
- **Rationale**: BGE-M3 supports dense vector retrieval, sparse text weights, and multi-vector representations, making it optimal for multi-lingual and domain-specific legal terminology.

### 2.5 Vector Database
- **Provider**: **Pinecone** (serverless) or **Qdrant**.
- **Vector Dimension**: 1024 (standard for BGE-M3 dense vectors).
- **Index Type**: Cosine Similarity.

---

## 3. Retrieval & RAG Strategy

```
User Query
    |
    v
+------------------+
|  Hybrid Query    |
+------------------+
    |
    +-----> Dense Search (Cosine similarity matching on BGE-M3 vectors)
    |
    +-----> Sparse Search (BM25 lexical matches for precise terms like "NDA", clause titles)
    |
    v
+------------------+
| Reciprocal Rank  |
| Fusion (RRF)     |
+------------------+
    |
    v
+------------------+
|   Top-K Chunks   |
|   Re-ranking     |
+------------------+
    |
    v
+------------------+
| LLM Synthesis    |
| (Claude 4 /      |
|  Gemini 2.5)     |
+------------------+
    |
    v
Response + Citations (Page, Paragraph, Sentence)
```

### 3.1 Hybrid Search
- To fetch highly specific legal provisions, the pipeline combines:
  - **Dense Search**: Captures semantic context and meaning.
  - **Sparse Search (BM25)**: Captures exact lexical tokens (e.g., specific section numbers, acronyms, or monetary values).
- Combined using Reciprocal Rank Fusion (RRF) to retrieve the top 10 most relevant chunks.

### 3.2 Citation Strategy
- The prompt sent to the LLM requires it to match any claim with a citation ID corresponding to the retrieved chunk.
- The **Citation Agent** maps citation IDs to database metadata and formats them as clickable links on the frontend: `[Page 4, Paragraph 2, Sentence 3-5]`.