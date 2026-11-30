# The Spark — Customer Onboarding Hackathon

## Team

**Team name:** The Spark

**Participants:**
- Dushyant
- Parduman
- Himanshu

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

**Retail banking** (Assumption). We assume a fictional bank onboarding individual customers for accounts such as savings accounts, through a website or with help from bank staff.

## Problem Statement

**Opening a bank account is hectic for customers: filling in the onboarding form is confusing, and verifying their ID is slow and not always judged fairly.**

We ease this at two stages of the onboarding journey:

### 1. Initial phase: filling in the form is hectic

Customers often do not know which account suits them, which documents they must provide, or which verification steps (ID upload, face verification, address proof) they will go through. Filling in the form becomes confusing and time-consuming, and many customers leave it incomplete.

**Our response:** an AI onboarding assistant at the start of the journey. The customer describes their situation and what they want to apply for in plain language. The assistant, grounded in the bank's policy documents (RAG), helps them decide what to apply for and how: which product fits, which documents are required and which verification steps to expect. It then helps them start the application.

### 2. Verification phase: fair ID judgement in less time

ID photos captured by customers may be blurry, which makes the details hard to read. Today such cases wait for a manual review, take longer to resolve, and may be judged inconsistently.

**Our response:** an ID capture and verification flow that judges every ID photo by the same clear criteria and gives a faster outcome. Each uploaded ID photo is checked for quality (mainly blurriness), with a heatmap showing where the problem is, and the data is extracted and validated. Based on the quality score:

- **Good quality:** the ID passes to the next step automatically.
- **Doubtful quality or unclear data:** the case is sent to a bank admin for manual verification.
- **Very poor quality (data cannot be read):** the customer is told immediately why the photo was rejected and asked to recapture it.

AI supports and explains; final decisions on doubtful cases are made by a human admin.

### Parked problems

| Problem | Why parked | Next step |
|---|---|---|
| Name variations across a customer's documents (initials, transliterated names, name changes) cause mismatches during verification | Needs realistic name-variation data and a fairness evaluation that does not fit the hackathon time | Build a synthetic name-variation test set and measure manual-review rates across groups |
| Reviewer overload: every case is reviewed from scratch | Partly addressed by our admin review queue; a full reviewer tool is a separate product | Add AI case summaries with evidence links for reviewers |

## Solution Overview

We are building a web app for the fictional **Spark Bank** with two AI-supported features. AI guides, reads and explains; clear rules and a human admin make the final decisions.

### Feature 1: AI Onboarding Assistant

- The customer describes their situation and what they want in plain language (for example, "I am a student and want to open a savings account").
- The assistant uses **RAG** over the bank's policy documents to understand the request and explain the options.
- A **rule engine** decides the final list of required documents and verification steps (ID upload, face verification, address proof).
- The customer gets a product suggestion and a document checklist, and the application form is **pre-filled** from the conversation.
- The assistant only answers from bank policy and politely refuses unrelated or unsafe questions.

### Feature 2: Smart ID Verification

- The customer **uploads** an ID image from their device or takes a **live photo** with the camera.
- A **quality check** measures how blurry the image is and creates a **heatmap** showing the blurry areas.
- **AI (Gemini vision)** checks whether the image is the expected document (for example, a PAN card), reads its details and looks for signs of tampering.
- **Rule checks** confirm the ID number format and that the name and date of birth match the application form.
- A **stats graph** shows image quality, document-type confidence, fields found, checks passed and a suspicion score.
- **Decision:**

| Result | When | What happens |
|---|---|---|
| ✅ Verified | Image is clear, the ID looks genuine and the details match | Customer moves to the next step |
| 🟡 Admin review | Image is blurry but readable, or the ID looks suspicious, or details do not match | A bank admin verifies it manually |
| 🔴 Retake photo | Image is too blurry to read | Customer is told why and asked to capture it again |

### Admin (bank staff)

Bank staff log in to a **review dashboard** showing the ID image, heatmap, stats graph and the AI's reasoning, and choose **Approve**, **Request correction** or **Reject**. Every decision is recorded, and the customer's status is updated in the app.

## How It Works

### System architecture

![System architecture](docs/diagrams/system-architecture.svg)

### ID verification flow

![ID verification flow](docs/diagrams/id-verification-flow.svg)

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React (JavaScript) + Vite, Tailwind CSS |
| Camera capture | react-webcam |
| Heatmap and stats graph | HTML Canvas, Recharts |
| Backend / API | Node.js + Express (JavaScript) |
| File upload | Multer (in memory) |
| Image quality and heatmap | sharp |
| AI | Google Gemini API (free tier): chat, vision, embeddings |
| RAG knowledge store | MongoDB Atlas Vector Search |
| Database | MongoDB Atlas + Mongoose |
| Image storage | Cloudinary |
| Authentication | JWT + bcrypt |
| Validation and security | zod, helmet, express-rate-limit, CORS |
| Testing | Vitest, Supertest, Playwright |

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

- Only synthetic data is used. No real customer or personal information.
- No secrets are committed. Copy `.env.example` to `.env` and fill in local values.
