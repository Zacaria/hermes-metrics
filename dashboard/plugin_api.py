"""Dashboard router, also loadable directly from a file path by Hermes."""
import json
import sys
from pathlib import Path
from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from hermes_constants import get_hermes_home
from hermes_cli import kanban_db, profiles
from hermes_cli.kanban_db_connect import connect_closing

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
import hm_fix as fix
import hm_events as events
import hm_core as core


def _pricing_table():
    from agent.usage_pricing import get_pricing_entry
    return get_pricing_entry


def wire(events, core, fix):
    events.host_home = get_hermes_home
    core._pricing_table = _pricing_table
    fix.kb, fix.profiles, fix.connect_closing = kanban_db, profiles, connect_closing


wire(events, core, fix)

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
    result = dict(insights.get_cached(period(days)))
    result['fix'] = fix.state(aggregation.root_path())
    return JSONResponse(result)


class PreviewRequest(BaseModel):
    days: int
    key: str = Field(max_length=300)


class FixRequest(PreviewRequest):
    preview: str = Field(max_length=64)
    board: str = Field(max_length=100)


def _fix(call, *args):
    try:
        return call(*args, aggregation.root_path())
    except fix.NotFound:
        raise HTTPException(status_code=404, detail='Finding not found')
    except fix.Expired:
        raise HTTPException(status_code=409, detail='Preview expired')
    except fix.UnknownBoard:
        raise HTTPException(status_code=422, detail='Unknown board')
    except fix.Unavailable:
        raise HTTPException(status_code=503, detail='Kanban unavailable')
    except Exception:
        fix.logger.exception('hermes-metrics: cannot prepare or create the investigation card')
        raise HTTPException(status_code=503, detail='Kanban unavailable')


@router.post('/fix/preview')
def post_fix_preview(request: PreviewRequest):
    return _fix(fix.preview, period(request.days), request.key)


@router.post('/fix')
def post_fix(request: FixRequest):
    return _fix(fix.create, period(request.days), request.key, request.preview, request.board)


@router.get('/health')
def health():
    try:
        version = json.loads((_dashboard / 'manifest.json').read_text())['version']
    except (OSError, ValueError, KeyError):
        version = None
    return {'ok': True, 'version': version}
