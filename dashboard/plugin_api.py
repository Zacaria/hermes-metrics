"""Dashboard router, also loadable directly from a file path by Hermes."""
import json
import sys
from pathlib import Path
from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse

# Hermes remounts this file but does not evict the helper modules' plain names.
# Evict only helpers loaded from this plugin, never similarly named modules elsewhere.
_dashboard = Path(__file__).resolve().parent
for _name, _module in list(sys.modules.items()):
    _file = getattr(_module, '__file__', None)
    if _name.startswith('hm_') and _file:
        try:
            if Path(_file).resolve().is_relative_to(_dashboard):
                sys.modules.pop(_name, None)
        except (OSError, ValueError):
            pass
sys.path.insert(0, str(_dashboard))
import hm_summary as aggregation
import hm_insights as insights

router = APIRouter()


def period(days):
    if days not in (1, 7, 30, 90):
        raise HTTPException(status_code=422, detail='days must be 1, 7, 30 or 90')
    return days


@router.get('/summary')
def get_summary(days: int = 7):
    return JSONResponse(aggregation.get_cached(period(days)))


@router.get('/insights')
def get_insights(days: int = 7):
    return JSONResponse(insights.get_cached(period(days)))


@router.get('/health')
def health():
    try:
        version = json.loads((_dashboard / 'manifest.json').read_text())['version']
    except (OSError, ValueError, KeyError):
        version = None
    return {'ok': True, 'version': version}
