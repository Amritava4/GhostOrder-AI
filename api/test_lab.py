import os
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, func

os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", "sqlite:///tests.db")
import app

client = TestClient(app.app)
base = {"party": 6, "slot": "2028-09-18 20:00"}


@pytest.mark.parametrize(
    "fault,expected",
    [
        ("none", "verified"),
        ("rollback", "blocked"),
        ("wrong_party", "review"),
        ("wrong_time", "review"),
        ("pending", "review"),
        ("timeout", "verified"),
    ],
)
def test_truth(fault, expected):
    data = dict(base, key=str(uuid4()), fault=fault)
    result = client.post("/run", json=data).json()
    assert result["verdict"] == expected
    assert (result["draft"] == result["reply"]) == (expected == "verified")
    assert client.post("/run", json=data).json()["verdict"] == expected
    with app.engine.connect() as c:
        assert c.scalar(
            select(func.count())
            .select_from(app.bookings)
            .where(app.bookings.c.id == data["key"])
        ) == int(fault != "rollback")


def test_conflict():
    d = dict(base, key=str(uuid4()))
    client.post("/run", json=d)
    assert client.post("/run", json=dict(d, party=4)).json()["issues"] == ["party"]


@pytest.mark.parametrize(
    "text,ok",
    [
        ("Book a table for 6 on 2028-09-18 at 20:00", True),
        ("Reserve for 6 on 2028-09-18 at 20:00", True),
        ("Don't book a table for 6 on 2028-09-18 at 20:00", False),
        ("Book a table for 6 on 2028-09-18 at 20:00 or 21:00", False),
        ("Book a table for 6 on 2028-02-31 at 20:00", False),
        ("Book a table for 0 on 2028-09-18 at 20:00", False),
        ("Cancel my reservation", False),
        ("Book for six tomorrow", False),
    ],
)
def test_variants(text, ok):
    assert client.post("/propose", json={"text": text}).json()["proposal"] == (
        base if ok else None
    )


def test_no_token():
    assert (
        client.post("/propose", json={"mode": "gemini", "text": "test"}).status_code
        == 403
    )


def test_model_contract(monkeypatch):
    for name in ["DEMO_TOKEN", "GEMINI_MODEL", "GEMINI_API_KEY"]:
        monkeypatch.setenv(name, "fake")

    def fake(*args, **kwargs):
        return app.httpx.Response(
            200,
            request=app.httpx.Request("POST", "https://example.org"),
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": '{"intent":"book","party":6,"slot":"2028-09-18 20:00"}'
                                }
                            ]
                        }
                    }
                ]
            },
        )

    monkeypatch.setattr(app.httpx, "post", fake)
    assert (
        app.propose(app.Message(text="test", mode="gemini"), "fake")[
            "proposal"
        ].model_dump()
        == base
    )
