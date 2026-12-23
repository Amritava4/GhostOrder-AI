"""Replay a reviewed CSV against a temporary desk. --ai explicitly enables billable calls."""

import argparse, csv, os, tempfile, secrets, time
from pathlib import Path
from fastapi.testclient import TestClient

parser = argparse.ArgumentParser()
parser.add_argument("csv", nargs="?", default="eval_template.csv")
parser.add_argument("--ai", action="store_true")
args = parser.parse_args()
with tempfile.TemporaryDirectory() as tmp:
    os.environ["DATABASE_URL"] = "sqlite:///" + (Path(tmp) / "case.db").as_posix()
    os.environ["DEMO_TOKEN"] = secrets.token_hex(16)
    import app

    passed = total = 0
    with TestClient(app.app) as client, open(args.csv, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            if args.ai and total and total % 6 == 0:
                time.sleep(61)
            total += 1
            r = client.post(
                "/intake",
                headers={"x-demo-token": os.environ["DEMO_TOKEN"]},
                json={"message": row["message"], "ai": args.ai},
            )
            r.raise_for_status()
            d = r.json()
            expected = (
                {"party": int(row["expected_party"]), "slot": row["expected_slot"]}
                if row["expected_intent"] == "book"
                else None
            )
            ok = (
                d["proposal"] == expected
                and d["reason"] != "Provider or validation failure"
            )
            passed += int(ok)
            print(
                total, "PASS" if ok else "FAIL", d["method"], d["reason"], d["ms"], "ms"
            )
    app.engine.dispose()
    print(f"{passed}/{total} matched")
    raise SystemExit(0 if total and total == passed else 1)
