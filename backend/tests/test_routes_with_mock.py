from fastapi.testclient import TestClient

import backend.main as main
from backend.routes import drivers, sessions, telemetry


def make_client(monkeypatch):
    monkeypatch.setattr(main.LLMService, "initialize", lambda: None)
    return TestClient(main.app)


def test_events_endpoint_returns_mocked_schedule(monkeypatch):
    client = make_client(monkeypatch)

    monkeypatch.setattr(
        sessions.F1DataService,
        "get_event_schedule",
        lambda year: [
            {
                "round": 1,
                "country": "Bahrain",
                "location": "Sakhir",
                "event_name": "Bahrain Grand Prix",
                "event_date": "2024-03-02",
            }
        ],
    )

    response = client.get("/api/sessions/events/2024")

    assert response.status_code == 200
    assert response.json()[0]["event_name"] == "Bahrain Grand Prix"
    assert response.json()[0]["round"] == 1


def test_drivers_endpoint_returns_mocked_drivers(monkeypatch):
    client = make_client(monkeypatch)

    monkeypatch.setattr(
        drivers.F1DataService,
        "get_drivers",
        lambda year, round_num, session_type: [
            {
                "driver_number": "16",
                "broadcast_name": "C LECLERC",
                "abbreviation": "LEC",
                "driver_id": "leclerc",
                "team_name": "Ferrari",
                "team_color": "DC0000",
                "first_name": "Charles",
                "last_name": "Leclerc",
                "full_name": "Charles Leclerc",
                "headshot_url": "",
                "country_code": "MON",
                "position": 1,
            }
        ],
    )

    response = client.get("/api/drivers/?year=2024&round=8&session_type=Q")

    assert response.status_code == 200
    data = response.json()

    assert data[0]["abbreviation"] == "LEC"
    assert data[0]["team_name"] == "Ferrari"


def test_driver_fastest_lap_not_found_returns_404(monkeypatch):
    client = make_client(monkeypatch)

    monkeypatch.setattr(
        drivers.F1DataService,
        "get_driver_fastest_lap",
        lambda year, round_num, session_type, driver: None,
    )

    response = client.get(
        "/api/drivers/fastest-lap?year=2024&round=8&session_type=Q&driver=LEC"
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "No fastest lap found for driver"


def test_telemetry_compare_error_returns_404(monkeypatch):
    client = make_client(monkeypatch)

    monkeypatch.setattr(
        telemetry.F1DataService,
        "get_telemetry_comparison",
        lambda year, round_num, session_type, driver1, driver2: {
            "error": "Could not find telemetry for one or both drivers"
        },
    )

    response = client.get(
        "/api/telemetry/compare"
        "?year=2024&round=8&session_type=Q&driver1=LEC&driver2=SAI"
    )

    assert response.status_code == 404
    assert "Could not find telemetry" in response.json()["detail"]