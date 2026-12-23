# Verification record

Run from the repository root unless noted. Results below describe the local audit environment.

- Python 3.12.16 and Node 24.14.1, `python verify.py` — 34 pytest cases passed, six Worker fault scenarios and replay checks passed, mocked Gemini fallback and durable SQL limit checks passed. SQLite databases were disposable.
- In `api/`, `python evaluate.py` — 4/4 synthetic rule cases matched. This is not live model accuracy.
- `npx -y -p typescript@5.9.3 tsc api/desk.ts --target ES2022 --strict --skipLibCheck` — passed and regenerated desk.js.
- Terraform 1.11.4, `terraform -chdir=infra init -backend=false`, `validate` and `fmt -check` — passed with Google provider 6.50.0. No plan or apply was run.
- `npm run build` and `npm run validate` in live/ — passed.

The test client emits a Starlette deprecation warning about httpx. Node reports its SQLite API as experimental. Docker, GitHub Actions, PostgreSQL/PostGIS and live provider integrations require external infrastructure and were not executed locally.
