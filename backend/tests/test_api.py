from fastapi.testclient import TestClient

import backend.main as main


def make_client(monkeypatch):
    """
    Creates a FastAPI test client without initializing the real LLM provider.
    This keeps CI safe and avoids needing OPENAI_API_KEY.
    """
    monkeypatch.setattr(main.LLMService, "initialize", lambda: None)

    return TestClient(main.app)


def test_root_endpoint(monkeypatch):
    client = make_client(monkeypatch)

    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {
        "message": "F1 Analytics API",
        "version": "1.0.0",
    }


def test_health_endpoint(monkeypatch):
    client = make_client(monkeypatch)

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


def test_session_types_endpoint(monkeypatch):
    client = make_client(monkeypatch)

    response = client.get("/api/sessions/types")

    assert response.status_code == 200

    data = response.json()
    session_codes = {item["code"] for item in data["session_types"]}

    assert "Q" in session_codes
    assert "R" in session_codes
    assert "FP1" in session_codes


def test_chat_status_endpoint_without_real_llm(monkeypatch):
    client = make_client(monkeypatch)

    monkeypatch.setattr(
        main.LLMService,
        "get_status",
        lambda: {
            "provider": "demo",
            "model_name": "demo-model",
            "configured": False,
        },
    )

    response = client.get("/api/chat/status")

    assert response.status_code == 200

    data = response.json()
    assert data["provider"] == "demo"
    assert data["model"] == "demo-model"
    assert data["configured"] is False