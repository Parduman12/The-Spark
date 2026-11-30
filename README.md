# The Spark — Customer Onboarding Hackathon

## Team

**Team name:** The Spark

**Participants:**
- Dushyant
- Parduman
- Himanshu

## Team Responsibilities

| Role | Team Members |
|---|---|
| Frontend Development | Dushyant, Himanshu |
| Backend Development | Parduman, Dushyant |
| AI & RAG Implementation | Himanshu, Parduman |

## Challenge (Given)

An organisation needs to take a prospective individual customer from **initial interest to an active relationship**. The onboarding journey may involve:

1. The customer expresses interest or starts an application (digitally or with help from an employee).
2. The organisation collects information about the customer and the service requested.
3. The customer may provide supporting information or documents.
4. That information is reviewed or processed.
5. The organisation decides whether the customer can proceed or whether further action is required.
6. The customer receives an outcome or a request for further action.
7. If onboarding completes, the service is set up and the customer is told how to proceed.

The challenge is deliberately broad: investigate the onboarding domain, identify a problem worth solving, and design and build the **smallest credible prototype**, including at least one **AI-enabled capability**. The organisation, its customers and all data are fictional.

## Sector

**Retail banking** (assumption). A fictional bank, **Spark Bank**, onboards individual customers for accounts such as savings accounts, through its website or with help from bank staff.

## Problem Statement

**Opening a bank account is hard for customers: the onboarding process is confusing, and document verification is slow and inconsistent.**

### Problem 1: Confusing onboarding process

Customers often do not know:
- which account suits them;
- which documents they must provide;
- which verification steps they must complete;
- how to complete the application.

Many leave the application incomplete.

**Solution: AI Onboarding Assistant.** This is a conversational assistant that uses RAG over the bank's fictional policy documents. It explains eligibility, account requirements, document checklists and verification procedures.

### Problem 2: Slow document verification

Manual document verification is time-consuming. Poor-quality images, unreadable details and inconsistent judgement delay onboarding.

**Solution: Smart Document Verification.** This is an AI-assisted pipeline that:
- evaluates image quality;
- classifies the document;
- extracts its details;
- validates them with deterministic rules;
- routes uncertain cases to a bank admin;
- tells customers when a document must be recaptured.

AI assists with extraction and analysis. **Final verification decisions are made by deterministic rules and authorised human reviewers.**

### Parked problems

| Problem | Why parked | Next step |
|---|---|---|
| Name variations across a customer's documents (initials, transliterated names, name changes) cause mismatches during verification | Needs realistic name-variation data and a fairness evaluation that does not fit the hackathon time | Build a synthetic name-variation test set and measure manual-review rates across groups |
| Reviewer overload: every case is reviewed from scratch | Partly addressed by our admin review queue; a full reviewer tool is a separate product | Add AI case summaries with evidence links for reviewers |

## Solution Overview

### Feature 1: AI Onboarding Assistant

- The customer describes their situation in plain language, for example: "I am a student and want to open a savings account."
- The assistant answers from retrieved bank policy only and cites the policy sections it used.
- If no relevant policy is retrieved, the assistant says so. It never invents policies or requirements.
- It refuses unrelated or unsafe questions.

**RAG and the rule engine are separate:**

| Component | Responsibility |
|---|---|
| RAG assistant | Explains policies and answers customer questions |
| Deterministic rule engine | Generates the required document checklist and makes verification decisions |

The LLM never decides eligibility or verification outcomes on its own.

**Policy ingestion workflow**

1. An admin uploads bank policy documents (PDF or DOCX).
2. Text is extracted from each document.
3. The text is cleaned and split into meaningful chunks.
4. Embeddings are generated with the Gemini Embedding API.
5. Chunks, embeddings and metadata are stored in PostgreSQL using pgvector.

Each chunk keeps:
- policy name;
- policy version;
- section reference;
- effective date;
- product/category metadata.

**Customer query workflow**

1. The customer asks a question in the assistant.
2. An embedding is generated for the question.
3. Relevant policy chunks are retrieved with pgvector similarity search.
4. The retrieved context is passed to Gemini.
5. Gemini generates a grounded answer with policy citations.
6. The answer is returned to the frontend.

### Feature 2: Smart Document Verification

1. **Document upload:** the customer uploads an ID image or captures one with the device camera.
2. **File validation:** file signature, supported format, file size and image dimensions are checked.
3. **Image preprocessing (Sharp + OpenCV):** orientation correction, resizing and normalisation.
4. **Image quality analysis:** blur, brightness, glare, cropping and resolution are measured. The result is a quality score and, where possible, a heatmap of problem regions.
5. **Document classification (Gemini Vision):** confirms that the image is the expected ID type and returns a confidence score.
6. **Data extraction (Gemini Vision):** the ID's details are read and stored as JSONB.
7. **Deterministic validation (rule engine):** checks the ID number format, required fields, confidence thresholds, and that the name and date of birth match the application.
8. **Decision (rule engine):**

| Result | When | What happens |
|---|---|---|
| ✅ Verified | Quality, classification, extraction and all rule checks pass | Customer moves to the next step |
| 🟡 Admin review | Quality is borderline, confidence is low, or details do not match | A bank admin verifies the document manually |
| 🔴 Retake photo | Quality is too low to read the document | Customer is told why and asked to recapture |

A stats graph (Recharts) shows:
- quality score;
- classification confidence;
- fields extracted;
- rule checks passed.

### Admin (bank staff)

Admins sign in with role-based access (RBAC).

**Review queue.** Each case shows the ID image, quality heatmap, stats graph, extracted data and failed checks. The admin chooses **Approve**, **Request correction** or **Reject**. Every decision is written to the audit log, and the customer's status is updated in the app.

**Policy documents.** Admins upload the policy documents that feed the RAG knowledge base.

## How It Works

### System architecture

![System architecture](docs/diagrams/system-architecture.svg)

### RAG workflows

![RAG workflows](docs/diagrams/rag-workflows.svg)

### ID verification flow

![ID verification flow](docs/diagrams/id-verification-flow.svg)

## Data Storage

**PostgreSQL** (accessed through **Prisma**) is the single database. It stores:
- customers;
- applications;
- uploaded document metadata;
- verification results;
- admin reviews;
- audit logs;
- policy metadata;
- policy embeddings, through the **pgvector** extension.

AI extraction outputs and quality metrics are stored as **JSONB**.

ID images are stored in **Cloudinary** with private, authenticated access. The database keeps only references to them.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React + Vite |
| Styling | Tailwind CSS |
| Camera capture | react-webcam |
| Backend | Node.js + Express |
| Primary database | PostgreSQL |
| ORM | Prisma |
| Vector search | pgvector (PostgreSQL extension) |
| Flexible data storage | PostgreSQL JSONB |
| LLM | Google Gemini API |
| Embeddings | Gemini Embedding API |
| Vision / extraction | Gemini Vision |
| Image processing | Sharp + OpenCV |
| Document storage | Cloudinary (private, authenticated access) |
| Authentication | JWT + bcrypt |
| Validation | Zod |
| Security | Helmet + express-rate-limit + RBAC |
| Charts | Recharts |
| Testing | Vitest + Supertest + Playwright |

## Repository Structure

```
.
├── backend/            # API service, business rules, AI orchestration
│   ├── app/
│   │   ├── api/        # HTTP routes
│   │   ├── core/       # config, security
│   │   ├── models/     # data models / schemas
│   │   ├── services/   # business logic, rules engine
│   │   └── ai/         # assistant, RAG, document extraction
│   └── tests/
├── frontend/           # web UI (customer + admin screens)
├── policy/             # bank policy knowledge base (source for rules and RAG)
├── prompts/            # versioned prompts used by the AI component
├── data/synthetic/     # synthetic test data only, never real personal data
├── evaluation/         # AI evaluation and results
└── docs/
    ├── 01-problem-framing.md
    ├── 02-design.md
    └── diagrams/
```

## Data and Secrets

- Only synthetic data is used. No real customer or personal information is stored.
- ID images are stored privately and served only to authenticated users.
- No secrets are committed. Copy `.env.example` to `.env` and fill in local values.
