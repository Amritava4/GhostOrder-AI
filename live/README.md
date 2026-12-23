# Worker simulator

This standalone Worker serves the public SQL verification simulator. The Python operations desk is separate and is not deployed by this build.

The Worker uses a synthetic Naive Bayes baseline and strict extraction, manual approval and D1 verification. Optional Gemini proposals require server-side `DEMO_TOKEN`, `GEMINI_MODEL` and `GEMINI_API_KEY`. A SQL counter limits provider attempts to six per fixed minute across isolates. Apply `drizzle/0001_model_limits.sql` after the existing initial migration before enabling Gemini. Provider failures use the labeled offline fallback.

Run `node tests.mjs`, `npm run build` and `npm run validate` using Node 24. Tests use in-memory SQLite and mocked provider responses. The public sandbox accepts synthetic write requests. Do not connect it to a production reservation database. See ../DEPLOYMENT.md for deployment limits.
