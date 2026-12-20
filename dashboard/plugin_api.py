"""Dashboard router, also loadable directly from a file path by Hermes."""
import gzip
import json
import sys
from pathlib import Path
from fastapi import APIRouter, HTTPException, Request, Response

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
import hm_activity as activity

router = APIRouter()


@router.get('/summary')
def get_summary(days: int = 7):
    if days not in (1, 7, 30, 90):
        raise HTTPException(status_code=422, detail='days must be 1, 7, 30 or 90')
    return aggregation.get_cached(days)


@router.get('/activity')
def get_activity(request: Request, days: str = '7'):
    if days not in ('1', '7', '30', '90'):
        raise HTTPException(status_code=422, detail='days must be 1, 7, 30 or 90')
    # 90 days weigh several MB of JSON and the dashboard does not compress responses.
    body = json.dumps(activity.get_cached(int(days)), ensure_ascii=False, separators=(',', ':')).encode()
    if 'gzip' in request.headers.get('accept-encoding', ''):
        return Response(gzip.compress(body, 6), media_type='application/json', headers={'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding'})
    return Response(body, media_type='application/json')


@router.get('/health')
def health():
    return {'ok': True}
