"""Dashboard router, also loadable directly from a file path by Hermes."""
import sys
from pathlib import Path
from fastapi import APIRouter, HTTPException

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hm_summary as aggregation

router = APIRouter()


@router.get('/summary')
def get_summary(days: int = 7):
    if days not in (1, 7, 30, 90):
        raise HTTPException(status_code=422, detail='days must be 1, 7, 30 or 90')
    return aggregation.get_cached(days)


@router.get('/health')
def health():
    return {'ok': True}
