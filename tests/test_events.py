import sqlite3
import time

from dashboard.hm_events import EventRecorder


def test_observer_records_calls_and_human_wait_without_prompt(tmp_path):
    recorder = EventRecorder(tmp_path)
    recorder.api_call(session_id='s', model='m', provider='p', started_at=100, ended_at=102, api_duration=2, usage={'input_tokens': 10, 'cache_read_tokens': 20})
    recorder.request(request_id='r', session_id='s', kind='approval', prompt='private')
    recorder.resolve(request_id='r', outcome='approved', prompt='private')
    recorder.flush()
    with sqlite3.connect(tmp_path / 'plugin-data/hermes-metrics/events.db') as db:
        assert db.execute('select session_id,input_tokens,cache_read_tokens from calls').fetchone() == ('s', 10, 20)
        assert db.execute('select kind,session_id,outcome,resolved_at is not null from waits').fetchone() == ('approval','s','approved',1)
        assert 'private' not in ' '.join(str(x) for x in db.execute('select * from waits').fetchone())
    recorder.close()


def test_profile_comes_from_hermes_home(tmp_path, monkeypatch):
    monkeypatch.delenv('HERMES_PROFILE', raising=False)
    monkeypatch.setenv('HERMES_HOME', str(tmp_path / 'profiles' / 'reviewer'))
    from dashboard import hm_events
    assert hm_events.current_profile(tmp_path) == 'reviewer'
    monkeypatch.setenv('HERMES_HOME', str(tmp_path))
    assert hm_events.current_profile(tmp_path) == 'default'


def test_bad_payloads_do_not_raise(tmp_path):
    recorder = EventRecorder(tmp_path)
    recorder.api_call(usage=object())
    recorder.api_call(session_id=None, model=None, provider=None, ended_at=None, api_duration=None, finish_reason=None, usage=None)
    recorder.request(request_id=None)
    recorder.resolve(request_id=None)
    recorder.flush()
    with sqlite3.connect(tmp_path / 'plugin-data/hermes-metrics/events.db') as db:
        assert db.execute('select count(*) from calls').fetchone() == (0,), 'a call with no model is not recorded'
    recorder.close()


def test_approval_choice_is_recorded_without_the_command(tmp_path):
    recorder = EventRecorder(tmp_path)
    recorder.approval(session_id='s', pattern_key='rm -rf', description='delete files', choice='once', command='rm -rf /secret')
    recorder.approval(session_id='s', pattern_key='x', description='y', choice=None)
    recorder.flush()
    with sqlite3.connect(tmp_path / 'plugin-data/hermes-metrics/events.db') as db:
        rows = db.execute('select session_id,pattern_key,description,choice from approvals').fetchall()
    assert rows == [('s', 'rm -rf', 'delete files', 'once')]
    recorder.close()
