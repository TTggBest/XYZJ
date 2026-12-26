from io import BytesIO
import pytest
from openpyxl import Workbook, load_workbook
from zhiju.services.xiaowu_sync import parse_binding, parse_cid, match_cid, match_binding, export_workbook, BINDING_HEADERS, CID_HEADERS, CID_TEMPLATE, BINDING_TEMPLATE


def xlsx(rows):
    book = Workbook(); sheet = book.active
    for row in rows: sheet.append(row)
    output = BytesIO(); book.save(output); return output.getvalue()


def test_binding_uses_video_schedule_mapping_not_title():
    rows = parse_binding(xlsx([['视频ID','频道ID','标题'],['video1','UC1','不能当作剧名']]), 'input.xlsx')
    result = match_binding(rows, {'video1': {'channel':'UC1','titles':['真正的剧名'],'language':'泰语','source':'频道上架信息 → 排期'} })
    assert result[0]['values'] == ['video1','真正的剧名','译制代运营','泰语']
    assert result[0]['issues'] == []


def test_binding_missing_conflict_and_wrong_channel_are_visible():
    rows = [{'video_id':'v','channel_id':'UC2','file':'x.xlsx','line':2}]
    result = match_binding(rows, {'v':{'channel':'UC1','titles':['甲','乙'],'language':'英语','source':'排期'}})
    assert result[0]['issues']
    assert result[0]['values'][1] == ''
    assert match_binding(rows,{})[0]['issues']


def test_cid_keeps_template_and_merges_claimants_across_files():
    first = parse_cid(
        '\ufeff片单名,视频链接,禁播方\r\n剧甲,https://youtube.com/watch?v=dQw4w9WgXcQ,"FUTURE TV Co,Ltd"\r\n'.encode(),
        'one.csv',
    )
    second = parse_cid('片单名,视频链接,禁播方\n剧甲,https://youtu.be/dQw4w9WgXcQ,另一权利方\n'.encode(), 'two.csv')
    context = {'dQw4w9WgXcQ': {'channel': 'UC' + 'a' * 22, 'video_title': '', 'titles': ['剧库原名']}}
    rows = match_cid(first + second + second, context)
    assert len(rows) == 1
    assert rows[0]['legacy_indices'] == [0, 1, 2]
    sheet = load_workbook(BytesIO(export_workbook('cid', rows))).active
    template = load_workbook(CID_TEMPLATE).active
    assert sheet.title == template.title
    assert list(sheet.values)[:2] == list(template.values)
    assert sheet['A1'].style_id == template['A1'].style_id
    assert sheet.row_dimensions[2].height == template.row_dimensions[2].height
    assert list(sheet.values)[2] == ('dQw4w9WgXcQ', 'UC' + 'a' * 22, None, 'FUTURE TV Co,Ltd,另一权利方', '剧库原名')


def test_invalid_row_is_not_silently_dropped_and_export_blocks():
    rows = match_cid(parse_cid('片单名,视频链接,禁播方\n甲,,乙\n'.encode(), 'a.csv'), {})
    assert len(rows) == 1 and len(rows[0]['issues']) == 3
    with pytest.raises(ValueError):
        export_workbook('cid', rows)


def test_cid_requires_one_linked_drama_in_the_correct_channel():
    video_id = 'dQw4w9WgXcQ'
    channel_id = 'UC' + 'a' * 22
    row = {'file': 'input.csv', 'line': 2, 'video_id': video_id, 'channel_id': channel_id,
           'video_title': '频道标题', 'claimant': '机构甲', 'series': '频道标题'}
    for match in (
        {'channel': channel_id, 'titles': ['甲', '乙']},
        {'channel': 'UC' + 'b' * 22, 'titles': ['甲']},
    ):
        preview = match_cid([row], {video_id: match})[0]
        assert preview['values'][2] == '频道标题'
        assert preview['values'][4] == ''
        assert any('人工核对' in issue for issue in preview['issues'])


def test_binding_export_exact_headers_and_fixed_package():
    rows=[{'values':['abc','剧名','错误套餐','西班牙语'],'issues':[]}]
    book=load_workbook(BytesIO(export_workbook('binding',rows)))
    template = load_workbook(BINDING_TEMPLATE)
    assert book.active.title == template.active.title
    assert list(book.active.values)[:2] == list(template.active.values)[:2]
    assert list(book.active.values)[2] == ('abc', None, '剧名', '译制代运营', '西班牙语')

from test_v14_runs import store
from zhiju.database import TenantSession
from zhiju.models import Channel, Drama
from zhiju.models.operations import ChannelScheduleEntry, Language
from zhiju.models.youtube import YoutubeVideo
from zhiju.services.xiaowu_sync import binding_context
from datetime import date, datetime


def test_database_matches_video_linked_schedule_and_keeps_tenant_scope(store):
    with TenantSession(store,info={'tenant_id':'tenant-a'}) as s:
        channel=s.get(Channel,'channel-a');channel.default_language='th'
        # Existing channels may store language codes before the language catalog is populated.
        schedule=ChannelScheduleEntry(id='schedule-a',channel_id=channel.id,drama_id='drama-a',publish_slot_id='slot-a',publish_date=date(2026,11,4),planned_local_time=datetime(2026,11,4,10),planned_beijing_time=datetime(2026,11,4,11),planned_utc_time=datetime(2026,11,4,3),idempotency_key='small-five')
        s.add(schedule)
        s.add(YoutubeVideo(youtube_video_id='abc123',channel_id=channel.id,schedule_id='schedule-a',title='标题不能当剧名',url='https://youtube.com/watch?v=abc123',privacy_status='public',publish_status='published',source='youtube_sync'))
        s.commit()
        rows=[{'video_id':'abc123','channel_id':'UC-a','file':'source.xlsx','line':2}]
        matched=match_binding(rows,binding_context(s,rows))
        assert matched[0]['values']==['abc123','剧目','译制代运营','泰语']
        assert not matched[0]['issues']
    with TenantSession(store,info={'tenant_id':'tenant-b'}) as s:
        assert binding_context(s,rows)=={}


def test_preview_and_binary_export_http_entry(store):
    from fastapi.testclient import TestClient
    from zhiju.app import create_app
    from zhiju.auth_context import get_tenant_db
    app=create_app()
    def db():
        with TenantSession(store,info={'tenant_id':'tenant-a'}) as s: yield s
    app.dependency_overrides[get_tenant_db]=db
    client=TestClient(app)
    channel_id = 'UC' + 'a' * 22
    with TenantSession(store, info={'tenant_id': 'tenant-a'}) as session:
        session.get(Channel, 'channel-a').youtube_channel_id = channel_id
        session.add(YoutubeVideo(youtube_video_id='dQw4w9WgXcQ', channel_id='channel-a',
                                 title='视频甲', drama_id='drama-a', url='https://youtu.be/dQw4w9WgXcQ',
                                 privacy_status='public', publish_status='published', source='youtube_sync'))
        session.commit()
    first = ('files', ('one.csv', '片单名,视频链接,禁播方\n甲,https://youtube.com/watch?v=dQw4w9WgXcQ,机构甲\n'.encode(), 'text/csv'))
    second = ('files', ('two.csv', f'片单名,视频链接,禁播方,频道ID\n乙,https://youtube.com/shorts/00000000001,机构乙,{channel_id}\n'.encode(), 'text/csv'))
    response = client.post('/api/v3/xiaowu-sync/preview/cid', files=[first, second])
    assert response.status_code == 200, response.text
    preview = response.json()
    assert preview['headers'] == CID_HEADERS
    assert preview['file_count'] == 2 and preview['total'] == 2 and preview['issue_count'] == 1
    assert preview['rows'][1]['values'][4] == ''
    assert '人工核对' in preview['rows'][1]['issues'][-1]
    assert preview['legacy']['rows'][0]['values'][2] == '剧目'
    assert preview['legacy']['rows'][1]['values'][2] == ''
    assert client.post('/api/v3/xiaowu-sync/export', json={'kind':'cid', 'rows':preview['rows']}).status_code == 422
    output = client.post('/api/v3/xiaowu-sync/export', json={'kind': 'cid', 'rows': preview['rows'][:1]})
    assert output.status_code == 200, output.text
    book = load_workbook(BytesIO(output.content))
    assert list(book.active.values)[2:] == [
        ('dQw4w9WgXcQ', channel_id, '视频甲', '机构甲', '剧目'),
    ]
    assert client.post('/api/v3/xiaowu-sync/preview/cid',files={'files':('bad.csv',b'wrong','text/csv')}).status_code==422


def test_legacy_cid_export_preserves_original_rows_after_short_name_review(store):
    from fastapi.testclient import TestClient
    from zhiju.app import create_app
    from zhiju.auth_context import get_tenant_db

    app = create_app()
    def db():
        with TenantSession(store, info={'tenant_id': 'tenant-a'}) as session:
            yield session
    app.dependency_overrides[get_tenant_db] = db
    client = TestClient(app)
    link = 'https://youtu.be/dQw4w9WgXcQ'
    files = [
        ('files', (name, f'片单名,视频链接,禁播方\n甲,{link},{claimant}\n'.encode(), 'text/csv'))
        for name, claimant in [('one.csv', '机构甲'), ('two.csv', '机构乙')]
    ]
    preview = client.post('/api/v3/xiaowu-sync/preview/cid', files=files).json()
    assert preview['issue_count'] == 2
    legacy = preview['legacy']
    assert legacy['issue_count'] == 2
    for row in legacy['rows']:
        row['values'][2] = '人工确认剧名'
        row['issues'] = []
    output = client.post('/api/v3/xiaowu-sync/export', json={'kind': 'cid-legacy', 'rows': legacy['rows']})
    assert output.status_code == 200, output.text
    sheet = load_workbook(BytesIO(output.content)).active
    assert sheet.title == '解CID'
    assert list(sheet.values) == [
        ('填写方名称', '授权方', '片单名', '视频链接', '禁播方（如不是被xiaowu匹配，请务必在此列备注）', '授权证明'),
        (None, '杭州小五和她的兄弟们科技有限公司', '人工确认剧名', link, '机构甲', None),
        (None, '杭州小五和她的兄弟们科技有限公司', '人工确认剧名', link, '机构乙', None),
    ]
    assert sheet['D2'].hyperlink.target == link and sheet.freeze_panes == 'A2'
    legacy['rows'][0]['values'][4] = ''
    assert client.post('/api/v3/xiaowu-sync/export', json={'kind': 'cid-legacy', 'rows': legacy['rows']}).status_code == 422


@pytest.mark.parametrize(('stored','expected'), [('巴西葡萄牙语','葡萄牙语'),('印度尼西亚语','印尼语'),('法语','法语')])
def test_xiaowu_language_names_in_preview_and_existing_export_rows(stored,expected):
    rows=[{'video_id':'v','channel_id':'UC','file':'a.xlsx','line':2}]
    preview=match_binding(rows,{'v':{'channel':'UC','titles':['剧名'],'language':stored,'source':'频道上架信息 → 排期'}})
    assert preview[0]['values'][3]==expected
    # Re-export a preview created before the label correction as well.
    book=load_workbook(BytesIO(export_workbook('binding',[{'values':['v','剧名','译制代运营',stored],'issues':[]} ])))
    assert book.active.cell(3,5).value==expected
