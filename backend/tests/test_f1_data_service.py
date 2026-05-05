import pandas as pd

from backend.services.f1_data import F1DataService
from data.raw.collector import F1DataCollector


def build_fake_telemetry(speed_offset: int = 0) -> pd.DataFrame:
    return pd.DataFrame(
        {
            "Distance": [0, 10, 20, 30, 40, 50],
            "Speed": [100 + speed_offset, 110 + speed_offset, 120 + speed_offset, 115 + speed_offset, 105 + speed_offset, 100 + speed_offset],
            "Throttle": [100, 100, 80, 40, 20, 100],
            "Brake": [False, False, False, True, True, False],
            "nGear": [6, 6, 7, 5, 4, 6],
            "RPM": [10500, 10600, 10800, 9800, 9200, 10400],
            "DRS": [1, 1, 1, 0, 0, 1],
        }
    )


def test_get_telemetry_comparison_returns_expected_shape(monkeypatch):
    def fake_get_lap_telemetry(year, round_num, session_type, driver):
        if driver == "LEC":
            return build_fake_telemetry(speed_offset=0)
        if driver == "SAI":
            return build_fake_telemetry(speed_offset=5)
        return None

    monkeypatch.setattr(
        F1DataCollector,
        "get_lap_telemetry",
        fake_get_lap_telemetry,
    )

    result = F1DataService.get_telemetry_comparison(
        year=2024,
        round_num=8,
        session_type="Q",
        driver1="LEC",
        driver2="SAI",
    )

    assert result["driver1"] == "LEC"
    assert result["driver2"] == "SAI"
    assert result["total_distance"] == 50

    assert len(result["telemetry1"]) > 0
    assert len(result["telemetry2"]) > 0
    assert len(result["delta"]) > 0

    first_point = result["telemetry1"][0]
    assert set(first_point.keys()) == {
        "distance",
        "speed",
        "throttle",
        "brake",
        "gear",
        "rpm",
        "drs",
    }

    first_delta = result["delta"][0]
    assert "distance" in first_delta
    assert "delta" in first_delta
    assert "cumulative_delta" in first_delta