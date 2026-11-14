from importlib.util import spec_from_file_location,module_from_spec
from pathlib import Path
from alembic.migration import MigrationContext
from alembic.operations import Operations
import sqlalchemy as sa
from zhiju.database import TenantSession
from zhiju.models import Drama,DramaProductionState
from test_v14_api import client,store


def test_migration_classifies_existing_dramas_without_changing_their_data(monkeypatch):
    spec=spec_from_file_location('drama_kind_migration',Path(__file__).parents[1]/'alembic/versions/f24a20261115_drama_kind.py')
    migration=module_from_spec(spec);spec.loader.exec_module(migration)
    engine=sa.create_engine('sqlite://')
    with engine.begin() as c:
        c.execute(sa.text('CREATE TABLE dramas (id TEXT PRIMARY KEY, chinese_title TEXT, status TEXT)'))
        c.execute(sa.text("INSERT INTO dramas VALUES ('old','历史剧目','active')"))
        monkeypatch.setattr(migration,'op',Operations(MigrationContext.configure(c)))
        migration.upgrade()
        assert tuple(c.execute(sa.text('SELECT * FROM dramas')).one())==('old','历史剧目','active','ai_live_action')
        c.execute(sa.text("INSERT INTO dramas VALUES ('real','真人剧','active','live_action')"))
        migration.downgrade()
        assert list(c.execute(sa.text('SELECT id,chinese_title,status FROM dramas ORDER BY id')))==[('old','历史剧目','active'),('real','真人剧','active')]


def test_library_and_progress_filter_by_kind_with_separate_statistics(client,store):
    with TenantSession(store,info={'tenant_id':'tenant-a'}) as s:
        s.add(Drama(id='live',drama_number=3,drama_code='LIVE',chinese_title='真人剧',normalized_title='真人剧',drama_kind='live_action'))
        s.add(DramaProductionState(drama_id='live',production_completion_status='completed'))
        s.commit()
    ai=client.get('/api/v3/dramas/library',params={'drama_kind':'ai_live_action'}).raise_for_status().json()
    live=client.get('/api/v3/dramas/library',params={'drama_kind':'live_action'}).raise_for_status().json()
    assert ai['total']==ai['summary']['total']==1
    assert [r['id'] for r in ai['items']]==['drama-a']
    assert live['total']==live['summary']['active']==1
    assert live['items'][0]['drama_kind']=='live_action'
    progress=client.get('/api/v3/drama-production',params={'drama_kind':'live_action'}).raise_for_status().json()
    assert [r['drama_id'] for r in progress['items']]==['live']
    assert client.get('/api/v3/dramas/library',params={'drama_kind':'wrong'}).status_code==422


def test_scheduling_default_and_override_select_kind_without_changing_history_flow(client,store):
    from test_schedule_planning_api import seed
    from zhiju.models import ChannelSchedulePlan
    seed(store)
    config=client.get('/api/v3/v14/settings').raise_for_status().json()
    config['default_schedule_drama_kind']='live_action'
    assert client.put('/api/v3/v14/settings',json=config).status_code==200
    path='/api/v3/channels/channel-a/schedule-plans'
    request={'start_date':'2026-11-03','end_date':'2026-11-03','daily_count':1}
    # An empty real-drama pool must not fall back to AI dramas.
    assert client.post(path,json=request).status_code==409
    with TenantSession(store,info={'tenant_id':'tenant-a'}) as s:
        s.add(Drama(id='real',drama_number=3,drama_code='REAL',chinese_title='真人剧',normalized_title='真人剧',
            drama_kind='live_action',content_summary='女主夺回公司'))
        s.add(DramaProductionState(drama_id='real',production_completion_status='completed',finished_languages=['en'],total_duration_seconds=7200))
        s.commit()

    for day,kind,drama_id in [('2026-11-03','ai_live_action','drama-a'),('2026-11-04',None,'real')]:
        body={**request,'start_date':day,'end_date':day}
        if kind:body['drama_kind']=kind
        plan=client.post(path,json=body).raise_for_status().json()
        assert plan['input_snapshot']['drama_kind']==(kind or 'live_action')
        recent=client.get(path).raise_for_status().json()
        assert next(p for p in recent if p['id']==plan['id'])['input_snapshot']['drama_kind']==(kind or 'live_action')
        assert [d['id'] for d in plan['input_snapshot']['candidates']]==[drama_id]
        if kind:
            # Legacy pending plans have no kind field and keep their original interpretation.
            with TenantSession(store,info={'tenant_id':'tenant-a'}) as s:
                row=s.get(ChannelSchedulePlan,plan['id']);snapshot=dict(row.input_snapshot);snapshot.pop('drama_kind');row.input_snapshot=snapshot;s.commit()
        claim=client.post('/api/v3/schedule-planning/claims',json={'host_id':'device-a','executor_protocol':5}).raise_for_status().json()
        result={'rows':[{'publish_date':day,'publish_slot_id':'slot-plan','drama_id':drama_id,
            'reason':'符合定位','plot_evidence':'女主遭到背叛后夺回公司。' if kind else '女主夺回公司','pairing_reason':'建立频道方向'}]}
        response=client.put(f"/api/v3/schedule-plans/{plan['id']}/result",json={'claim_id':claim['claim_id'],'result':result})
        assert response.status_code==200,response.text
        client.post(f"/api/v3/schedule-plans/{plan['id']}/apply").raise_for_status()
    assert {r['drama_id'] for r in client.get('/api/v3/schedules').json()}=={'drama-a','real'}
    assert client.get('/api/v3/v14/settings').json()['default_schedule_drama_kind']=='live_action'
    config.pop('default_schedule_drama_kind')
    client.put('/api/v3/v14/settings',json=config).raise_for_status()
    assert client.get('/api/v3/v14/settings').json()['default_schedule_drama_kind']=='live_action'


def test_csv_and_legacy_updates_preserve_existing_classification(client,store):
    with TenantSession(store,info={'tenant_id':'tenant-a'}) as s:
        d=s.get(Drama,'drama-a');d.drama_kind='live_action';s.commit()
    name=client.get('/api/v3/dramas/drama-a').json()['chinese_title']
    client.patch('/api/v3/dramas/drama-a',json={'chinese_title':name}).raise_for_status()
    assert client.get('/api/v3/dramas/drama-a').json()['drama_kind']=='live_action'
    client.post('/api/v3/dramas/bulk-csv',json={'content':f'作品名称,内容概述\n{name},更新剧情\n','drama_kind':'ai_live_action'}).raise_for_status()
    assert client.get('/api/v3/dramas/drama-a').json()['drama_kind']=='live_action'
    client.post('/api/v3/dramas/bulk-csv',json={'content':f'作品名称,剧种\n{name},AI真人剧\n'}).raise_for_status()
    assert client.get('/api/v3/dramas/drama-a').json()['drama_kind']=='ai_live_action'
    response=client.post('/api/v3/dramas/bulk-csv',json={'content':f'作品名称,剧种\n{name},未知剧种\n'})
    assert response.status_code==409,response.text


def test_manual_scheduling_selection_filters_and_rejects_wrong_kind(client,store):
    from test_schedule_planning_api import seed
    seed(store)
    assert client.get('/api/v3/schedules/eligible-dramas',params={'drama_kind':'live_action'}).json()==[]
    assert [r['id'] for r in client.get('/api/v3/schedules/eligible-dramas',params={'drama_kind':'ai_live_action'}).json()]==['drama-a']
    response=client.post('/api/v3/channels/channel-a/schedules',json={'drama_id':'drama-a','drama_kind':'live_action',
        'publish_slot_id':'unused-slot','publish_date':'2026-11-03','idempotency_key':'manual-wrong-kind'})
    assert response.status_code==409 and '剧种' in response.text,response.text


def test_kind_pagination_and_default_are_available_without_executor_admin_access(client,store):
    from dataclasses import replace
    from test_v14_api import PRINCIPAL
    from zhiju.auth_context import get_current_principal
    from zhiju.models.v14 import V14Setting
    with TenantSession(store,info={'tenant_id':'tenant-a'}) as s:
        for number in range(10,130):
            s.add(Drama(id=f'drama-{number}',drama_number=number,drama_code=f'D-{number}',chinese_title=f'剧{number}',
                normalized_title=f'剧{number}',drama_kind='ai_live_action' if number<65 else 'live_action'))
        config=dict(s.scalar(sa.select(V14Setting)).payload);config['default_schedule_drama_kind']='live_action'
        s.scalar(sa.select(V14Setting)).payload=config;s.commit()
    client.app.dependency_overrides[get_current_principal]=lambda:replace(PRINCIPAL,membership_role='viewer')
    defaults=client.get('/api/v3/schedule-planning/defaults').raise_for_status().json()
    assert defaults=={'drama_kind':'live_action'}
    assert client.get('/api/v3/v14/settings').status_code==403
    for path in ('/api/v3/dramas/library','/api/v3/drama-production'):
        data=client.get(path,params={'drama_kind':'ai_live_action'}).raise_for_status().json()
        assert data['total']==56 and len(data['items'])==50
        assert [r['drama_number'] for r in data['items']]==[1,*range(10,59)]
        data=client.get(path,params={'drama_kind':'live_action','page_size':100,'sort_order':'desc'}).raise_for_status().json()
        assert data['total']==65
        assert [r['drama_number'] for r in data['items']]==list(range(129,64,-1))
