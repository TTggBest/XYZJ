from test_auth_frontend_contract import run_node


def test_library_tabs_filter_local_data_and_creation_without_global_switching():
    run_node(r'''
const {start}=require(process.argv[1]+'/backend/tests/frontend_dom_harness.js');
const requests=[];
const page=start(process.argv[1],auth,async(path,options={})=>{
 requests.push([path,options]);
 if(path==='/api/v3/auth/me')return new Response(JSON.stringify(principal));
 if(path==='/api/health')return new Response('{"ok":true,"database":{"ok":true}}');
 if(path==='/api/v3/realtime/config')return new Response('{"enabled":false,"device_role":"worker"}');
 if(path==='/api/v3/demo-data/feishu-first20')return new Response('{"active":false}');
 if(path.startsWith('/api/v3/dramas/library')){
  const kind=new URLSearchParams(path.split('?')[1]).get('drama_kind');
  return new Response(JSON.stringify({items:[{id:kind,drama_kind:kind,chinese_title:kind==='live_action'?'新真人剧目':'原AI剧目',drama_code:'D',drama_number:1}],total:1,pages:1,page:1,summary:{total:1,active:1,expiring:0,archived:0}}));
 }
 if(path.startsWith('/api/v3/drama-production'))return new Response('{"items":[],"total":0,"pages":0,"page":1}');
 return new Response('[]');
});
for(let i=0;i<4;i++)await page.tick();
async function nav(view){await page.document.emit('click',{target:{closest:s=>s==='[data-view]'?{dataset:{view}}:null}});}
async function click(action,kind){await page.document.emit('click',{target:{closest:s=>s==='[data-action]'?{dataset:{action,kind},closest:()=>null}:null}});}
await nav('dramas');
assert.match(requests.filter(([p])=>p.startsWith('/api/v3/dramas/library')).at(-1)[0],/drama_kind=live_action/);
assert.match(page.nodes.get('viewRoot').innerHTML,/新真人剧目/);
assert.doesNotMatch(page.nodes.get('viewRoot').innerHTML,/原AI剧目/);
assert.match(page.nodes.get('viewRoot').innerHTML,/role="tablist"/);
await click('drama-kind-tab','ai_live_action');
assert.match(requests.filter(([p])=>p.startsWith('/api/v3/dramas/library')).at(-1)[0],/drama_kind=ai_live_action/);
assert.match(page.nodes.get('viewRoot').innerHTML,/原AI剧目/);
await click('drama-kind-tab','live_action');
await click('add-drama');
assert.match(page.nodes.get('modalBody').innerHTML,/name="drama_kind"/);
assert.match(page.nodes.get('modalBody').innerHTML,/value="live_action" selected/);
await click('completed-drama-packages');
assert.match(requests.filter(([p])=>p.startsWith('/api/v3/drama-production')).at(-1)[0],/drama_kind=live_action/);
await nav('workorders');await nav('packages');
const businessRequests=requests.filter(([p])=>p.includes('/work-orders')||p.includes('/packages/'));
assert.ok(businessRequests.length>0);
assert.ok(businessRequests.every(([p])=>!p.includes('drama_kind')));
''')


def test_scheduling_forms_use_company_default_and_send_temporary_selection():
    run_node(r'''
const {start}=require(process.argv[1]+'/backend/tests/frontend_dom_harness.js');
const requests=[];let config={host_id:'d1',account_profile:'current',default_model:'test-model',channel_inputs:{c1:{}},default_schedule_drama_kind:'live_action'};
const plan={id:'p1',status:'queued',channel_id:'c1',input_snapshot:{channel:{id:'c1'},start_date:'2026-11-03',end_date:'2026-11-03',daily_count:1,drama_kind:'ai_live_action',guidance:{mode:'initial'},candidates:[]}};
class FormFixture {constructor(form){this.form=form;}entries(){return Object.entries(this.form.values);}}
const page=start(process.argv[1],auth,async(path,options={})=>{
 requests.push([path,options]);
 if(path==='/api/v3/auth/me')return new Response(JSON.stringify(principal));
 if(path==='/api/health')return new Response('{"ok":true,"database":{"ok":true}}');
 if(path==='/api/v3/realtime/config')return new Response('{"enabled":false,"device_role":"worker"}');
 if(path==='/api/v3/demo-data/feishu-first20')return new Response('{"active":false}');
 if(path==='/api/v3/channels/overview')return new Response('[{"channel_id":"c1","display_name":"测试频道","daily_publish_count":1}]');
 if(path==='/api/v3/schedule-planning/defaults')return new Response(JSON.stringify({drama_kind:config.default_schedule_drama_kind}));
 if(path==='/api/v3/v14/settings'){if(options.method==='PUT')config=JSON.parse(options.body);return new Response(JSON.stringify(config));}
 if(path==='/api/v3/cadence-templates')return new Response('[{"daily_publish_count":1,"slots":[{"id":"s1","slot_type":"main","slot_number":1,"local_video_time":"18:00:00"}]}]');
 if(path==='/api/v3/channels/c1/schedule-plans')return new Response(JSON.stringify(options.method==='POST'?plan:[]));
 if(path==='/api/v3/schedule-plans/p1')return new Response(JSON.stringify(plan));
 if(path==='/api/v3/v14/executor-session')return new Response('{"host_id":"d1","tenant_id":"t1"}');
 if(path==='http://127.0.0.1:19733/prepare')return new Response('{"ready":true,"executor_protocol":17,"host_id":"d1","tenant_id":"t1"}');
 if(path==='http://127.0.0.1:19733/start')return new Response('{"running":true}');
 if(path==='/api/v3/schedules/eligible-dramas')return new Response('[{"id":"ai","chinese_title":"旧AI剧","drama_kind":"ai_live_action"},{"id":"real","chinese_title":"新真人剧","drama_kind":"live_action"}]');
 return new Response('[]');
},{FormData:FormFixture});
for(let i=0;i<4;i++)await page.tick();
async function click(action){const button={dataset:{action},closest:s=>s==='[data-action]'?button:null};await page.document.emit('click',{target:button});}
await page.document.emit('click',{target:{closest:s=>s==='[data-view]'?{dataset:{view:'schedules'}}:null}});
await click('schedule-planning');
assert.match(page.nodes.get('modalBody').innerHTML,/name="drama_kind"[\s\S]*?value="live_action" selected/);
const form={id:'schedulePlanForm',dataset:{channelId:'c1'},values:{start_date:'2026-11-03',end_date:'2026-11-03',daily_count:'1',drama_kind:'ai_live_action',slot_topic_s1:'primary'},matches:()=>false,querySelector:()=>({disabled:false})};
await page.document.emit('submit',{target:form});
const creation=requests.find(([p,o])=>p.endsWith('/schedule-plans')&&o.method==='POST');
assert.equal(JSON.parse(creation[1].body).drama_kind,'ai_live_action');
assert.equal(config.default_schedule_drama_kind,'live_action');
await click('add-schedule');
assert.match(page.nodes.get('modalBody').innerHTML,/name="drama_kind"[\s\S]*?value="live_action" selected/);
assert.match(page.nodes.get('modalBody').innerHTML,/新真人剧/);assert.doesNotMatch(page.nodes.get('modalBody').innerHTML,/旧AI剧/);
const select=page.document.createElement();select.id='scheduleDramaKind';select.value='ai_live_action';select.matches=()=>false;
const choices=page.document.createElement();page.nodes.set('scheduleDramaId',choices);
await page.document.emit('change',{target:select});
assert.match(choices.innerHTML,/旧AI剧/);assert.doesNotMatch(choices.innerHTML,/新真人剧/);
await click('v14-settings');
assert.match(page.nodes.get('modalBody').innerHTML,/默认排期剧种/);
assert.match(page.nodes.get('modalBody').innerHTML,/<select[^>]+name="default_model"[\s\S]*?<option value="gpt-6\.2-sol"/);
assert.match(page.nodes.get('modalBody').innerHTML,/<option value="test-model" selected>/);
const settingsForm={id:'v14SettingsForm',values:{host_id:'d1',account_profile:'current',default_model:'test-model',default_schedule_drama_kind:'ai_live_action'},elements:{channels_file:{files:[]}},matches:()=>false};
await page.document.emit('submit',{target:settingsForm});
assert.equal(config.default_schedule_drama_kind,'ai_live_action');assert.equal(config.host_id,'d1');
assert.deepEqual(config.available_models,['gpt-6.1-sol','gpt-6.2-sol','test-model']);
settingsForm.values.default_model='gpt-6.2-sol';
await page.document.emit('submit',{target:settingsForm});
assert.equal(config.default_model,'gpt-6.2-sol');
assert.deepEqual(config.available_models,['gpt-6.1-sol','gpt-6.2-sol','test-model']);
settingsForm.values.default_model='__custom__';
settingsForm.values.custom_model=' custom-model ';
await page.document.emit('submit',{target:settingsForm});
assert.equal(config.default_model,'custom-model');
assert.ok(config.available_models.includes('custom-model'));
''')
