"""
In-memory cache for pre-computed telemetry analysis summaries.
Keyed by (year, round, session_type, driver_pair) with a 30-minute TTL.
Driver order is normalized so VER-HAM and HAM-VER share the same entry.
"""
import time
from typing import Any, Optional

_store: dict = {}
_TTL = 1800  # 30 minutes


def _key(year: int, round_num: int, session_type: str, driver1: str, driver2: str) -> tuple:
    pair = tuple(sorted([driver1.upper(), driver2.upper()]))
    return (year, round_num, session_type.upper(), pair)


def get(year: int, round_num: int, session_type: str, driver1: str, driver2: str) -> Optional[Any]:
    entry = _store.get(_key(year, round_num, session_type, driver1, driver2))
    if entry and (time.time() - entry["ts"] < _TTL):
        return entry["data"]
    return None


def put(year: int, round_num: int, session_type: str, driver1: str, driver2: str, data: Any) -> None:
    _store[_key(year, round_num, session_type, driver1, driver2)] = {
        "data": data,
        "ts": time.time(),
    }
