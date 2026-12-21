from test_auth_frontend_contract import run_node


def test_schedule_modes_keep_drama_badges_and_copy_original_name_or_upload_title():
    run_node(r"""
const {start}=require(process.argv[1]+'/backend/tests/frontend_dom_harness.js');
const copied=[];
const items=['completed','in_progress','not_started'].map((status,i)=>({
  schedule_id:'s'+i,drama_code:'DRM-'+i,chinese_title:'剧目'+i,
  drama_production_status:status,channel_id:i===1?'channel-b':'channel-a',source_language:'zh',slot_type:'main',
  slot_number:1,slot_local_time:'18:00',schedule_status:'planned'
}));
const page=start(process.argv[1],auth,async(path)=>{
  if(path==='/api/v3/auth/me')return new Response(JSON.stringify(principal));
  if(path==='/api/health')return new Response('{"ok":true,"database":{"ok":true}}');
  if(path==='/api/v3/realtime/config')return new Response('{"enabled":false,"device_role":"worker"}');
  if(path==='/api/v3/demo-data/feishu-first20')return new Response('{"active":false}');
  if(path==='/api/v3/channels/overview')return new Response(JSON.stringify([{channel_id:'channel-a',display_name:'测试频道',default_language:'ar'},{channel_id:'channel-b',display_name:'葡语频道',default_language:'pt-BR'}]));
  if(path.startsWith('/api/v3/schedules/overview'))return new Response(JSON.stringify(items));
  if(path.startsWith('/api/v3/schedules/channel-view'))return new Response(JSON.stringify({items,total:3,page:1,page_size:50}));
  return new Response('[]');
},{navigator:{clipboard:{writeText:async text=>copied.push(text)}}});
for(let i=0;i<4;i++)await page.tick();
for(const mode of ['day','full','all-day']){
  const button={dataset:{action:'schedule-view-mode',mode},closest:()=>null};
  await page.document.emit('click',{target:{closest:selector=>selector==='[data-action]'?button:null}});
  const html=page.nodes.get('viewRoot').innerHTML;
  assert.match(html,/DRM-0<\/span>\s*<span class="tag is-green"[^>]*>完成<\/span>/);
  assert.match(html,/DRM-1<\/span>\s*<span class="tag is-blue"[^>]*>未完成<\/span>/);
  assert.match(html,/DRM-2<\/span>\s*<span class="tag "[^>]*>未开始<\/span>/);
  assert.match(html,/planned/);
  assert.match(html,/原片·中文/);
  assert.doesNotMatch(html,/同步飞书排期/);
  for(const [label,value] of [['剧名','剧目0'],['标题','剧目0_阿拉伯语'],['标题','剧目1_葡萄牙语']]){
    const control=html.match(new RegExp(`data-action="copy-schedule-text" data-label="(${label})" data-value="(${value})"`));
    assert.ok(control, value);
    const copyButton={dataset:{action:'copy-schedule-text',label:control[1],value:control[2]},closest:()=>null};
    await page.document.emit('click',{target:{closest:selector=>selector==='[data-action]'?copyButton:null}});
    assert.equal(copied.at(-1),value);
  }
}
""")
