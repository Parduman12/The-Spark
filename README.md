# The Spark — Customer Onboarding Hackathon

> Status: **Setup / Stage 1 in progress**. Sections marked _TBD_ will be completed as the hackathon progresses.

## Team

| Name | GitHub | Role |
|---|---|---|
| _TBD_ | _TBD_ | _TBD_ |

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

## Problem Statement

_TBD — to be finalised at the end of Stage 1. Full framing in [docs/01-problem-framing.md](docs/01-problem-framing.md)._

### Candidate problems (shortlist)

| # | Candidate | Status |
|---|---|---|
| A | Document rework loop: fixable document issues (blurry, expired, mismatched) are found only after slow manual review | _Under evaluation_ |
| B | Customers with non-standard names or documents get stuck in manual review or are unfairly rejected | _Under evaluation_ |
| C | Reviewer overload: every case is reviewed from scratch without a summary | _Under evaluation_ |

### Selected problem

_TBD_

### Parked problems, reasons and next steps

_TBD_

## Solution Summary

_TBD_

## Technology Stack (planned)

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript (Vite) |
| Backend / API | Python, FastAPI |
| Data store | SQLite |
| Image quality checks | OpenCV (deterministic) |
| AI | LLM extraction, RAG over policy knowledge base, controlled agent workflow (mock mode available) |
| Testing | pytest, Playwright |

## Repository Structure

```
.
├── backend/            # FastAPI service: API, rules engine, AI orchestration
│   ├── app/
│   │   ├── api/        # HTTP routes
│   │   ├── core/       # config, security
│   │   ├── models/     # data models / schemas
│   │   ├── services/   # business logic, rules engine
│   │   └── ai/         # extraction, RAG, agent workflow
│   └── tests/
├── frontend/           # React UI (customer + reviewer screens)
├── policy/             # policy-as-code: single source for rules and RAG
├── prompts/            # versioned prompts used by the AI component
├── data/synthetic/     # synthetic test data only, never real personal data
├── evaluation/         # AI evaluation harness and results
└── docs/
    ├── 01-problem-framing.md
    ├── 02-design.md
    └── diagrams/
```

## Setup and Run

_TBD_

## Tests

_TBD_

## Implemented vs Simulated

_TBD_

## Assumptions

_TBD_. Each claim in the docs is labelled **Given**, **Researched**, **Assumption** or **Hypothesis**.

## AI Design Note

_TBD: model/service used, prompts and context, guardrails, human review points, evaluation results, known failure modes._

## Known Limitations

_TBD_

## Data and Secrets

- Only synthetic data is used. No real customer or personal information.
- No secrets are committed. Copy `.env.example` to `.env` and fill in local values.
