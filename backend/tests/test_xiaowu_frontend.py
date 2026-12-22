"""Exercise file selection, delayed preview, clipboard and export interactions."""
import subprocess
from pathlib import Path


def test_upload_feedback_preview_and_download(tmp_path):
    source = (Path(__file__).resolve().parents[2] / 'assets/app.js').read_text()
    snippet = source[source.index('  const cidFields ='):source.index('  const renderers =')]
    fixture = r'''
const assert=require('node:assert/strict');
const state={view:'xiaowuSync',xiaowuKind:'cid',xiaowuPreviews:{binding:null,cid:null},xiaowuFiles:{binding:[],cid:[]},xiaowuBusy:{binding:false,cid:false},xiaowuErrors:{binding:'',cid:''}};
const root={innerHTML:''};
const auth={capture:()=>1,isCurrent:()=>true};
let copied='',messages=[];
const copyText=async value=>{copied=value},notify=(...args)=>messages.push(args);
const icon=()=>'',renderIcons=()=>{};
let modal='', modalGeneration=0;
const openModal=(title,html)=>{modal=html},closeModal=()=>{modal=''};
const esc=value=>String(value).replaceAll('<','&lt;');
const table=(headers,rows)=>headers.join('|')+rows.join('');
class FormData {constructor(){this.files=[]}append(key,file){this.files.push(file)}}
let resolveUpload,rejectUpload,requestCount=0,lastPayload;
const api=async(path,options)=>{requestCount++;if(path==='/channels/overview')return [
 {channel_id:'pembe',youtube_channel_id:'UC'+'a'.repeat(22),display_name:'Pembe Yemin',default_language:'tr'},
 {channel_id:'other',youtube_channel_id:'UC'+'b'.repeat(22),display_name:'Other Channel',default_language:'en'}
];if(path.includes('/preview/')){lastPayload=options.body;return new Promise((resolve,reject)=>{resolveUpload=resolve;rejectUpload=reject})}lastPayload=JSON.parse(options.body);return {blob:{}}};
let downloaded='';
const document={body:{appendChild(){}},createElement:()=>({click(){downloaded=this.download},remove(){}})};
class URL extends globalThis.URL {static createObjectURL(){return 'blob:test'} static revokeObjectURL(){}}
const setTimeout=callback=>callback();
(async()=>{
 showXiaowuSync();assert(root.innerHTML.includes('multiple'));assert(root.innerHTML.includes('DM-2609LLJ153'));assert(root.innerHTML.includes('上海诣星智能科技有限公司'));
 for(const [label,value] of [['合同编号','DM-2609LLJ153'],['公司名称','上海诣星智能科技有限公司']]){
  await copyXiaowuValue({dataset:{label,value}});assert.equal(copied,value);assert.equal(messages.at(-1)[0],label+'已复制');
 }
 const one={name:'one.csv',size:1024},two={name:'two.csv',size:2048};
 selectXiaowuFiles([one]);selectXiaowuFiles([two]);assert.deepEqual(state.xiaowuFiles.cid,[one,two]);assert(root.innerHTML.includes('已选择 2 个文件'));
 selectXiaowuFiles([{name:'wrong.xlsx'}]);assert.equal(state.xiaowuFiles.cid.length,2);
 const pending=uploadXiaowu({});assert(state.xiaowuBusy.cid);assert(root.innerHTML.includes('正在读取文件并处理'));assert.deepEqual(lastPayload.files,[one,two]);
 await uploadXiaowu({});assert.equal(requestCount,1);
 selectXiaowuFiles([one]);assert.equal(state.xiaowuFiles.cid.length,2);
 resolveUpload({kind:'cid',headers:['*视频ID/Video ID','*频道ID/Channel ID'],file_count:2,total:2,issue_count:0,rows:[{file:'one.csv',line:2,values:['dQw4w9WgXcQ','UC'+'a'.repeat(22)],issues:[]}]});
 await pending;assert(!state.xiaowuBusy.cid);assert(root.innerHTML.includes('全部通过，可以下载'));
 const button={disabled:false,textContent:''};await downloadXiaowu(button);assert.equal(downloaded,'小五解CID汇总.xlsx');assert.equal(button.disabled,false);
 const oldRow={file:'one.csv',line:2,values:['','授权方','剧目','https://youtu.be/dQw4w9WgXcQ','机构甲',''],issues:[]};
 state.xiaowuPreviews.cid.issue_count=1;
 state.xiaowuPreviews.cid.legacy={issue_count:0,rows:[oldRow]};
 showXiaowuSync();
 assert.match(root.innerHTML,/data-template="legacy"\s+> 下载旧版/);
 assert.match(root.innerHTML,/disabled> 下载剧老板版/);
 await downloadXiaowu({dataset:{template:'legacy'},innerHTML:'下载旧版'});
 assert.equal(downloaded,'小五解CID汇总（旧版）.xlsx');
 assert.deepEqual(lastPayload,{kind:'cid-legacy',rows:[oldRow]});
 state.xiaowuPreviews.cid.legacy.issue_count=1;showXiaowuSync();
 assert.match(root.innerHTML,/data-template="legacy" disabled> 下载旧版/);
 selectXiaowuFiles([one]);assert.equal(state.xiaowuPreviews.cid,null);
 const failing=uploadXiaowu({});rejectUpload(new Error('文件解析失败'));await failing;assert(!state.xiaowuBusy.cid);assert(root.innerHTML.includes('文件解析失败'));assert.equal(state.xiaowuFiles.cid.length,3);
 state.xiaowuPreviews.cid={
   kind:'cid',headers:cidFields.map(field=>field[2]),file_count:1,total:1,issue_count:1,
   rows:[{file:'one.csv',line:2,values:['dQw4w9WgXcQ','UC'+'a'.repeat(22),'视频原题','机构甲',''],issues:['短剧名为空'],legacy_indices:[0]}],
   legacy:{issue_count:1,rows:[{file:'one.csv',line:2,values:['','','','https://youtu.be/dQw4w9WgXcQ','机构甲',''],issues:['片单名为空']}]}
 };
 saveCidRecord({index:'0',series:'人工补齐'});
 assert.equal(state.xiaowuPreviews.cid.issue_count,0);
 assert.equal(state.xiaowuPreviews.cid.legacy.issue_count,0);
 assert.equal(state.xiaowuPreviews.cid.rows[0].values[2],'视频原题');
 assert.equal(state.xiaowuPreviews.cid.legacy.rows[0].values[2],'人工补齐');
 assert.equal(state.xiaowuPreviews.cid.legacy.rows[0].values[3],'https://youtu.be/dQw4w9WgXcQ');
 state.xiaowuPreviews.cid=null;showXiaowuSync();assert.match(root.innerHTML,/人工添加/);
 await openCidRecordEditor();
 assert.match(modal,/name="video_link"/);
 assert.match(modal,/<select[^>]+name="channel_key"/);
 assert.doesNotMatch(modal,/name="(?:video_id|channel_id)"/);
 assert.match(modal,/Pembe Yemin/);assert.match(modal,/Other Channel/);
 const filtered=cidChannelOptions(cidEditorChannels,'pemb','pembe');
 assert.match(filtered,/value="pembe" selected/);assert.doesNotMatch(filtered,/Other Channel/);
 const videoId='dQw4w9WgXcQ', channelId='UC'+'a'.repeat(22);
 const manual={video_link:'https://youtu.be/'+videoId+'?si=sample',channel_key:'pembe',video_title:'标题',claimant:'机构甲',series:'录入剧名'};
 for(const url of [manual.video_link,'https://www.youtube.com/watch?v='+videoId,'youtube.com/shorts/'+videoId,'https://www.youtube.com/live/'+videoId,'https://www.youtube-nocookie.com/embed/'+videoId])assert.equal(cidVideoId(url),videoId);
 assert.throws(()=>saveCidRecord({...manual,video_link:'https://fake-youtube.com/watch?v='+videoId}),/视频链接/);
 assert.throws(()=>saveCidRecord({...manual,channel_key:'missing'}),/选择频道/);
 saveCidRecord(manual);saveCidRecord({...manual,claimant:'机构乙'});
 const draft=state.xiaowuPreviews.cid;
 assert.equal(draft.total,1);assert.equal(draft.legacy.rows.length,2);
 assert.match(root.innerHTML,/人工添加/);
 for (const [label,value] of [['视频 ID',videoId],['频道 ID',channelId],['视频标题','标题'],['版权方','机构甲,机构乙'],['短剧名','录入剧名']]) {
   assert.ok(root.innerHTML.includes('data-value="'+value+'" data-label="'+label+'"'));
   await copyXiaowuValue({dataset:{label,value}});assert.equal(copied,value);
 }
 await openCidRecordEditor(0);assert.equal((modal.match(/class="input"/g)||[]).length,1);
 assert.match(modal,/name="series"/);
 saveCidRecord({index:'0',series:'修正剧名'});
 await downloadXiaowu(button);
 assert.deepEqual(lastPayload.rows[0].values,[videoId,channelId,'标题','机构甲,机构乙','修正剧名']);
 await downloadXiaowu({dataset:{template:'legacy'}});
 assert.deepEqual(lastPayload.rows.map(row=>row.values.slice(2,5)),[
   ['修正剧名',manual.video_link,'机构甲'],
   ['修正剧名',manual.video_link,'机构乙']
 ]);
 state.xiaowuKind='binding';showXiaowuSync();assert(root.innerHTML.includes('accept=".xlsx"'));assert(!root.innerHTML.includes(' multiple'));
 selectXiaowuFiles([{name:'a.xlsx',size:1},{name:'b.xlsx',size:1}]);assert.equal(state.xiaowuFiles.binding.length,0);
 selectXiaowuFiles([{name:'a.xlsx',size:1}]);assert.equal(state.xiaowuFiles.binding.length,1);
 state.xiaowuPreviews.binding={headers:['作品名称'],file_count:1,total:1,issue_count:1,rows:[{file:'a.xlsx',line:2,values:[''],issues:['未找到唯一对应剧名']}]};
 showXiaowuSync();assert(root.innerHTML.includes('暂不能导出'));assert(root.innerHTML.includes('未找到唯一对应剧名'));
 const before=requestCount;await downloadXiaowu(button);assert.equal(requestCount,before);
})().catch(error=>{console.error(error);process.exitCode=1});
'''
    script = tmp_path / 'xiaowu-ui.cjs'
    script.write_text(fixture.replace('(async()=>{', snippet + '\n(async()=>{', 1))
    subprocess.run(['node', str(script)], check=True, capture_output=True, text=True)
    assert 'if (form.id === "xiaowuUploadForm")' in source
    assert 'action === "xiaowu-export"' in source
