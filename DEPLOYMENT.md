# Deployment and operations

## GitHub release

The `Verify` workflow runs on pushes and pull requests. After a successful
push to `main`, `Release` builds the browser demo, deploys it to GitHub Pages
and publishes the Python container to GitHub Container Registry. The release
uses the exact commit verified by CI.

In repository Settings → Pages, set the build source to **GitHub Actions**.
The Pages environment may require approval if protection rules are configured.
The container package may have its own visibility settings in GitHub Packages.
Use the commit SHA tag for reproducible deployments.

The Pages demo executes SQLite in browser memory and uses offline rules.
GitHub Pages cannot run FastAPI, ADK, PostgreSQL or server-side secrets.
Deploy the container to an authenticated service for the full staff desk.

## Local verification

Install Python 3.12 and Node 24, then install `api/requirements.txt` in a virtual environment. Run `python verify.py` from the root. Run `python evaluate.py` from `api/`. Compile the staff UI from the root using `npx -y -p typescript@5.9.3 tsc api/desk.ts --target ES2022 --strict --skipLibCheck`.

The default suite uses disposable SQLite data and mocked external providers. For PostgreSQL tests, point `TEST_DATABASE_URL` at a disposable PostGIS database and run pytest from `api/`. Do not use a production database.

## Private Python desk

Build `docker build -t ghostorder api`. Set a private `DEMO_TOKEN` and a dedicated `DATABASE_URL` in the server environment. The app runs Alembic at startup. PostgreSQL requires permission to create or use PostGIS. The container listens on `PORT` or 8000. Set `PRIVATE_SIMULATOR=1` for private hosting so `/run` requires the same token. Use authenticated ingress and staff identity controls for any real deployment.

Configure `GEMINI_API_KEY` and `GEMINI_MODEL` on the server to enable Gemini. Set `INPUT_USD_M` and `OUTPUT_USD_M` to the applicable USD rates per million tokens for estimates. Costs are unavailable without valid rates and usage. The ADK limit is six attempts per process per minute and four model calls per attempt. Use provider quotas and a distributed budget before scaling. Model requests may incur charges.

For Gmail, provide a short-lived read-only `GMAIL_ACCESS_TOKEN` for an authorized test mailbox. The desk accepts a thread ID and records the latest plain text with up to four preceding excerpts. Refresh the token externally when it expires. For Twilio, set `VOICE_URL` to the exact external HTTPS webhook URL and `TWILIO_AUTH_TOKEN` to its signing secret. Only the signed `/voice` route should be exposed through a restricted gateway. Voice replies acknowledge staff review. Neither integration sends customer email.

Set `CHANNEL_GEMINI=1` only when approved to send unmatched email or voice text to Gemini. Prior email excerpts are available to staff and are not sent to the model. Store and retain messages only with appropriate consent. The sandbox stores text in plain SQL.

## Cloud Run

Initialize and validate `infra/` with Terraform. Provide project, region, an existing image URI, a dedicated service account, model ID and a `secrets` map from environment names to existing Secret Manager IDs. Required secret names include `DATABASE_URL`, `DEMO_TOKEN` and `GEMINI_API_KEY`. Grant the runtime service account access only to required secrets. Provision the registry and reachable database separately. Add networking and IAM appropriate to the database and gateway.

Review a Terraform plan and costs before applying. The configuration creates a private service without a public invocation grant. Verify health, migrations, authorized access, rejected unauthenticated writes, and a synthetic review after deployment. No cloud resources were provisioned during this audit. Use a secure remote state backend and a separate migration job before scaling.

## Worker

The Worker uses its own D1 binding `DB` and existing hosting identity. Build with `npm run build` and `npm run validate` in `live/`. Apply the existing initial migration and the new `drizzle/0001_model_limits.sql` migration to the intended database before enabling Gemini. Preserve the existing project ID and URL. Configure `DEMO_TOKEN`, `GEMINI_API_KEY` and `GEMINI_MODEL` as server secrets. The fixed-minute SQL counter limits provider attempts across isolates. Keep unrestricted previews free of credentials and use a provider billing cap. The Worker write endpoint remains public for the fictional sandbox.

## Review and recovery

In `/desk`, analyze a fictional request, inspect its proposal and approve a chosen fault. Cases requiring review can be closed by staff. Closing a case does not repair a booking. A reviewed or closed case can be labeled with expected fields and optionally the expected SQL verdict. Run labeled regressions to compare actual results. Replays use fresh disposable IDs and clean up their own records.

A crash after a case enters processing can leave it stuck. Reconcile the booking by request ID before any manual state repair. Production needs an idempotent recovery worker, durable audit records, alerting, tenant isolation, data retention and backups. No automatic repair or live reservation capacity management is provided.
