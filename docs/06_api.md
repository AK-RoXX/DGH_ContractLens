# API Specifications

This document defines the REST API endpoints exposed by the ContractLens AI backend gateway (FastAPI).

---

## 1. Global Specifications

- **Base URL**: `https://api.contractlens.ai/v1` or local dev `http://localhost:8000/v1`
- **Content Type**: `application/json` (except for file uploads, which use `multipart/form-data`)
- **Authentication**: All endpoints expect a Bearer Token in the `Authorization` header: `Authorization: Bearer <clerk_jwt_token>`
- **Validation**: Strict schema validation using Pydantic models. Unrecognized fields are ignored, and missing required fields trigger a `422 Unprocessable Entity` error.

---

## 2. API Endpoints

### 2.1 POST `/contracts`
Uploads a contract file and triggers the async background processing pipeline.
- **Request Content-Type**: `multipart/form-data`
- **Request Body**:
  - `file`: Binary file (PDF or DOCX), max size 25MB.
  - `project_id`: (UUID, Optional) To associate with an existing project.
  - `title`: (String, Optional) Overrides default file name.
- **Authentication**: Bearer Token (Required).
- **Success Response**: `202 Accepted`
  ```json
  {
    "contract_id": "c1a23b45-67c8-90d1-e2f3-4567890abcde",
    "status": "pending",
    "message": "Contract upload accepted. Processing started in background."
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: Unsupported file extension (only `.pdf` and `.docx` are allowed).
  - `401 Unauthorized`: Missing or expired authentication token.
  - `413 Payload Too Large`: Uploaded file exceeds 25MB.
  - `422 Unprocessable Entity`: Validation failure on parameters.

---

### 2.2 GET `/contracts`
Retrieves a list of metadata for all contracts under the user's active organization workspace.
- **Query Parameters**:
  - `project_id` (UUID, Optional): Filter contracts by project.
  - `limit` (Integer, Optional): Default `20`.
  - `offset` (Integer, Optional): Default `0`.
- **Authentication**: Bearer Token (Required).
- **Success Response**: `200 OK`
  ```json
  [
    {
      "id": "c1a23b45-67c8-90d1-e2f3-4567890abcde",
      "project_id": "p9b87a65-43c2-10d0-e1f0-9876543abcde",
      "title": "VendorAgreement_Final.pdf",
      "status": "completed",
      "file_type": "PDF",
      "storage_url": "https://storage.supabase.co/.../VendorAgreement_Final.pdf",
      "uploaded_by": "u8f76e54-32d1-09c0-b1a0-1234567abcde",
      "created_at": "2026-07-14T09:24:00Z"
    }
  ]
  ```
- **Error Responses**:
  - `401 Unauthorized`: Missing or invalid token.

---

### 2.3 DELETE `/contracts/{contract_id}`
Deletes a contract, its stored file in Supabase Storage, its database records (clauses, risks, chunks), and its vector embeddings in Pinecone/Qdrant.
- **Path Parameters**:
  - `contract_id` (UUID): Target contract identifier.
- **Authentication**: Bearer Token (Required, requires `Admin` or `Reviewer` role).
- **Success Response**: `200 OK`
  ```json
  {
    "message": "Contract and all associated resources deleted successfully.",
    "contract_id": "c1a23b45-67c8-90d1-e2f3-4567890abcde"
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: Token is invalid.
  - `403 Forbidden`: User does not have permissions to delete resources.
  - `404 Not Found`: Contract ID does not exist.

---

### 2.4 POST `/chat`
Sends a query to interact with the contract using RAG and returns a cited response.
- **Request Body**:
  ```json
  {
    "project_id": "p9b87a65-43c2-10d0-e1f0-9876543abcde",
    "session_id": "s8a76b54-32c1-09d0-e1f0-9876543abcde",
    "query": "What is the liability cap in this contract?"
  }
  ```
- **Authentication**: Bearer Token (Required).
- **Success Response**: `200 OK`
  ```json
  {
    "session_id": "s8a76b54-32c1-09d0-e1f0-9876543abcde",
    "response": "The liability is capped at the total amount paid under the contract during the 12-month period preceding the claim.",
    "citations": [
      {
        "chunk_id": "ck345b67-89d0-12e3-f4a5-6789012abcde",
        "page_number": 12,
        "paragraph_number": 3,
        "text_snippet": "In no event shall either party's liability exceed the fees paid in the twelve (12) months preceding the incident..."
      }
    ]
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: Invalid authorization.
  - `404 Not Found`: Chat session or project not found.

---

### 2.5 POST `/compare`
Compares two contract versions and identifies variations in provisions and obligations.
- **Request Body**:
  ```json
  {
    "project_id": "p9b87a65-43c2-10d0-e1f0-9876543abcde",
    "contract_v1_id": "c1a23b45-67c8-90d1-e2f3-4567890abcde",
    "contract_v2_id": "c2b34c56-78d9-01e2-f3a4-5678901abcde"
  }
  ```
- **Authentication**: Bearer Token (Required).
- **Success Response**: `200 OK`
  ```json
  {
    "project_id": "p9b87a65-43c2-10d0-e1f0-9876543abcde",
    "diff": {
      "added_clauses": [
        {
          "clause_type": "Non-Compete",
          "text": "Consultant shall not compete within 50 miles of client's offices.",
          "page_number": 14
        }
      ],
      "deleted_clauses": [],
      "changed_obligations": [
        {
          "clause_type": "Indemnity",
          "v1_text": "Supplier limits liability to $10,000.",
          "v2_text": "Supplier limits liability to total contract values.",
          "explanation": "The supplier has increased their maximum liability threshold from a fixed sum to the total value of the contract."
        }
      ]
    }
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: One of the contracts is still processing or belongs to different projects.
  - `404 Not Found`: Contract IDs not found.

---

### 2.6 POST `/report`
Retrieves or triggers the compile run for a detailed PDF/DOCX risk report.
- **Request Body**:
  ```json
  {
    "contract_id": "c1a23b45-67c8-90d1-e2f3-4567890abcde",
    "format": "PDF"
  }
  ```
- **Authentication**: Bearer Token (Required).
- **Success Response**: `200 OK`
  ```json
  {
    "contract_id": "c1a23b45-67c8-90d1-e2f3-4567890abcde",
    "format": "PDF",
    "export_url": "https://storage.supabase.co/.../ContractLens_RiskReport_c1a23.pdf",
    "generated_at": "2026-07-14T09:24:50Z"
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: Format must be `PDF` or `DOCX`.
  - `404 Not Found`: Contract ID does not exist.