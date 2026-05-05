"""
Structured JSON logging for cloud deployment.
Call configure_logging() once at application startup.
"""
import json
import logging
import os
import sys
from datetime import datetime, timezone

# Fields that are internal to LogRecord and should not be forwarded as extras
_SKIP_FIELDS = frozenset({
    "name", "msg", "args", "levelname", "levelno", "pathname", "filename",
    "module", "exc_info", "exc_text", "stack_info", "lineno", "funcName",
    "created", "msecs", "relativeCreated", "thread", "threadName",
    "processName", "process", "message", "taskName",
})


class _JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry: dict = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)
        # Attach any extra fields passed via extra={...}
        for key, val in record.__dict__.items():
            if key not in _SKIP_FIELDS:
                entry[key] = val
        return json.dumps(entry, default=str)


def configure_logging() -> None:
    level_name = os.getenv("LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(_JsonFormatter())

    root = logging.getLogger()
    root.setLevel(level)
    root.handlers = [handler]

    # Suppress noisy third-party loggers that aren't useful in pod logs
    for name in ("uvicorn.access", "fastf1", "httpx", "httpcore"):
        logging.getLogger(name).setLevel(logging.WARNING)


def log_env_check(logger: logging.Logger) -> None:
    """Log which environment variables are present without revealing secret values."""
    openai_key = os.getenv("OPENAI_API_KEY", "")
    logger.info(
        "Environment configuration",
        extra={
            "OPENAI_API_KEY_present": bool(openai_key),
            # Show only first 8 chars so you can verify it's the right key
            "OPENAI_API_KEY_prefix": (openai_key[:8] + "...") if openai_key else "MISSING",
            "LLM_PROVIDER": os.getenv("LLM_PROVIDER", "auto"),
            "OPENAI_MODEL": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
            "CORS_ORIGINS": os.getenv("CORS_ORIGINS", "(default: localhost only)"),
            "FASTF1_CACHE": os.getenv("FASTF1_CACHE", "/tmp/fastf1_cache"),
            "LOG_LEVEL": os.getenv("LOG_LEVEL", "INFO"),
            "AWS_ACCESS_KEY_ID_present": bool(os.getenv("AWS_ACCESS_KEY_ID")),
        },
    )
