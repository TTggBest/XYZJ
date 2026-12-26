"""小五登记文件转换；只读智矩数据，不提交到第三方。"""
import csv
import re
from io import BytesIO, StringIO
from pathlib import Path
from zipfile import BadZipFile

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from sqlalchemy import or_, select

from zhiju.models.identity import Channel
from zhiju.models.operations import ChannelScheduleEntry, Drama, Language
from zhiju.models.youtube import YoutubeVideo
from zhiju.services.feishu_sync import DRAMA_LANGUAGE_COLUMNS, video_id_from_url

BINDING_HEADERS = ['*视频ID/Video ID', "*作品名称/Works's name", '*运作套餐/Operational Package', '发布语种/Publish language']
CID_HEADERS = ['*视频ID/Video ID', '*频道ID/Channel ID', '视频标题/Video title',
               '*版权冲突方/Copyright claimant', '*短剧名/Series name']
LEGACY_CID_HEADERS = ['填写方名称', '授权方', '片单名', '视频链接',
                      '禁播方（如不是被xiaowu匹配，请务必在此列备注）', '授权证明']
CID_AUTHORIZER = '杭州小五和她的兄弟们科技有限公司'
CID_TEMPLATE = Path(__file__).with_name('templates') / 'copyright_issue_import.xlsx'
BINDING_TEMPLATE = CID_TEMPLATE.with_name('video_registration_import.xlsx')
VIDEO_ID = re.compile(r'[A-Za-z0-9_-]{11}')
CHANNEL_ID = re.compile(r'UC[A-Za-z0-9_-]{22}')
PACKAGE = '译制代运营'
# 小五登记系统接受的语种名称，与频道内部语言标签分开。
XIAOWU_LANGUAGE_NAMES = {'巴西葡萄牙语':'葡萄牙语', '印度尼西亚语':'印尼语'}


def text(value):
    return '' if value is None else str(value).strip()


def parse_binding(content, filename):
    try:
        book = load_workbook(BytesIO(content), read_only=True, data_only=True)
    except (BadZipFile, ValueError, OSError) as exc:
        raise ValueError(f'{filename}：无法读取 XLSX 文件') from exc
    try:
        sheet = book.active
        values = sheet.iter_rows(values_only=True)
        headers = [text(v) for v in next(values, ())]
        if '视频ID' not in headers:
            raise ValueError(f'{filename}：缺少“视频ID”列')
        result = []
        for line, row in enumerate(values, 2):
            if not any(text(v) for v in row):
                continue
            record = dict(zip(headers, row))
            result.append({'video_id':text(record.get('视频ID')), 'channel_id':text(record.get('频道ID')), 'file':filename, 'line':line})
        if not result:
            raise ValueError(f'{filename}：没有视频数据')
        return result
    finally:
        book.close()


def binding_context(session, rows):
    """按视频登记及关联排期取剧目；不按视频标题模糊匹配。"""
    ids = {r['video_id'] for r in rows if r['video_id']}
    if not ids:
        return {}
    videos = list(session.scalars(select(YoutubeVideo).where(YoutubeVideo.youtube_video_id.in_(ids))))
    schedule_ids = {v.schedule_id for v in videos if v.schedule_id}
    schedules = list(session.scalars(select(ChannelScheduleEntry).where(or_(
        ChannelScheduleEntry.source_video_id.in_(ids), ChannelScheduleEntry.id.in_(schedule_ids)
    ))))
    channel_ids = {v.channel_id for v in videos} | {s.channel_id for s in schedules}
    channels = {c.id:c for c in session.scalars(select(Channel).where(Channel.id.in_(channel_ids)))}
    drama_ids = {v.drama_id for v in videos if v.drama_id} | {s.drama_id for s in schedules}
    titles = dict(session.execute(select(Drama.id, Drama.chinese_title).where(Drama.id.in_(drama_ids))).all())
    languages = {value[0]:value[1] for value in DRAMA_LANGUAGE_COLUMNS.values()}
    languages.update(dict(session.execute(select(Language.code, Language.name_zh)).all()))
    result = {}
    for vid in ids:
        matched_videos = [v for v in videos if v.youtube_video_id == vid]
        linked_ids = {v.schedule_id for v in matched_videos if v.schedule_id}
        matched_schedules = [s for s in schedules if s.source_video_id == vid or s.id in linked_ids]
        matches = matched_videos + matched_schedules
        if not matches:
            continue
        linked_channels = {m.channel_id for m in matches}
        channel = channels.get(next(iter(linked_channels))) if len(linked_channels)==1 else None
        matched_drama_ids = {m.drama_id for m in matches if m.drama_id in titles}
        names = sorted(titles[drama_id] for drama_id in matched_drama_ids)
        result[vid] = {'channel': channel.youtube_channel_id if channel else '',
                       'titles':names, 'video_title':matched_videos[0].title if matched_videos else '',
                       'language': languages.get(channel.default_language, '') if channel else '',
                       'source':'频道上架信息 → 排期' if matched_videos and matched_schedules else ('频道上架信息' if matched_videos else '排期视频ID')}
    return result


def match_binding(rows, context):
    result = []
    for row in rows:
        match = context.get(row['video_id'])
        issues = []
        title = language = source = ''
        if not row['video_id']:
            issues.append('视频ID为空')
        elif not match:
            issues.append('智矩未找到该视频的上架信息或排期')
        else:
            source = match['source']
            if not match['channel'] or (row['channel_id'] and row['channel_id'] != match['channel']):
                issues.append('视频所属频道与上传表不一致或存在冲突')
            else:
                if len(match['titles']) != 1:
                    issues.append('未找到唯一对应剧名，请核对视频关联排期')
                else:
                    title = match['titles'][0]
                language = XIAOWU_LANGUAGE_NAMES.get(match['language'], match['language'])
                if not language:
                    issues.append('对应频道未配置发布语种')
        result.append({**row, 'values':[row['video_id'],title,PACKAGE,language], 'source':source, 'issues':issues})
    return result


def parse_cid(content, filename):
    try:
        data = content.decode('utf-8-sig')
    except UnicodeDecodeError as exc:
        raise ValueError(f'{filename}：请使用 UTF-8 CSV 文件') from exc
    reader = csv.DictReader(StringIO(data, newline=''))
    if not reader.fieldnames or not {'片单名','视频链接','禁播方'}.issubset(reader.fieldnames):
        raise ValueError(f'{filename}：需要“片单名、视频链接、禁播方”三列')
    result=[]
    for row in reader:
        if not any(text(v) for v in row.values() if isinstance(v,str)):
            continue
        link = text(row.get('视频链接'))
        try:
            video_id = video_id_from_url(link if '://' in link else 'https://' + link)
        except ValueError:
            video_id = ''
        result.append({
            'file': filename, 'line': reader.line_num, 'video_id': video_id, 'video_link': link,
            'channel_id': text(row.get('频道ID')), 'video_title': text(row.get('视频标题')),
            'claimant': text(row.get('禁播方')), 'series': text(row.get('片单名')),
        })
    if not result:
        raise ValueError(f'{filename}：没有 CID 数据')
    return result


def legacy_cid_preview(rows, matched_rows):
    series_by_index = {
        index: row['values'][4]
        for row in matched_rows
        for index in row['legacy_indices']
    }
    result = []
    for index, row in enumerate(rows):
        original = [series_by_index[index], row['video_link'], row['claimant']]
        issues = [f'{label}为空' for label, value in zip(('片单名', '视频链接', '禁播方'), original) if not value]
        result.append({'file': row['file'], 'line': row['line'],
                       'values': ['', CID_AUTHORIZER, *original, ''], 'issues': issues})
    return {'rows': result, 'issue_count': sum(bool(row['issues']) for row in result)}


def match_cid(rows, context):
    result = []
    by_video = {}
    for source_index, row in enumerate(rows):
        video_id = row['video_id']
        match = context.get(video_id)
        channel = row['channel_id'] or (match['channel'] if match else '')
        title = row['video_title'] or (match.get('video_title', '') if match else '')
        claimant = row['claimant']
        series = ''
        matched_titles = match['titles'] if match and channel and channel == match['channel'] else []
        if len(matched_titles) == 1:
            series = matched_titles[0]
        issues = []
        if not VIDEO_ID.fullmatch(video_id):
            issues.append('视频链接中没有有效的 YouTube 视频 ID')
        if not CHANNEL_ID.fullmatch(channel):
            issues.append('缺少有效的频道 ID，请同步频道视频或在 CSV 中填写频道ID')
        elif match and channel != match['channel']:
            issues.append('频道 ID 与智矩记录不一致或存在冲突')
        if not claimant:
            issues.append('版权冲突方为空')
        if not series:
            issues.append('未找到唯一的剧库短剧名，请人工核对')

        preview = {**row, 'series': series, 'source': '已匹配剧库' if series else '', 'values': [video_id, channel, title, claimant, series], 'issues': issues, 'legacy_indices': [source_index]}
        if issues:
            result.append(preview)
            continue
        prior = by_video.get(video_id)
        if prior is None:
            result.append(preview)
            by_video[video_id] = (preview, [claimant])
            continue
        existing, claimants = prior
        if (channel, series) != (existing['values'][1], existing['values'][4]):
            preview['issues'].append('同一视频的频道 ID 或短剧名不一致')
            result.append(preview)
            continue
        existing['legacy_indices'].append(source_index)
        if claimant not in claimants:
            claimants.append(claimant)
            existing['values'][3] = ','.join(claimants)
        if not existing['values'][2]:
            existing['values'][2] = title
    return result


def export_workbook(kind, rows):
    if kind not in {'binding', 'cid', 'cid-legacy'} or not rows:
        raise ValueError('没有可导出的数据')
    if kind == 'binding':
        book = load_workbook(BINDING_TEMPLATE)
        sheet = book.active
        # The template's merged note at row 3 is the placeholder for the first data row.
        sheet.unmerge_cells('A3:E3')
        for index, row in enumerate(rows, start=3):
            values = [text(v) for v in row['values']]
            if row.get('issues') or len(values) != len(BINDING_HEADERS):
                raise ValueError('存在待核对的数据，请重新上传并核对预览')
            video_id, title, _, language = values
            if not (video_id and title and language):
                raise ValueError('视频ID、作品名称和发布语种不能为空')
            language = XIAOWU_LANGUAGE_NAMES.get(language, language)
            for column, value in enumerate((video_id, None, title, PACKAGE, language), start=1):
                cell = sheet.cell(index, column)
                cell.value = value
                if value is not None:
                    cell.data_type = 's'
        output = BytesIO()
        book.save(output)
        return output.getvalue()

    legacy = kind == 'cid-legacy'
    book = Workbook() if legacy else load_workbook(CID_TEMPLATE)
    sheet = book.active
    headers = LEGACY_CID_HEADERS if legacy else CID_HEADERS
    if legacy:
        sheet.title = '解CID'
        sheet.append(headers)
    for row in rows:
        values = [text(v) for v in row['values']]
        if row.get('issues') or len(values) != len(headers):
            raise ValueError('存在待核对的数据，请重新上传并核对预览')
        if legacy:
            if not all(values[2:5]):
                raise ValueError('片单名、视频链接和禁播方不能为空')
            values = ['', CID_AUTHORIZER, *values[2:5], '']
        elif not (VIDEO_ID.fullmatch(values[0]) and CHANNEL_ID.fullmatch(values[1]) and values[3] and values[4]):
            raise ValueError('需要有效的视频ID、频道ID、版权冲突方和短剧名')
        sheet.append([value or None for value in values])
        for cell in sheet[sheet.max_row]:
            if cell.value is not None:
                cell.data_type = 's'
            if legacy:
                cell.alignment = Alignment(vertical='center', wrap_text=True)
        if legacy:
            link = sheet.cell(sheet.max_row, 4)
            link.hyperlink = values[3]
            link.style = 'Hyperlink'
    if legacy:
        for cell in sheet[1]:
            cell.font = Font(bold=True, color='FFFFFF')
            cell.fill = PatternFill('solid', fgColor='087F5B')
            cell.alignment = Alignment(vertical='center', wrap_text=True)
        for i,width in enumerate((22, 58, 48, 62, 65, 25), 1):
            sheet.column_dimensions[sheet.cell(1,i).column_letter].width = width
        sheet.row_dimensions[1].height = 34
        sheet.freeze_panes = 'A2'
        sheet.auto_filter.ref = sheet.dimensions
    output = BytesIO()
    book.save(output)
    return output.getvalue()
