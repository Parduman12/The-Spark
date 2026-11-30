# The Spark — Customer Onboarding Hackathon

## Team

**Team name:** The Spark

| Name | Role |
|---|---|
| Dushyant | AI Full Stack Developer |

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
