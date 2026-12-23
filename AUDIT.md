# AntBox technical audit

## Scope and evidence

The repository contains a Python operations desk in `api/` and a separate Worker simulator in `live/`. The Worker does not host the desk. The AntBox JD describes a production restaurant-agent team. This project is a synthetic sandbox and has no verified production or customer deployment. The public URL in the README was not changed or tested in this audit.

Statuses below distinguish **functional locally**, **mock-tested**, **configured**, and **missing**. Local functional tests use SQLite unless stated otherwise. An import or dependency alone is not evidence of an integration.

## Technology inventory

| JD technology | Implementation and consuming functions | Evidence and integration | Production work |
|---|---|---|---|
| Python | `api/app.py` run, write_tool, verify, propose; `api/desk.py` install, ingest, agent | Functional locally through FastAPI and tests | Harden identity, operations and recovery |
| TypeScript | `api/desk.ts` refresh, request, bind and regression controls; compiled `desk.js` served by install.js | Strict TypeScript 5.9.3 compilation passed; browser behavior was not re-tested here | Browser and accessibility testing in deployment |
| FastAPI | app routes, desk.install, request validation and dependencies | Functional local TestClient routes | Authenticated ingress and production observability |
| SQLAlchemy | app.engine, write_tool, run; desk.store, decide and queue | Functional SQLite transactions, replay and review | Managed database, pooling and resilience testing |
| Pydantic | Details, Run, Message, Proposal, Incoming, Decision, BookingTool, RegressionLabel | Functional request and tool validation | Validate contracts against real providers |
| Alembic | desk.install invokes upgrade; migrations v1 and v2 create tables | Functional SQLite migration on startup, including regression labels | Run migrations separately with least privilege and a single migration leader |
| PostgreSQL | SQLAlchemy URL normalization and psycopg, CI PostGIS service | Configured; local tests used SQLite only | Run CI against disposable PostgreSQL and verify failover/backups |
| PostGIS | migration v1 enables extension; desk.zone executes ST_Distance on geography for PostgreSQL | Configured, SQLite spherical fallback tested locally | Verify extension permissions and geographic results on PostgreSQL |
| DuckDB | desk.queue aggregates recorded intake timings and costs by method | Functional local queue endpoint | Bound data volume and use a durable analytics pipeline |
| Google Gemini | app.extract and Worker extract call generateContent with a schema; desk.agent uses ADK model | HTTP and ADK fake-model tests passed; no live provider call | Configure restricted key/model and evaluate real de-identified examples |
| Google ADK | desk.agent constructs Agent and InMemoryRunner, executes propose_booking and policy tools | ADK runner exercised with FakeLLM; desk.ingest routes opt-in unmatched messages to it | Live model, tracing export, distributed limits and model version control |
| Tool calling | desk.agent exposes read-only policy and propose_booking, with max four LLM calls | Fake model dispatched propose_booking; no model tool can write reservations | Test live tool selection and adversarial cases |
| Typed structured output | app.extract requests JSON schema and validates Proposal; Worker extract validates fields; BookingTool validates ADK arguments | Mock-tested provider responses; deterministic SQL verification remains separate | Test supported model/schema versions and malformed responses live |
| Evals and tracing | test_lab, test_ops, evaluate.py, eval_template.csv, desk.ingest and decide, Worker tests | Functional synthetic tests and stored step names; no real conversation dataset or external trace backend | Obtain consented, de-identified cases, hold out by pair, gate releases and export traces |
| Human review queues | desk.store, queue, decide, label_regression, run_regressions; desk.ts controls | Functional local API, protected by demo token; review closure records state | Staff identity, authorization, audit retention, reconciliation and alerts |
| Twilio | desk.voice validates RequestValidator signature, returns VoiceResponse and queues speech transcript | Signature and handoff tested with synthetic signed requests | Test number, exact external URL, replay protection, delivery monitoring and restricted gateway |
| Gmail API | desk.gmail reads thread, extracts latest plain text and bounded prior messages; email queues handoff | Client/MIME mocked; route tested with mock | OAuth refresh, scoped mailbox access, consent, deduplication and operational monitoring |
| Docker | api/Dockerfile packages app, desk, assets and migrations as non-root | CI build configured; Docker daemon unavailable locally | Build and run image in CI, scan and publish approved image |
| Google Cloud Platform | infra/main.tf defines private Cloud Run service and Secret Manager references | Terraform provider validation passed; no cloud apply or runtime test | Provision networking, PostgreSQL, service account permissions and secrets, then deploy and verify |
| Terraform | infra/main.tf declares provider, variables and Cloud Run service | Terraform 1.11.4 init, validate and fmt checks passed | Review plan, secure remote state, IAM and budget before apply |
| GitHub Actions | .github/workflows/check.yml runs tests, TypeScript build, Docker, Worker build and Terraform checks | Workflow configured; local commands tested individually where available | Run on GitHub with protected branches and required checks |
| pytest | verify.py invokes pytest in disposable SQLite; test_lab and test_ops cover routes and safety gates | Local Python 3.12 test suite passed | Also run PostgreSQL/PostGIS CI and live integration tests |

## Responsibilities

| Responsibility | Where and how | Limits and production work |
|---|---|---|
| Evaluate real conversations on every change | evaluate.py replays labeled CSV; tests cover paired synthetic messages; desk regressions replay staff labels | Four included CSV rows are synthetic. No real conversation accuracy measured. Build consented, versioned holdout sets and enforce release thresholds |
| Write and defend prompts, tools and guardrails | desk.agent instruction and tools, ingest routing, app.extract schema, valid Details, explicit approval and verify | Model confidence is self-reported and uncalibrated. Require human review and measured calibration |
| Review traces and turn failures into evals | ingest stores method, steps, reason and usage; decide records outcome and fault; staff label reviewed/closed cases and replay extraction and optional SQL verdict | No external distributed spans or alert routing. Labels are manually supplied. Add trace export, alerts, sampling and retention |
| Classification and extraction | ingest uses negative checks, fuzzy hours lookup, exact rules, optional ADK, confidence gate and policy limits | Rules are narrow; high confidence cannot prove intent. Model proposals require an explicit year and time plus staff approval |
| Email and voice handoffs | email reads the latest message with bounded prior context for staff; voice queues signed speech transcripts. Optional CHANNEL_GEMINI routes unmatched channel messages through ADK | Context is displayed to staff, not automatically merged into the request. No outbound email or live calls were verified. Add channel deduplication, refresh and consent controls |
| Cost and latency | ingest measures routing latency, records usage and optional configured token rates; queue uses DuckDB median and sums; run reports SQL time | Prices are estimates and unknown costs remain null. Includes intake time only, excludes human time and provider billing adjustments. Add provider billing reconciliation and budgets |
| Know when to avoid an LLM | exact rules and cached policy lookup precede optional model, SQL verifies committed state | Public simulator is intentionally limited. Route policy and booking capacity need real restaurant requirements |
| Own changes and review clearly | regression tests, migrations, TypeScript source, CI, this audit and deployment runbook | Document personal contributions and actual failures accurately. Require human PR review and branch protection |
| Ship, learn, fix and repeat | CI commands gate synthetic tests; reviewed failures can become regression cases | No production release, client feedback or real incident evidence is claimed. Add monitored rollout, rollback and ownership |

## Findings and changes

- The private Cloud Run definition now enables `PRIVATE_SIMULATOR=1`. The Python simulator write route requires the desk token in this mode. Local simulator behavior remains available by default. The standalone Worker remains an open sandbox.
- Reviewed cases can be labeled in the desk, then replayed against the rules and optionally the recorded SQL fault and expected verdict. Labels and outcomes persist through Alembic revision `regression02`. SQL replays use new IDs and remove their own disposable records.
- Model proposals now require explicit year and time, and malformed rate settings produce unknown costs instead of breaking intake.
- Gmail retains bounded preceding messages for staff, and voice records a bounded call identifier. Channel model use remains opt-in.
- Worker model limits now use a SQL counter shared by isolates. Apply `live/drizzle/0001_model_limits.sql` before enabling Gemini. The limit is six attempts per fixed minute and does not replace a provider billing cap.
- Fixed Windows temporary database cleanup by disposing the migration engine. Added a cross-platform Worker build and expanded CI checks.

## Verification

See `VERIFICATION.md` for commands and measured results. Tests use synthetic inputs, fake provider responses, a fake ADK model, mocked Gmail and signed Twilio fixtures. No live model, Gmail, Twilio, cloud deployment, or PostgreSQL/PostGIS run was performed. CodeRabbit could not run because the supplied folder is not a Git repository and its CLI was unavailable. This audit was performed by inspecting the source and executing the checks listed.
