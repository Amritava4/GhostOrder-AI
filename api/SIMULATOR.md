# GhostOrder AI | Reservation verification lab

Can a restaurant agent safely say “confirmed” after a tool times out? Sometimes. Check the committed record before replying.

This is a learning project with synthetic reservations. No restaurant is connected. The agent proposes fields, the user approves a simulation and Python calls a narrowly scoped booking tool. The confirmation draft is a deliberately optimistic template. There is no autonomous agent framework or model-selected tool in v1.

## Run on Windows in VS Code

Unzip, open the GhostOrder folder and open Terminal → New Terminal and change into the api directory with `cd api`. With Python 3.12 installed, run in PowerShell:

~~~powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app:app --reload
~~~

If the Python launcher is missing, use python instead of py -3.12 with Python 3.12 selected. On macOS/Linux use python3.12 and .venv/bin/python. Open http://127.0.0.1:8000 and http://127.0.0.1:8000/docs. Stop with Ctrl+C. No secrets needed in offline mode.

## The 90-second demo

1. Keep “Book a table for 6 on 2028-09-18 at 20:00”. Extract and verify the proposed details. Approve the rollback experiment. The optimistic draft claims success, but no record exists. The guest sees no confirmation.
2. Choose lost acknowledgement and approve a new run. The row is present, so verification succeeds. Replay the same ID. A primary key prevents a second row. A fresh run deliberately makes a new ID.
3. Select wrong party size and approve. A row exists, yet its details disagree. Open raw run data. Staff must reconcile the row. Blocking the reply does not undo the booking.
4. Add “Don't” before the request and extract again. The narrow template rejects it. Try the same pair with Gemini. Record what really happened.

## Read the code in this order

1. In app.py, Details validates the size and local timestamp. Message limits text length. Proposal is a model response contract. It can return clarify. Run carries the approved fields, request ID and fault.
2. POST /propose uses a strict template offline or Gemini structured JSON. Compare the proposal against the message. A valid schema cannot prove the user's intention. No database write happens here.
3. In index.html, execute submits POST /run. The UI requests approval. This is a demo control, not server-side authorization.
4. write_tool performs a transaction. Faults change the written data, roll it back or simulate a lost acknowledgement. The latter changes the trace after commit and does not cause a real network outage.
5. run opens a separate connection and reads by ID. verify compares party, slot and status with approved data. Missing rows block the draft. Mismatches and database errors request review. Only a verified row releases the confirmation. The trace contains operational events only.
6. test_lab.py runs pytest with FastAPI TestClient. Add a failing example first, then change the implementation and rerun. Test data defaults to tests.db. TEST_DATABASE_URL must only point to a disposable database.

## Enable Gemini locally

Choose an active model supporting structured output on the Gemini API. Set these variables in the same terminal before launching the server. Replace the placeholders. Keep the API key on the server. For the token use your own long random value.

~~~powershell
$env:GEMINI_API_KEY = "replace-with-private-api-key"
$env:GEMINI_MODEL = "replace-with-model-id-without-models-prefix"
$env:DEMO_TOKEN = "replace-with-private-demo-token"
.\.venv\Scripts\python.exe -m uvicorn app:app
~~~

Select Gemini and enter only the demo token in the UI. Fictional messages are sent to Google and may incur charges. Test “Could you reserve for four at 7 pm on 14 September 2028?” Expected fields are 4 and 2028-09-14 19:00. Then remove the year. Expect clarification. If a response is wrong, do not approve it. Record the result. A 403 means the demo token is unavailable or incorrect, 503 means model settings are missing, 502 means the upstream call or response failed. The automated Gemini test uses a fake HTTP response.

## Deploy a limited demo on Render

1. Create a GitHub repository and push the contents of this folder with Dockerfile at the repository root. Exclude secrets, database files and virtual environments. Check the Actions tab for both SQLite and disposable PostgreSQL runs.
2. Optionally test Docker locally with docker build -t ghostorder . and docker run --rm -p 8000:8000 ghostorder.
3. In Render create a Web Service from that repository. Select Docker. If the repo contains the outer folder, choose GhostOrder as root. Use /health for health checks. The Dockerfile binds to 0.0.0.0 and reads PORT. Review costs before provisioning.
4. For persistent data create a dedicated empty PostgreSQL database in the same region. Set DATABASE_URL to its internal connection URL in the web service environment. SQLAlchemy creates the demo table at startup. Without this variable SQLite is temporary on ephemeral storage.
5. For an initial hosted demo keep Gemini disabled. Use access restrictions or a private preview for invited testers. Public endpoints allow synthetic writes, fault injection and trace inspection. Before unrestricted access add authentication, session isolation, rate limits, data expiry and spend controls. Never use a production database.
6. Deploy and open the assigned HTTPS URL. Check /health, then repeat all three demo cases. Check logs for errors. If enabling Gemini privately add the three environment variables in Render, redeploy and repeat the extraction tests. Do not publish the token.
7. Keep a recording of the test run. Shut down unused resources. Share a restricted demo or video with a repository link.

Official references: [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [Render Docker](https://render.com/docs/docker), [Render web services](https://render.com/docs/web-services).

## Evaluation and limits

The 17 tests cover six fault modes with replay, a conflicting payload, eight wording and validation cases, missing authorization for Gemini and a mocked model contract. These are synthetic checks, not evidence of LLM accuracy. Elapsed time covers the write and verification path only.

No opening hours, date-in-future check, capacity management, identity checks, actual staff queue or repair process exist. Different IDs can book identical details. A replay after rollback can create a row if retried without the fault. Reads establish state at one instant only. The verifier checks an approved structured request, not free-form response claims. The dashboard shows the latest run. Add longitudinal metrics as an extension.

See the root COVERAGE.md before describing this on a resume. Document the code you personally implemented, your tests, help received and observed failures.
