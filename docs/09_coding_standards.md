# Coding Standards & Guidelines

This document establishes the code quality rules, architectural styles, and development constraints for ContractLens AI.

---

## 1. General Principles

### 1.1 Clean Code Foundations
- **Descriptive Naming**: Write long, self-descriptive function, variable, and class names (e.g., `calculate_risk_exposure_percentage` instead of `calcRisk`).
- **Function Boundaries**: Keep function bodies under **40 lines** of logic. Split larger tasks into isolated helpers.
- **Do Not Repeat Yourself (DRY)**: Abstract shared utilities, components, and schema types into common library folders.
- **Secret Management**: Never hardcode keys, passwords, URLs, or client secrets. Access them exclusively through environment configurations loaded into validated setting classes.

### 1.2 Testing Conventions
- **Coverage**: Write tests for all endpoints and processing modules.
- **Target**: Maintain coverage targets on core business logic, RAG retrieval flows, and agent parsing blocks.

---

## 2. Frontend Development Standards (TypeScript / Next.js)

- **Strict Type Checking**:
  - Set `"strict": true` in `tsconfig.json`.
  - **Never use `any`**. Use explicit types, interfaces, or generics. If dynamic typing is unavoidable, use `unknown` and implement type guards.
- **Reusable Component Design**:
  - Keep components atomic and focused on single presentation/interaction responsibilities.
  - Implement structural variants through design system properties (e.g., Tailwind/cva configuration).
- **API & Payload Validation**:
  - Parse and validate all REST payloads and dynamic schema interfaces using **Zod**.
  - Catch Zod validation exceptions early to display informative warnings to users.
- **State Separation**:
  - Business logic must reside in Next.js service files or React hooks. Keep page layout containers light.

---

## 3. Backend Development Standards (Python / FastAPI)

- **Architecture Patterns**:
  - **Service Layer**: Implement service classes handling core business processes, external API calls, and agent graph configurations.
  - **Repository Pattern**: Abstract relational database queries behind Repository interfaces.
  - **Dependency Injection**: Inject repository instances and service settings at the FastAPI path level using FastAPI's `Depends` system.
- **SQL Best Practices**:
  - **No Raw SQL**: Write queries exclusively using type-safe ORM expressions (e.g., SQLAlchemy/SQLModel select queries).
  - **Parameterization**: Ensure all parameters are parsed by the database engine driver to eliminate SQL injection vectors.
- **Logging & Monitoring**:
  - **Trace Logging**: Every endpoint invocation must be caught by a middleware logger tracing response times, request metadata, and error stacks.
  - **Agent Logging**: Log every LLM transaction and Graph run in OpenTelemetry and LangSmith.
- **Error Handling**:
  - Never allow unhandled exceptions to crash the gateway thread. Use global FastAPI exception handlers to format failures into standardized JSON responses:
    ```json
    {
      "detail": "Detailed error explanation",
      "error_code": "RESOURCE_NOT_FOUND"
    }
    ```