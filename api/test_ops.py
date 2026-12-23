import os, asyncio

os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", "sqlite:///tests.db")
import app, desk, pytest
from fastapi.testclient import TestClient
from twilio.request_validator import RequestValidator
from google.adk.models.base_llm import BaseLlm
from google.adk.models.llm_response import LlmResponse
from google.genai import types

c = TestClient(app.app)
h = {"x-demo-token": "desk-test"}
msg = "Book for 5 on 2028-01-04 at 18:30"


@pytest.fixture(autouse=True)
def env(monkeypatch):
    monkeypatch.setenv("DEMO_TOKEN", "desk-test")
    monkeypatch.delenv("CHANNEL_GEMINI", raising=False)
    desk.calls.clear()


class FakeLLM(BaseLlm):
    model: str = "fake"

    async def generate_content_async(self, llm_request, stream=False):
        if len(llm_request.contents) == 1:
            part = types.Part.from_function_call(
                name="propose_booking",
                args={"party": 4, "slot": "2028-04-09 19:00", "confidence": 0.9},
            )
        else:
            part = types.Part(text="Please review.")
        yield LlmResponse(content=types.Content(role="model", parts=[part]))


def test_runner():
    p, t, _ = asyncio.run(desk.agent("demo", FakeLLM()))
    assert p.party == 4 and "propose_booking" in t


class PolicyLLM(BaseLlm):
    model: str = "fake-policy"

    async def generate_content_async(self, llm_request, stream=False):
        count = len(llm_request.contents)
        if count == 1:
            part = types.Part.from_function_call(name="policy", args={"topic": "hours"})
        elif count == 3:
            part = types.Part.from_function_call(
                name="propose_booking",
                args={"party": 4, "slot": "2028-04-09 19:00", "confidence": 0.9},
            )
        else:
            part = types.Part(text="Awaiting staff review.")
        yield LlmResponse(content=types.Content(role="model", parts=[part]))


def test_runner_policy_tool():
    proposal, steps, _ = asyncio.run(desk.agent("synthetic request", PolicyLLM()))
    assert proposal.party == 4
    assert steps == ["policy", "propose_booking"]


def test_queue():
    assert c.get("/queue").status_code == 403
    result = c.post("/intake", headers=h, json=dict(message=msg)).json()
    path = "/decision/" + result["id"]
    data = dict(action="approve", fault="wrong_time")
    assert c.post(path, headers=h, json=data).json()["state"] == "review"
    assert c.post(path, headers=h, json=data).status_code == 409
    assert (
        c.post(path, headers=h, json={"action": "resolve"}).json()["state"] == "closed"
    )
    queue = c.get("/queue", headers=h).json()
    assert queue["stats"]
    assert queue["monitoring"]["failures"]["booking verification"] >= 1


@pytest.mark.parametrize(
    "message",
    [
        "Don't " + msg,
        msg + " or 19:00",
        msg.replace("5", "10"),
        msg.replace("18:30", "23:00"),
        "cancel my booking",
    ],
)
def test_policy(message):
    data = c.post("/intake", headers=h, json=dict(message=message, ai=True)).json()
    assert not data["proposal"]
    assert (
        c.post(
            "/decision/" + data["id"], headers=h, json={"action": "approve"}
        ).status_code
        == 409
    )


def test_gate(monkeypatch):
    async def low(_):
        return (
            desk.BookingTool(party=4, slot="2028-10-01 14:00", confidence=0.2),
            [],
            [8, 4],
        )

    monkeypatch.setattr(desk, "agent", low)
    data = {"message": "table please", "ai": True}
    assert (
        c.post("/intake", headers=h, json=data).json()["reason"]
        == "Low model confidence"
    )

    async def fail(_):
        raise ValueError()

    monkeypatch.setattr(desk, "agent", fail)
    for _ in range(5):
        assert not c.post("/intake", headers=h, json=data).json()["proposal"]
    assert c.post("/intake", headers=h, json=data).status_code == 429


def test_channels(monkeypatch):
    monkeypatch.setattr(desk, "gmail", lambda *_: (msg, ["Earlier message"]))
    email = c.post("/gmail/abc", headers=h).json()
    assert email["source"] == "email"
    assert email["channel_context"]["previous_messages"] == ["Earlier message"]
    monkeypatch.setenv("VOICE_URL", "https://example.com/voice")
    monkeypatch.setenv("TWILIO_AUTH_TOKEN", "localtest")
    form = {"SpeechResult": msg}
    sig = RequestValidator("localtest").compute_signature(
        "https://example.com/voice", form
    )
    assert c.post("/voice", data=form).status_code == 403
    assert (
        "review"
        in c.post("/voice", data=form, headers={"X-Twilio-Signature": sig}).text
    )


def test_zone():
    assert c.get("/zone?lat=40.7484&lon=-73.9857", headers=h).json()["delivery"]
    assert not c.get("/zone?lat=0&lon=0", headers=h).json()["delivery"]


def test_fuzzy():
    assert (
        c.post("/intake", headers=h, json=dict(message="opening ours")).json()["method"]
        == "fuzzy lookup"
    )


def test_mime(monkeypatch):
    import googleapiclient.discovery
    from unittest.mock import MagicMock

    service = MagicMock()
    payload = {
        "mimeType": "multipart/alternative",
        "parts": [
            {
                "mimeType": "text/plain",
                "body": {
                    "data": desk.base64.urlsafe_b64encode(
                        b"New request\n> old"
                    ).decode()
                },
            }
        ],
    }
    service.users().threads().get().execute.return_value = {
        "messages": [{"payload": payload}]
    }
    monkeypatch.setattr(googleapiclient.discovery, "build", lambda *a, **k: service)
    monkeypatch.setenv("GMAIL_ACCESS_TOKEN", "fake")
    assert desk.gmail("abc") == "New request"
    assert desk.gmail("abc", True) == ("New request", [])


def test_eval_pairs():
    import csv

    with open("eval_template.csv", encoding="utf8") as f:
        for row in csv.DictReader(f):
            actual = c.post(
                "/intake", headers=h, json={"message": row["message"]}
            ).json()["proposal"]
            assert actual == (
                {"party": int(row["expected_party"]), "slot": row["expected_slot"]}
                if row["expected_intent"] == "book"
                else None
            )


def test_failure_becomes_regression():
    case = c.post("/intake", headers=h, json={"message": msg}).json()
    label = {"source_id": case["id"], "expected": {"party": 5, "slot": "2028-01-04 18:30"},
             "note": "Synthetic wrong-time incident; expected original request.",
             "expected_verdict": "review"}
    assert c.post("/regressions", json=label).status_code == 403
    assert c.post("/regressions", headers=h, json=label).status_code == 409
    c.post("/decision/" + case["id"], headers=h, json={"action": "approve", "fault": "wrong_time"})
    assert c.post("/regressions", headers=h, json=label).status_code == 200
    assert c.post("/regressions", headers=h, json=label).status_code == 409
    result = c.post("/regressions/run", headers=h).json()
    assert result["total"] >= 1 and result["passed"] == result["total"]
    assert any(x["expected"] == label["expected"] for x in result["cases"])
    assert any(x["booking"] and x["booking"]["actual"] == "review" for x in result["cases"])
    assert any(x["id"] == case["id"] and x["regression_labeled"]
               for x in c.get("/queue", headers=h).json()["items"])


def test_private_simulator(monkeypatch):
    from uuid import uuid4
    monkeypatch.setenv("PRIVATE_SIMULATOR", "1")
    data = {"key": str(uuid4()), "party": 5, "slot": "2028-01-04 18:30"}
    assert c.post("/run", json=data).status_code == 403
    assert c.post("/run", headers=h, json=data).json()["verdict"] == "verified"


def test_model_cannot_invent_missing_time(monkeypatch):
    async def high(_):
        return desk.BookingTool(party=4, slot="2028-04-09 19:00", confidence=0.99), [], [4, 2]

    monkeypatch.setattr(desk, "agent", high)
    data = c.post("/intake", headers=h, json={"message": "Could we get a table?", "ai": True}).json()
    assert data["proposal"] is None
    assert data["reason"] == "Explicit year and time required"


def test_processing_recovery():
    from sqlalchemy import text
    case = c.post("/intake", headers=h, json={"message": msg}).json()
    path = "/decision/" + case["id"]
    original = c.post(path, headers=h, json={"action": "approve"}).json()
    assert original["state"] == "closed"
    original["pending_fault"] = "none"
    with app.engine.begin() as conn:
        import json
        conn.execute(text("UPDATE cases SET state='processing',payload=:p WHERE id=:id"),
                     {"p": json.dumps(original), "id": case["id"]})
    recovered = c.post(path, headers=h, json={"action": "recover"})
    assert recovered.status_code == 200
    assert recovered.json()["state"] == "closed"
    assert recovered.json()["result"]["verdict"] == "verified"
    assert c.post(path, headers=h, json={"action": "recover"}).status_code == 409

def test_blank_intake():
    assert c.post("/intake", headers=h, json={"message": "   "}).status_code == 422
