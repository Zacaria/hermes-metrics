"""Make `dashboard` importable when pytest is run as a script, without `python -m`."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
