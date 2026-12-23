# GhostOrder AI

Restaurant reservation assurance lab with a public interactive SQLite demo and a
separate Python operations desk. The lab demonstrates why a confirmation must
follow verification of committed state.

**[Open the interactive demo](https://amritava4.github.io/GhostOrder-AI/)** ·
[Technical audit](AUDIT.md) · [Verification record](VERIFICATION.md) ·
[Deployment guide](DEPLOYMENT.md)

![Verification](https://github.com/Amritava4/GhostOrder-AI/actions/workflows/check.yml/badge.svg)

## Try the demo

1. Extract a fictional booking request.
2. Select a simulated fault and approve the run.
3. Compare the optimistic draft, committed SQL record, and guest reply.
4. Replay the same ID or run the six-case evaluation suite.

The GitHub Pages demo runs the shared Worker logic and SQLite WebAssembly in
your browser. Its database lives in memory and resets on reload. It uses offline
rules, sends no guest messages to a server, and makes no Gemini calls.

## Architecture

```mermaid
flowchart LR
  A[Guest message] --> B[Rules or optional Gemini proposal]
  B --> C[Human approval]
  C --> D[SQL write]
  D --> E[Read committed state]
  E --> F[Verified reply or staff review]
```

The full `api/` service adds a staff desk, Google ADK tool calls, typed Gemini
outputs, Gmail and Twilio handoffs, review and regression labels, and DuckDB
analytics. `live/` contains the standalone Worker. `infra/` defines a private
Cloud Run service. These server integrations require separate credentials and
hosting. The Pages demo does not host them.

## Run locally

Use Python 3.12 and Node 24.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r api/requirements.txt
.\.venv\Scripts\python.exe verify.py
cd site
npm ci
npm test
npm run build
python -m http.server 8080 --directory dist
```

Open http://localhost:8080. For the Python desk, follow the Windows setup in
`Start.ps1` or run Uvicorn from `api/` with a private `DEMO_TOKEN` and open
`/desk`. See [DEPLOYMENT.md](DEPLOYMENT.md) for configuration.

## Run the published container

The full Python service is available as a container image. Run it locally with
a private desk token, then open `http://localhost:8000/desk`.

```powershell
$env:DEMO_TOKEN = [guid]::NewGuid().ToString("N")
docker run --rm -p 127.0.0.1:8000:8000 -e DEMO_TOKEN -e PRIVATE_SIMULATOR=1 ghcr.io/amritava4/ghostorder-ai:latest
```

The default SQLite database is ephemeral. Configure a dedicated database and
server-side provider secrets for a hosted service.

## Verification

GitHub Actions runs Python tests, Worker tests, strict TypeScript compilation,
Docker build, PostgreSQL/PostGIS tests and Terraform validation. After a
successful main-branch verification, the release workflow builds the Pages
demo and publishes a container image to GitHub Container Registry.

Local results and mock boundaries are recorded in [VERIFICATION.md](VERIFICATION.md).
The included evaluations are synthetic. No live LLM accuracy or customer
deployment is claimed.

## Deployment and security

The release workflow requires GitHub Pages to use **GitHub Actions** as its
source. The full Python container can be run with a dedicated database and
server-side secrets. Never place keys in source or browser code. Do not expose
the sandbox to real reservations without authentication, capacity management,
retention, monitoring and recovery controls.

See [SECURITY.md](SECURITY.md) for reporting guidance.
