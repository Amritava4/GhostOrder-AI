# AntBox coverage

The complete technology and responsibility mapping, consuming functions, evidence and production gaps are in [AUDIT.md](AUDIT.md). The measured local results are in [VERIFICATION.md](VERIFICATION.md).

- **Functional locally** — Python/FastAPI, Pydantic, SQLAlchemy, Alembic with SQLite, DuckDB analytics, TypeScript staff UI, rules, review and labeled regression workflows.
- **Mock-tested** — Gemini structured output, Google ADK tool dispatch, Gmail and Twilio handoffs.
- **Configured** — PostgreSQL/PostGIS, GitHub Actions, Docker and private Cloud Run via Terraform. Terraform validation passed locally. Cloud deployment and PostgreSQL integration were not run.
- **Missing production evidence** — consented real conversations, live provider performance, operational alerts, identity-based staff access, production recovery and live deployment.

The Worker in `live/` is a separate public sandbox. The Python desk is in `api/`. See [DEPLOYMENT.md](DEPLOYMENT.md) before enabling external integrations.
