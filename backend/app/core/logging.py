import logging
import sys


def setup_logging(level: str = "INFO") -> logging.Logger:
    """Configure structured console logging for VYOMA AI backend."""
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        handlers=[logging.StreamHandler(sys.stdout)],
    )
    return logging.getLogger("vyoma")


logger = setup_logging()
