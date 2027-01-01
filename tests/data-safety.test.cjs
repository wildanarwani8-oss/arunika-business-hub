const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const businessLogicSource = fs.readFileSync("js/business-logic.js", "utf8");
const storageAdapterSource = fs.readFileSync("js/storage-adapter.js", "utf8");
const integrationContractSource = fs.readFileSync("js/integration-contract.js", "utf8");
const start = html.indexOf('const KEY="arunika-business-hub-v031"');
const end = html.indexOf("function rupiah", start);
assert.ok(start >= 0 && end > start, "Data safety core must exist");
const core = html.slice(start, end);
const DOMAINS = [
  {id:"creative_content",name:"Creative Content Services"},
  {id:"digital_learning",name:"Digital Learning"},
  {id:"business_intelligence",name:"Business Intelligence"},
  {id:"creator_commerce",name:"Creator Commerce"}
];
const KEY = "arunika-business-hub-v031";
const RECOVERY_KEY = KEY + "-recovery";
const CORRUPT_RAW_KEY = KEY + "-corrupt-raw";
const valid = {schemaVersion:1,opps:[{id:"one",title:"Peluang uji",domain:"Digital Learning",revenue:100,cost:20,priority:"high",dueDate:"",status:"Menunggu keputusan",note:"",revision:""}],history:[{at:"2026-12-28T00:00:00.000Z",text:"Riwayat"}]};
function app(initial, options={}) {
  const data = new Map();
  if (initial !== undefined) data.set(KEY, typeof initial === "string" ? initial : JSON.stringify(initial));
  const storage = {
    getItem(k) { if(options.failGet) throw Error("get blocked"); if(k===KEY&&options.mismatchReadBack&&options.primaryWritten&&!options.mismatchConsumed){options.mismatchConsumed=true;return "read-back-mismatch"} return data.has(k) ? data.get(k) : null; },
    setItem(k,v) { if(options.failSet===k || options.failSet==="*" || (k===KEY&&options.failRollback&&options.primaryWritten)) throw Error("quota"); data.set(k,String(v)); if(k===KEY)options.primaryWritten=true; },
    removeItem(k) { data.delete(k); }
  };
  const statusElement={textContent:"",classList:{toggle(){}}};
  const context = {DOMAINS,localStorage:storage,JSON,Date,Number,String,Array,Object,Set,Error,Math,RegExp,console,log(){},render(){},document:{querySelector(selector){return selector==="#dataStatus"?statusElement:{textContent:"",classList:{toggle(){}}};},querySelectorAll(){return [];} }};
  vm.createContext(context);
  vm.runInContext(integrationContractSource + '\n' + storageAdapterSource + '\n' + businessLogicSource + '\nconst storageAdapter=ArunikaStorageAdapter.createBrowserStorageAdapter(localStorage);\n' + core + '\n;globalThis.api={loadResult,get state(){return state},set state(v){state=v},get safeMode(){return safeMode},get lastGoodState(){return lastGoodState},cleanState,createRecoveryBackup,save,getDomainMetrics,getCrossDomainMetrics,getIntelligenceRecommendations,updateFollowUp,getRealizationMetrics,updateActualRealization,getKeys(){return {KEY,RECOVERY_KEY,CORRUPT_RAW_KEY}},getRaw(k){return storageAdapter.read(k)},storageAdapter,businessLogic:ArunikaBusinessLogic,integrationContract:ArunikaIntegrationContract};', context);
  return {api:context.api,data,statusElement};
}

test("T01 VALID: data skema saat ini yang sah dibaca",()=>{const a=app(valid);assert.equal(a.api.loadResult.mode,"VALID");assert.equal(a.api.state.opps.length,1)});
test("T02 EMPTY: storage kosong memakai seed",()=>{const a=app();assert.equal(a.api.loadResult.mode,"EMPTY");assert.equal(a.api.state.opps.length,0)});
test("T03 CORRUPT: JSON rusak masuk Safe Mode",()=>{const a=app("{bad");assert.equal(a.api.loadResult.mode,"CORRUPT");assert.equal(a.api.safeMode,true)});
test("T04 struktur tidak valid ditolak",()=>{const a=app({opps:{},history:[]});assert.equal(a.api.loadResult.mode,"CORRUPT")});
test("T05 backup aktif dibuat dan diverifikasi",()=>{const a=app(valid);assert.equal(a.api.createRecoveryBackup(),true);assert.equal(JSON.stringify(JSON.parse(a.api.getRaw(RECOVERY_KEY))),JSON.stringify(a.api.cleanState(valid)))});
test("T06 data hasil validasi dapat disimpan sebagai pemulihan",()=>{const a=app(valid);a.api.state={opps:[],history:[]};assert.equal(a.api.save(),true);assert.deepEqual(JSON.parse(a.api.getRaw(KEY)),{schemaVersion:1,opps:[],history:[]})});
test("T07 data import tidak valid ditolak validator",()=>{const a=app(valid);assert.throws(()=>a.api.cleanState({opps:[{...valid.opps[0],revenue:-1}],history:[]}))});
test("T08 reset tetap menyisakan backup sebelum data diganti",()=>{const a=app(valid);a.api.createRecoveryBackup();a.api.state={opps:[],history:[]};assert.equal(a.api.save(),true);assert.equal(JSON.parse(a.api.getRaw(RECOVERY_KEY)).opps.length,1)});
test("T09 kegagalan tulis tidak menyatakan sukses dan memulihkan state",()=>{const a=app(valid,{failSet:KEY});a.api.state={opps:[],history:[]};assert.equal(a.api.save(),false);assert.equal(a.api.state.opps.length,1)});
test("T10 migrasi v0.6 mengisi priority medium dan dueDate kosong",()=>{const a=app();const migrated=a.api.cleanState({opps:[{id:"legacy",title:"Lama",domain:"Digital Learning",revenue:100,cost:10,status:"Menunggu keputusan"}],history:[]});assert.equal(migrated.opps[0].priority,"medium");assert.equal(migrated.opps[0].dueDate,"")});
test("T11 storage tidak dapat dibaca dibedakan dari data kosong",()=>{const a=app(undefined,{failGet:true});assert.equal(a.api.loadResult.mode,"UNAVAILABLE");assert.equal(a.api.safeMode,true)});
test("T12 backup gagal menghentikan aksi berisiko",()=>{const a=app(valid,{failSet:RECOVERY_KEY});assert.throws(()=>a.api.createRecoveryBackup(),/Backup pemulihan gagal/)});
test("T13 write gagal mempertahankan data valid sebelumnya",()=>{const a=app(valid,{failSet:KEY});a.api.state={opps:[],history:[]};assert.equal(a.api.save(),false);assert.equal(a.api.state.opps[0].id,"one")});
test("T14 status tidak dikenal ditolak",()=>{const a=app();assert.throws(()=>a.api.cleanState({opps:[{...valid.opps[0],status:"Status Aneh"}],history:[]}),/Status peluang/)});
test("T15 recovery backup tersedia dan dapat dipulihkan",()=>{const a=app(valid);a.api.createRecoveryBackup();const backup=a.api.getRaw(RECOVERY_KEY);a.data.set(KEY,"broken");a.data.set(KEY,backup);const restored=app(a.data.get(KEY));assert.equal(restored.api.loadResult.mode,"VALID");assert.equal(restored.api.state.opps[0].id,"one")});
test("T16 data corrupt dikarantina tanpa menimpa raw atau last good backup",()=>{const a=app("{broken");a.data.set(RECOVERY_KEY,JSON.stringify(valid));assert.equal(a.api.createRecoveryBackup(),true);assert.equal(a.api.getRaw(KEY),"{broken");assert.equal(a.api.getRaw(CORRUPT_RAW_KEY),"{broken");assert.deepEqual(JSON.parse(a.api.getRaw(RECOVERY_KEY)),valid)});

test("T17 legacy history {at,text} remains readable without schema loss",()=>{
  const a=app(valid);
  const migrated=a.api.cleanState({opps:[],history:[{at:"2026-12-28T00:00:00.000Z",text:"Riwayat lama"}]});
  assert.equal(JSON.stringify(migrated.history),JSON.stringify([{at:"2026-12-28T00:00:00.000Z",text:"Riwayat lama"}]));
});
test("T18 structured decision history preserves opportunity snapshot and note",()=>{
  const a=app(valid);
  const item={at:"2026-12-29T00:00:00.000Z",text:"Diminta revisi: Paket konten",opportunityId:"opp-1",opportunityTitle:"Paket konten",action:"revise",note:"Perjelas target peserta"};
  const migrated=a.api.cleanState({opps:[],history:[item]});
  assert.equal(JSON.stringify(migrated.history),JSON.stringify([item]));
});
test("T19 unsupported structured history action is rejected",()=>{
  const a=app(valid);
  assert.throws(()=>a.api.cleanState({opps:[],history:[{at:"2026-12-29T00:00:00.000Z",text:"Aksi",action:"unknown_action"}]}),/Aksi riwayat/);
});
test("T20 v0.8 dashboard and Founder Decision Center surfaces exist",()=>{
  assert.match(html,/id="statusMetrics"/);
  assert.match(html,/id="followUps"/);
  assert.match(html,/id="keputusan"/);
  assert.match(html,/id="founderPending"/);
  assert.match(html,/id="founderRevisions"/);
  assert.match(html,/data-filter-status/);
  assert.match(html,/data-founder-action/);
});

test("T21 Safe Mode disables Founder Decision actions",()=>{
  assert.ok(html.includes('#keputusan button[data-founder-action]'));
});


test("T22 Safe Mode remains active after each re-render",()=>{
  const safeStart=html.indexOf("function applySafeModeUI(){");
  const safeEnd=html.indexOf("function rupiah(",safeStart);
  assert.ok(safeStart>=0&&safeEnd>safeStart,"actual Safe Mode UI function must exist");
  const safeSource=html.slice(safeStart,safeEnd);
  const formControls=[{disabled:false},{disabled:false}];
  let actionControls=[];
  const banner={textContent:"",classList:{toggle(){}}};
  const rawButton={classList:{toggle(){}}};
  const exportButton={disabled:false};
  const context={
    safeMode:true,safeReason:"Storage unavailable",rawStoredData:null,
    document:{
      querySelector(selector){return selector==="#safeModeNotice"?banner:selector==="#exportRaw"?rawButton:selector==="#export"?exportButton:null},
      querySelectorAll(selector){return selector.startsWith("#oppForm")||selector.startsWith("#editForm")||selector==="#reset"?formControls:actionControls}
    },
    render(){actionControls=[{dataset:{action:"approve"},disabled:false},{dataset:{founderAction:"approve"},disabled:false}]},
    originalDomainCards(){},
    applySafeModeUI:null
  };
  vm.createContext(context);
  vm.runInContext(safeSource+";globalThis.applySafeModeUI=applySafeModeUI;",context);
  const wrapper=html.match(/const oldRenderDomains=render;render=function\(\)\{oldRenderDomains\(\);originalDomainCards\(\);applySafeModeUI\(\)\};/);
  assert.ok(wrapper,"render wrapper must reapply Safe Mode after recreating controls");
  vm.runInContext("const oldRenderDomains=render;render=function(){oldRenderDomains();originalDomainCards();applySafeModeUI()};render()",context);
  assert.equal(actionControls.length,2);
  assert.ok(actionControls.every(control=>control.disabled),"newly rendered opportunity and Founder actions must be disabled");
  assert.ok(formControls.every(control=>control.disabled),"normal form controls must remain disabled");
  assert.equal(exportButton.disabled,true);
});

test("T23 status navigation clears old search and domain filters",()=>{
  const match=html.match(/function openStatusFilter\(status\)\{[^}]*\}/);
  assert.ok(match,"status navigation helper must exist");
  const fields={"#searchOpp":{value:"kata lama"},"#filterDomain":{value:"Digital Learning"},"#filterStatus":{value:""}};
  let tabOpened=0,rendered=0;
  const context={
    document:{querySelector(selector){if(selector==='[data-tab="peluang"]')return {click(){tabOpened++}};return fields[selector]}},
    render(){rendered++}
  };
  vm.createContext(context);
  vm.runInContext(match[0]+";openStatusFilter('Perlu revisi')",context);
  assert.equal(fields["#searchOpp"].value,"");
  assert.equal(fields["#filterDomain"].value,"");
  assert.equal(fields["#filterStatus"].value,"Perlu revisi");
  assert.equal(tabOpened,1);
  assert.equal(rendered,1);
});


test("T24 approved and deferred opportunity cards do not show pending decision actions",()=>{
  const start=html.indexOf("function opportunityDecisionActions(o){");
  const end=html.indexOf("\nfunction render(){",start);
  assert.ok(start>=0&&end>start,"opportunity decision action renderer must exist");
  const source=html.slice(start,end);
  const context={esc(value){return String(value)}};
  vm.createContext(context);
  vm.runInContext(source+";globalThis.renderActions=opportunityDecisionActions",context);
  const approved=context.renderActions({id:"one",status:"Disetujui"});
  const deferred=context.renderActions({id:"two",status:"Ditunda"});
  const pending=context.renderActions({id:"three",status:"Menunggu keputusan"});
  const revision=context.renderActions({id:"four",status:"Perlu revisi"});
  assert.equal(approved,"");
  assert.equal(deferred,"");
  assert.match(pending,/Setujui/);
  assert.match(revision,/Revisi/);
});

 
test("T25 domain metrics separate status counts and approved surplus",()=>{
  const a=app(valid);
  const items=[
    {domain:"Digital Learning",status:"Menunggu keputusan",revenue:100,cost:20},
    {domain:"Digital Learning",status:"Disetujui",revenue:200,cost:50},
    {domain:"Digital Learning",status:"Perlu revisi",revenue:300,cost:100},
    {domain:"Digital Learning",status:"Ditunda",revenue:400,cost:150},
    {domain:"Creator Commerce",status:"Disetujui",revenue:999,cost:1}
  ];
  const m=a.api.getDomainMetrics("Digital Learning",items);
  assert.deepEqual(JSON.parse(JSON.stringify(m)),{total:4,pending:1,approved:1,revision:1,deferred:1,revenue:1000,cost:320,surplus:680,approvedSurplus:150});
});

test("T26 domain dashboard navigation clears search and status filters",()=>{
  const start=html.indexOf("function openDomainFilter(domain){");
  const end=html.indexOf("}",start)+1;
  assert.ok(start>=0&&end>start,"domain navigation helper must exist");
  const source=html.slice(start,end);
  const fields={"#searchOpp":{value:"kata lama"},"#filterDomain":{value:""},"#filterStatus":{value:"Ditunda"}};
  let tabOpened=0,rendered=0;
  const context={document:{querySelector(selector){if(selector==='[data-tab="peluang"]')return {click(){tabOpened++}};return fields[selector]}},render(){rendered++}};
  vm.createContext(context);
  vm.runInContext(source+";openDomainFilter('Digital Learning')",context);
  assert.equal(fields["#searchOpp"].value,"");
  assert.equal(fields["#filterDomain"].value,"Digital Learning");
  assert.equal(fields["#filterStatus"].value,"");
  assert.equal(tabOpened,1);
  assert.equal(rendered,1);
});


test("T27 legacy opportunities receive compatible follow-up defaults",()=>{
  const pending=app(valid);
  assert.equal(pending.api.state.opps[0].followUpStatus,"Menunggu keputusan");
  const approvedData=JSON.parse(JSON.stringify(valid));
  approvedData.opps[0].status="Disetujui";
  const approved=app(approvedData);
  assert.equal(approved.api.state.opps[0].followUpStatus,"Siap dimulai");
  const revisionData=JSON.parse(JSON.stringify(valid));
  revisionData.opps[0].status="Perlu revisi";
  const revision=app(revisionData);
  assert.equal(revision.api.state.opps[0].followUpStatus,"Menunggu revisi");
  const deferredData=JSON.parse(JSON.stringify(valid));
  deferredData.opps[0].status="Ditunda";
  const deferred=app(deferredData);
  assert.equal(deferred.api.state.opps[0].followUpStatus,"Dipantau");
});

test("T28 approved opportunity follows start-to-complete workflow with linked history",()=>{
  const a=app(valid);
  const o=a.api.state.opps[0];
  o.status="Disetujui";
  o.followUpStatus="Siap dimulai";
  assert.equal(a.api.updateFollowUp("one","start"),true);
  assert.equal(o.followUpStatus,"Berjalan");
  assert.equal(a.api.state.history[0].opportunityId,"one");
  assert.equal(a.api.state.history[0].opportunityTitle,"Peluang uji");
  assert.equal(a.api.state.history[0].action,"followup_start");
  assert.equal(a.api.updateFollowUp("one","complete"),true);
  assert.equal(o.followUpStatus,"Selesai");
  assert.equal(a.api.state.history[0].action,"followup_complete");
  assert.equal(a.api.updateFollowUp("one","complete"),false);
});

test("T29 revision resubmission and deferred reactivation return to founder queue",()=>{
  const a=app(valid);
  const o=a.api.state.opps[0];
  o.status="Perlu revisi";
  o.revision="Perjelas ruang lingkup";
  o.followUpStatus="Menunggu revisi";
  assert.equal(a.api.updateFollowUp("one","revision_resubmitted"),true);
  assert.equal(o.status,"Menunggu keputusan");
  assert.equal(o.followUpStatus,"Menunggu keputusan");
  assert.equal(o.revision,"");
  assert.equal(a.api.state.history[0].action,"revision_resubmitted");
  o.status="Ditunda";
  o.followUpStatus="Dipantau";
  assert.equal(a.api.updateFollowUp("one","reactivate"),true);
  assert.equal(o.status,"Menunggu keputusan");
  assert.equal(o.followUpStatus,"Menunggu keputusan");
  assert.equal(a.api.state.history[0].action,"reactivate");
});

test("T30 invalid follow-up states and actions are rejected safely",()=>{
  const a=app(valid);
  assert.equal(a.api.updateFollowUp("missing","start"),false);
  assert.equal(a.api.updateFollowUp("one","complete"),false);
  const invalid=JSON.parse(JSON.stringify(valid));
  invalid.opps[0].followUpStatus="Status Asing";
  assert.throws(()=>a.api.cleanState(invalid),/Status tindak lanjut tidak dikenal/);
});

test("T31 cross-domain metrics compare active, approved, deferred and financial estimates",()=>{
  const a=app(valid);
  const items=[
    {domain:"Digital Learning",status:"Menunggu keputusan",revenue:100,cost:20},
    {domain:"Digital Learning",status:"Perlu revisi",revenue:300,cost:100},
    {domain:"Digital Learning",status:"Disetujui",revenue:200,cost:50},
    {domain:"Digital Learning",status:"Ditunda",revenue:400,cost:150},
    {domain:"Creator Commerce",status:"Disetujui",revenue:999,cost:1}
  ];
  const rows=a.api.getCrossDomainMetrics(items);
  const learning=rows.find(row=>row.domain==="Digital Learning");
  const creator=rows.find(row=>row.domain==="Creator Commerce");
  assert.deepEqual(JSON.parse(JSON.stringify(learning)),{domain:"Digital Learning",total:4,active:2,approved:1,deferred:1,revenue:1000,cost:320,surplus:680,approvedSurplus:150});
  assert.equal(creator.active,0);
  assert.equal(creator.approved,1);
  assert.equal(creator.approvedSurplus,998);
  assert.equal(rows.length,4);
});


test("T33 activity history supports search and category filters",()=>{assert.match(html,/id="historySearch"/);assert.match(html,/id="historyType"/);assert.match(html,/function renderHistory\(\)/);assert.match(html,/renderHistory\(\);renderStatusDashboard\(\)/);assert.match(html,/historyCategory\(h\)/);assert.match(html,/addEventListener\("input",renderHistory\)/);assert.match(html,/addEventListener\("change",renderHistory\)/)});
test("T34 structured create, edit, and delete actions are accepted",()=>{assert.match(html,/"reactivate","create","edit","delete"/);assert.match(html,/Peluang dibuat/);assert.match(html,/Peluang diedit/);assert.match(html,/Peluang dihapus/)});
test("T35 opportunity activity records retain linked identity",()=>{assert.match(html,/function log\(text,o,action\)/);assert.match(html,/entry\.opportunityId=o\.id/);assert.match(html,/log\("Peluang dibuat: "\+o\.title,o,"create"\)/);assert.match(html,/log\("Peluang diedit: "\+t,o,"edit"\)/);assert.match(html,/log\("Peluang dihapus: "\+o\.title,o,"delete"\)/)});
test("T32 cross-domain comparison table is wired into dashboard rendering",()=>{
  assert.match(html,/<tbody id="domainComparison"><\/tbody>/);
  assert.match(html,/function renderCrossDomainDashboard\(\)/);
  assert.match(html,/renderStatusDashboard\(\);renderFounderCenter\(\);renderCrossDomainDashboard\(\);/);
  assert.match(html,/Aktif = menunggu keputusan \+ perlu revisi/);
});


test("T36 save without backup option does not create a second recovery backup",()=>{
  const a=app(valid);
  a.api.state={opps:[],history:[]};
  assert.equal(a.api.save({backup:false}),true);
  assert.equal(a.api.getRaw(RECOVERY_KEY),null);
  assert.deepEqual(JSON.parse(a.api.getRaw(KEY)),{schemaVersion:1,opps:[],history:[]});
});

test("T37 failed read-back rolls the primary key back to the prior valid bytes",()=>{
  const a=app(valid,{mismatchReadBack:true});
  const original=JSON.stringify(valid);
  a.api.state={opps:[],history:[]};
  assert.equal(a.api.save({backup:false}),false);
  assert.equal(a.data.get(KEY),original);
  assert.equal(a.api.state.opps[0].id,"one");
});

test("T38 backup failure leaves the prior primary data untouched",()=>{
  const a=app(valid,{failSet:RECOVERY_KEY});
  const original=JSON.stringify(valid);
  a.api.state={opps:[],history:[]};
  assert.equal(a.api.save(),false);
  assert.equal(a.data.get(KEY),original);
  assert.equal(a.api.state.opps[0].id,"one");
});

test("T39 import flow creates one backup and skips the duplicate save backup",()=>{
  const handler=html.slice(html.indexOf('document.querySelector("#importFile").onchange='),html.indexOf('document.querySelector("#reset").onclick='));
  assert.match(handler,/createRecoveryBackup\(\);state=candidate;if\(!save\(\{backup:false\}\)\)/);
  assert.equal((handler.match(/createRecoveryBackup\(\)/g)||[]).length,1);
  assert.match(handler,/File melebihi 2 MB/);
  assert.match(handler,/cleanState\(JSON\.parse/);
});

test("T40 reset creates exactly one recovery backup before saving",()=>{
  const handler=html.slice(html.indexOf('document.querySelector("#reset").onclick='),html.indexOf('/* v0.5.0'));
  assert.match(handler,/createRecoveryBackup\(\);const previous=lastGoodState\?cloneState\(lastGoodState\):null;state=cloneState\(seed\);if\(!save\(\{backup:false\}\)\)/);
  assert.equal((handler.match(/createRecoveryBackup\(\)/g)||[]).length,1);
});

test("T41 failed rollback is surfaced without claiming storage was restored",()=>{
  const a=app(valid,{mismatchReadBack:true,failRollback:true});
  const original=JSON.stringify(valid);
  a.api.state={opps:[],history:[]};
  assert.equal(a.api.save({backup:false}),false);
  assert.equal(a.api.state.opps[0].id,"one");
  assert.notEqual(a.data.get(KEY),original,"failed rollback must not be reported as restored bytes");
  assert.match(html,/Rollback penyimpanan juga gagal:/);
  assert.match(html,/Jangan tutup halaman sebelum mengekspor data yang masih tersedia/);
  assert.match(a.statusElement.textContent,/pemulihan otomatis juga gagal/i);
  assert.match(a.statusElement.textContent,/belum dapat dipastikan/i);
  assert.doesNotMatch(a.statusElement.textContent,/data terakhir yang valid dipertahankan/i);
});

test("T42 import handler validates and backs up before replacing state, then saves without a second backup",()=>{
  const start=html.indexOf('document.querySelector("#importFile").onchange=');
  const end=html.indexOf('document.querySelector("#reset").onclick=',start);
  const handler=html.slice(start,end);
  assert.ok(start>=0&&end>start,"import handler must exist");
  assert.ok(handler.indexOf("cleanState(JSON.parse")<handler.indexOf("createRecoveryBackup()"),"file validation must precede backup");
  assert.ok(handler.indexOf("createRecoveryBackup()")<handler.indexOf("state=candidate"),"backup must precede state replacement");
  assert.match(handler,/save\(\{backup:false\}\)/);
  assert.equal((handler.match(/createRecoveryBackup\(\)/g)||[]).length,1);
  assert.match(handler,/if\(!save\(\{backup:false\}\)\)\{if\(previous\)state=previous/);
});

test("T43 intelligence returns an honest empty result for no opportunities",()=>{const a=app({opps:[],history:[]});assert.deepEqual(JSON.parse(JSON.stringify(a.api.getIntelligenceRecommendations([], "2026-12-29"))),[])});
test("T44 intelligence ranks overdue high-priority actionable opportunities first",()=>{const a=app({opps:[],history:[]});const items=[{id:"later",title:"Peluang nanti",domain:"Digital Learning",revenue:100,cost:20,priority:"low",dueDate:"2027-01-10",status:"Menunggu keputusan",followUpStatus:"Menunggu keputusan"},{id:"urgent",title:"Peluang mendesak",domain:"Creator Commerce",revenue:500,cost:100,priority:"high",dueDate:"2026-12-20",status:"Perlu revisi",followUpStatus:"Menunggu revisi"}];const result=a.api.getIntelligenceRecommendations(items,"2026-12-29");assert.equal(result[0].id,"urgent");assert.ok(result[0].reasons.includes("Target sudah terlambat"));assert.ok(result[0].reasons.includes("Menunggu tindak lanjut revisi"))});
test("T45 intelligence output is capped at three and does not mutate opportunity data",()=>{const a=app({opps:[],history:[]});const items=[1,2,3,4].map(n=>({id:"id"+n,title:"Peluang "+n,domain:"Digital Learning",revenue:100*n,cost:10,priority:"high",dueDate:"2026-12-29",status:"Menunggu keputusan",followUpStatus:"Menunggu keputusan"}));const before=JSON.stringify(items);const result=a.api.getIntelligenceRecommendations(items,"2026-12-29");assert.equal(result.length,3);assert.equal(JSON.stringify(items),before);assert.ok(result.every(r=>items.some(o=>o.id===r.id)))});
test("T46 intelligence changes its next action when opportunity status changes",()=>{const a=app({opps:[],history:[]});const item={id:"status",title:"Peluang status",domain:"Digital Learning",revenue:100,cost:20,priority:"medium",dueDate:"",status:"Menunggu keputusan",followUpStatus:"Menunggu keputusan"};const pending=a.api.getIntelligenceRecommendations([item],"2026-12-29")[0];const revised=a.api.getIntelligenceRecommendations([{...item,status:"Perlu revisi",followUpStatus:"Menunggu revisi"}],"2026-12-29")[0];assert.equal(pending.action,"Tinjau dan putuskan peluang");assert.equal(revised.action,"Tindak lanjuti revisi peluang")});


test("T47 completed approved opportunities are excluded from active recommendations",()=>{const a=app({opps:[],history:[]});const items=[{id:"done",title:"Pekerjaan selesai",domain:"Digital Learning",revenue:500,cost:100,priority:"high",dueDate:"2026-12-20",status:"Disetujui",followUpStatus:"Selesai"},{id:"active",title:"Pekerjaan aktif",domain:"Creator Commerce",revenue:500,cost:100,priority:"medium",dueDate:"2026-12-29",status:"Disetujui",followUpStatus:"Berjalan"}];const result=a.api.getIntelligenceRecommendations(items,"2026-12-29");assert.deepEqual(result.map(item=>item.id),["active"]);assert.equal(items[0].followUpStatus,"Selesai")});
test("T48 only completed approved work is excluded, while other statuses remain eligible",()=>{const a=app({opps:[],history:[]});const items=[{id:"deferred",title:"Ditunda",domain:"Digital Learning",revenue:100,cost:20,priority:"low",dueDate:"",status:"Ditunda",followUpStatus:"Dipantau"},{id:"approved",title:"Siap mulai",domain:"Creator Commerce",revenue:100,cost:20,priority:"medium",dueDate:"",status:"Disetujui",followUpStatus:"Siap dimulai"}];const result=a.api.getIntelligenceRecommendations(items,"2026-12-29");assert.deepEqual(result.map(item=>item.id),["approved","deferred"])});


test("T49 legacy opportunities migrate with empty actual realization fields",()=>{
 const a=app(valid);const o=a.api.cleanState(valid).opps[0];assert.equal(o.actualRevenue,null);assert.equal(o.actualCost,null);
});
test("T50 valid actual revenue and cost are accepted only as a completed approved pair",()=>{
 const a=app(valid);const data=JSON.parse(JSON.stringify(valid));data.opps[0].status="Disetujui";data.opps[0].followUpStatus="Selesai";data.opps[0].actualRevenue=150;data.opps[0].actualCost=45;
 const o=a.api.cleanState(data).opps[0];assert.equal(o.actualRevenue,150);assert.equal(o.actualCost,45);
});
test("T51 partial, negative, excessive, and non-finite actual values are rejected",()=>{
 const a=app(valid);const partial=JSON.parse(JSON.stringify(valid));partial.opps[0].actualRevenue=100;partial.opps[0].status="Disetujui";partial.opps[0].followUpStatus="Selesai";assert.throws(()=>a.api.cleanState(partial),/Realisasi/);
 const negative=JSON.parse(JSON.stringify(partial));negative.opps[0].actualCost=-1;assert.throws(()=>a.api.cleanState(negative),/Realisasi/);
 const excessive=JSON.parse(JSON.stringify(partial));excessive.opps[0].actualRevenue=1e12+1;excessive.opps[0].actualCost=1;assert.throws(()=>a.api.cleanState(excessive),/Realisasi/);
 const blank=JSON.parse(JSON.stringify(partial));blank.opps[0].actualRevenue="";blank.opps[0].actualCost="";assert.throws(()=>a.api.cleanState(blank),/Realisasi/);
 const nonFinite=JSON.parse(JSON.stringify(partial));nonFinite.opps[0].actualRevenue="Infinity";assert.throws(()=>a.api.cleanState(nonFinite),/Realisasi/);
});
test("T52 actual realization is rejected unless approved work is completed",()=>{
 const a=app(valid);const data=JSON.parse(JSON.stringify(valid));data.opps[0].actualRevenue=100;data.opps[0].actualCost=20;assert.throws(()=>a.api.cleanState(data),/hanya boleh dicatat/);
});
test("T53 realization metrics sum only completed records with actual values",()=>{
 const a=app({opps:[],history:[]});const items=[
  {status:"Disetujui",followUpStatus:"Selesai",actualRevenue:300,actualCost:100,domain:"Digital Learning"},
  {status:"Disetujui",followUpStatus:"Berjalan",actualRevenue:null,actualCost:null,domain:"Digital Learning"},
  {status:"Disetujui",followUpStatus:"Selesai",actualRevenue:null,actualCost:null,domain:"Creator Commerce"}
 ];assert.deepEqual(JSON.parse(JSON.stringify(a.api.getRealizationMetrics(items))),{count:1,revenue:300,cost:100,surplus:200});
});
test("T54 actual realization update validates completion and accepts zero values",()=>{
 const a=app(valid);const o=a.api.state.opps[0];assert.equal(a.api.updateActualRealization("one",10,5),false);o.status="Disetujui";o.followUpStatus="Selesai";assert.equal(a.api.updateActualRealization("one",0,0),true);assert.equal(o.actualRevenue,0);assert.equal(o.actualCost,0);assert.equal(a.api.updateActualRealization("one","",0),false);
});


test("T55 legacy opportunities receive permanent domain IDs without changing display names",()=>{
  const a=app(valid);
  assert.equal(a.api.state.opps[0].domain,"Digital Learning");
  assert.equal(a.api.state.opps[0].domainId,"digital_learning");
});

test("T56 explicit valid domain ID is preserved during normalization",()=>{
  const a=app(valid);
  const source=JSON.parse(JSON.stringify(valid));
  source.opps[0].domainId="digital_learning";
  const normalized=a.api.cleanState(source);
  assert.equal(normalized.opps[0].domainId,"digital_learning");
});

test("T57 domain ID that conflicts with the legacy display name is rejected",()=>{
  const a=app(valid);
  const source=JSON.parse(JSON.stringify(valid));
  source.opps[0].domainId="creator_commerce";
  assert.throws(()=>a.api.cleanState(source),/identitas domain tidak cocok/);
});

test("T58 all four legacy domain names map to the approved permanent IDs",()=>{
  const a=app(valid);
  const expected=[
    ["Creative Content Services","creative_content"],
    ["Digital Learning","digital_learning"],
    ["Business Intelligence","business_intelligence"],
    ["Creator Commerce","creator_commerce"]
  ];
  for(const [domain,domainId] of expected){
    const source=JSON.parse(JSON.stringify(valid));
    source.opps[0].domain=domain;
    assert.equal(a.api.cleanState(source).opps[0].domainId,domainId);
  }
});


test("T59 legacy v1.2 data receives schemaVersion 1 during normalization",()=>{
 const a=app(valid);
 const legacy={opps:JSON.parse(JSON.stringify(valid.opps)),history:JSON.parse(JSON.stringify(valid.history))};
 const normalized=a.api.cleanState(legacy);
 assert.equal(normalized.schemaVersion,1);
 assert.equal(normalized.opps[0].domainId,"digital_learning");
});
test("T60 current schema version 1 is accepted without losing opportunity or history data",()=>{
 const a=app(valid);
 const current={schemaVersion:1,...JSON.parse(JSON.stringify(valid))};
 const normalized=a.api.cleanState(current);
 assert.equal(normalized.schemaVersion,1);
 assert.equal(normalized.opps[0].id,"one");
 assert.equal(normalized.history[0].text,"Riwayat");
});
test("T61 unknown, future, and invalid schema versions are rejected safely",()=>{
 const a=app(valid);
 for(const version of [0,2,-1,"1",null]){
  const source={...JSON.parse(JSON.stringify(valid)),schemaVersion:version};
  assert.throws(()=>a.api.cleanState(source),/Versi skema data tidak didukung/);
 }
});
test("T62 legacy browser data is backed up before schema version is persisted",()=>{
 const legacy={opps:JSON.parse(JSON.stringify(valid.opps)),history:JSON.parse(JSON.stringify(valid.history))};
 const a=app(legacy);
 const stored=JSON.parse(a.api.getRaw(KEY));
 const backup=JSON.parse(a.api.getRaw(RECOVERY_KEY));
 assert.equal(stored.schemaVersion,1);
 assert.equal(backup.schemaVersion,undefined);
 assert.equal(stored.opps[0].id,"one");
 assert.equal(backup.opps[0].id,"one");
 assert.equal(stored.history[0].text,"Riwayat");
});
test("T63 failed migration backup leaves original legacy bytes unchanged and enters Safe Mode",()=>{
 const legacy=JSON.stringify({opps:JSON.parse(JSON.stringify(valid.opps)),history:JSON.parse(JSON.stringify(valid.history))});
 const a=app(legacy,{failSet:RECOVERY_KEY});
 assert.equal(a.api.safeMode,true);
 assert.equal(a.api.getRaw(KEY),legacy);
 assert.equal(a.api.safeMode,true);
});
test("T64 failed primary migration write preserves original legacy bytes and enters Safe Mode",()=>{
 const legacy=JSON.stringify({opps:JSON.parse(JSON.stringify(valid.opps)),history:JSON.parse(JSON.stringify(valid.history))});
 const a=app(legacy,{failSet:KEY});
 assert.equal(a.api.safeMode,true);
 assert.equal(a.api.getRaw(KEY),legacy);
});

test("T65 domain metrics use stable IDs and legacy-name compatibility",()=>{const a=app(valid),items=[{...valid.opps[0],domainId:"digital_learning"}],x=a.api.businessLogic.getDomainMetrics("digital_learning",items,DOMAINS),y=a.api.businessLogic.getDomainMetrics("Digital Learning",items,DOMAINS);assert.deepEqual(JSON.parse(JSON.stringify(x)),JSON.parse(JSON.stringify(y)))});
test("T66 cross-domain metrics use the separated business module",()=>{const a=app(valid),rows=a.api.businessLogic.getCrossDomainMetrics(DOMAINS,valid.opps);assert.equal(rows.length,4);assert.equal(rows.find(x=>x.domain==="Digital Learning").total,1)});
test("T67 recommendation calculation is pure and deterministic",()=>{const a=app(valid),items=JSON.parse(JSON.stringify(valid.opps)),before=JSON.stringify(items),r=a.api.businessLogic.getIntelligenceRecommendations(items,"2026-12-29");assert.equal(r[0].id,"one");assert.equal(JSON.stringify(items),before)});
test("T68 follow-up transition validates state and records history",()=>{const a=app(valid),s={opps:[{...valid.opps[0],status:"Disetujui",followUpStatus:"Siap dimulai"}],history:[]};assert.equal(a.api.businessLogic.applyFollowUp(s,"one","start","2027-01-01T00:00:00.000Z"),true);assert.equal(s.opps[0].followUpStatus,"Berjalan");assert.equal(s.history[0].action,"followup_start");assert.equal(a.api.businessLogic.applyFollowUp(s,"one","start","2027-01-01T00:00:00.000Z"),false)});
test("T69 realization command validates completion and accepts zero",()=>{const a=app(valid),s={opps:[{...valid.opps[0],status:"Disetujui",followUpStatus:"Selesai"}],history:[]};assert.equal(a.api.businessLogic.applyActualRealization(s,"one",0,0),true);assert.equal(s.opps[0].actualRevenue,0);assert.equal(a.api.businessLogic.applyActualRealization(s,"one","",0),false)});
test("T70 Founder decision command owns approve, defer, and revision transitions",()=>{const a=app(valid),s={opps:[{...valid.opps[0]}],history:[]};assert.equal(a.api.businessLogic.applyFounderDecision(s,"one","revise","Catatan wajib","2027-01-01T00:00:00.000Z"),true);assert.equal(s.opps[0].status,"Perlu revisi");assert.equal(s.history[0].action,"revise");assert.equal(a.api.businessLogic.applyFounderDecision(s,"one","approve","","2027-01-01T00:00:00.000Z"),true);assert.equal(s.opps[0].status,"Disetujui")});
 assert.ok(html.includes('script src="js/integration-contract.js"></script>'));


test("T72 browser adapter exposes read, write, remove, and status contracts",()=>{
 const a=app();assert.equal(a.api.storageAdapter.kind,"browser-local-storage");
 assert.equal(a.api.storageAdapter.write("adapter-test","value"),true);
 assert.equal(a.api.storageAdapter.read("adapter-test"),"value");
 assert.deepEqual(JSON.parse(JSON.stringify(a.api.storageAdapter.getStatus())),{available:true,kind:"browser-local-storage"});
 assert.equal(a.api.storageAdapter.remove("adapter-test"),true);
 assert.equal(a.api.storageAdapter.read("adapter-test"),null);
});
test("T73 adapter reports unavailable storage without throwing from status check",()=>{
 const a=app(undefined,{failGet:true});const status=a.api.storageAdapter.getStatus();
 assert.equal(status.available,false);assert.equal(status.kind,"browser-local-storage");
});
test("T74 adapter rejects an incomplete storage implementation",()=>{
 const context={globalThis:{}};vm.createContext(context);vm.runInContext(storageAdapterSource,context);
 assert.throws(()=>context.globalThis.ArunikaStorageAdapter.createBrowserStorageAdapter({getItem(){return null}}),/Browser Storage API tidak tersedia/);
});
test("T75 application persistence core has no direct localStorage method coupling",()=>{
 const start=html.indexOf('const KEY="arunika-business-hub-v031"'),end=html.indexOf("function rupiah",start);
 const dataCore=html.slice(start,end);
 assert.doesNotMatch(dataCore,/localStorage\.(getItem|setItem|removeItem)/);
 assert.match(dataCore,/storageAdapter\.read\(/);assert.match(dataCore,/storageAdapter\.write\(/);
});
test("T76 recovery backup and corrupt-data quarantine remain adapter-backed",()=>{
 const a=app("{broken");assert.equal(a.api.createRecoveryBackup(),true);
 assert.equal(a.api.storageAdapter.read(CORRUPT_RAW_KEY),"{broken");
});
test("T77 backup failure through adapter prevents primary save",()=>{
 const a=app(valid,{failSet:RECOVERY_KEY});a.api.state={opps:[],history:[]};
 assert.equal(a.api.save(),false);assert.equal(a.api.storageAdapter.read(KEY),JSON.stringify(valid));
});
test("T78 primary write failure still preserves last valid bytes through adapter",()=>{
 const a=app(valid,{failSet:KEY});const before=a.api.storageAdapter.read(KEY);
 a.api.state={opps:[],history:[]};assert.equal(a.api.save(),false);
 assert.equal(a.api.storageAdapter.read(KEY),before);
});
test("T79 schema migration backup and primary verification use the adapter",()=>{
 const legacy={opps:JSON.parse(JSON.stringify(valid.opps)),history:JSON.parse(JSON.stringify(valid.history))};
 const a=app(legacy);assert.equal(JSON.parse(a.api.storageAdapter.read(KEY)).schemaVersion,1);
 assert.equal(JSON.parse(a.api.storageAdapter.read(RECOVERY_KEY)).schemaVersion,undefined);
});
test("T80 storage adapter script loads before business logic and app controller",()=>{
 assert.ok(html.includes('script src="js/integration-contract.js"></script>'));
 assert.match(html,/ArunikaStorageAdapter\.createBrowserStorageAdapter\(localStorage\)/);
});


function hostModule(a){
 return a.api.integrationContract.createModule({
  getState:()=>a.api.state,
  getSafeMode:()=>a.api.safeMode,
  save:()=>a.api.save(),
  businessLogic:a.api.businessLogic,
  domains:DOMAINS
 });
}
test("T81 integration contract exposes stable module identity and capabilities",()=>{
 const a=app(),info=a.api.integrationContract.getModuleInfo();
 assert.equal(info.id,"arunika-business-hub");assert.equal(info.contractVersion,"1.0.0");
 assert.equal(info.standaloneSupported,true);assert.equal(info.hostAuthenticationRequired,true);
 assert.ok(info.capabilities.includes("arunika:decision:submit"));
 assert.ok(info.capabilities.includes("arunika:dashboard:read"));
 assert.ok(info.capabilities.includes("arunika:opportunities:read"));
 assert.ok(info.capabilities.includes("arunika:reports:read"));
 assert.ok(info.capabilities.includes("arunika:module:shutdown"));
});
test("T82 host initialization requires explicit host identity and authorization callback",async()=>{
 const a=app(),mod=hostModule(a);
 assert.equal((await mod.initialize({})).code,"INVALID_HOST_CONTEXT");
 const denied=hostModule(a);
 assert.equal((await denied.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>false})).code,"FORBIDDEN");
});
test("T83 every host read operation requests its own permission",async()=>{
 const a=app(valid),calls=[],mod=hostModule(a);
 const initialized=await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async permission=>{calls.push(permission);return true}});
 assert.equal(initialized.ok,true);
 assert.equal((await mod.getDashboard()).ok,true);
 assert.equal((await mod.getOpportunities()).ok,true);
 assert.equal((await mod.getReports()).ok,true);
 assert.deepEqual(calls,["arunika:initialize","arunika:dashboard:read","arunika:opportunities:read","arunika:reports:read"]);
});
test("T84 denied host permission blocks the requested read",async()=>{
 const a=app(valid),mod=hostModule(a);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async permission=>permission==="arunika:initialize"});
 const result=await mod.getOpportunities();
 assert.equal(result.ok,false);assert.equal(result.code,"FORBIDDEN");
});
test("T85 opportunity reads return defensive copies",async()=>{
 const a=app(valid),mod=hostModule(a);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>true});
 const result=await mod.getOpportunities();result.data[0].title="diubah dari host";
 assert.equal(a.api.state.opps[0].title,"Peluang uji");
});
test("T86 submitDecision rechecks host permission and persists valid Founder decision",async()=>{
 const a=app(valid),calls=[],mod=hostModule(a);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async permission=>{calls.push(permission);return true}});
 const result=await mod.submitDecision({opportunityId:"one",action:"approve"});
 assert.equal(result.ok,true);assert.equal(result.data.status,"Disetujui");
 assert.equal(JSON.parse(a.api.getRaw(KEY)).opps[0].status,"Disetujui");
 assert.ok(calls.includes("arunika:decision:submit"));
});
test("T87 host decision is blocked while application is in Safe Mode",async()=>{
 const a=app("{broken"),mod=hostModule(a);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>true});
 const result=await mod.submitDecision({opportunityId:"one",action:"approve"});
 assert.equal(result.ok,false);assert.equal(result.code,"SAFE_MODE");
});
test("T88 shutdown requires host authorization and disables subsequent calls",async()=>{
 const a=app(valid),mod=hostModule(a);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async permission=>permission!=="arunika:module:shutdown"});
 assert.equal((await mod.shutdown()).code,"FORBIDDEN");
 const allowed=hostModule(a);
 await allowed.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>true});
 assert.equal((await allowed.shutdown()).ok,true);
 assert.equal((await allowed.getDashboard()).code,"NOT_INITIALIZED");
});
test("T89 invalid host decisions are rejected before business-state mutation",async()=>{
 const a=app(valid),mod=hostModule(a),before=JSON.stringify(a.api.state);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>true});
 const result=await mod.submitDecision({opportunityId:"one",action:"delete"});
 assert.equal(result.code,"INVALID_REQUEST");assert.equal(JSON.stringify(a.api.state),before);
});
test("T90 integration contract loads without initializing host and standalone UI remains available",()=>{
 assert.ok(html.includes('script src="js/integration-contract.js"></script>'));
 assert.ok(html.includes('data-tab="ringkasan"'));assert.ok(html.includes('data-tab="peluang"'));
 assert.equal(html.includes("ArunikaIntegrationContract.createModule("),false);
});


// CP-06: cross-checks across schema, domain identity, storage, and host boundary.
test("T91 all four permanent domain IDs normalize consistently",()=>{
 const a=app();
 const records=DOMAINS.map((domain,index)=>({id:"domain-"+index,title:"Peluang "+index,domain:domain.name,revenue:100+index,cost:20,status:"Menunggu keputusan"}));
 const normalized=a.api.cleanState({schemaVersion:1,opps:records,history:[]});
 assert.deepEqual(normalized.opps.map(item=>item.domainId),DOMAINS.map(item=>item.id));
 assert.deepEqual(normalized.opps.map(item=>item.domain),DOMAINS.map(item=>item.name));
});
test("T92 schema version and legacy domain compatibility survive save and reload",()=>{
 const a=app(valid);
 assert.equal(a.api.state.schemaVersion,1);
 assert.equal(a.api.state.opps[0].domainId,"digital_learning");
 assert.equal(a.api.save(),true);
 const reloaded=app(a.api.getRaw(KEY));
 assert.equal(reloaded.api.loadResult.mode,"VALID");
 assert.equal(reloaded.api.state.schemaVersion,1);
 assert.equal(reloaded.api.state.opps[0].domain,"Digital Learning");
});
test("T93 host dashboard aggregates totals without mutating business records",async()=>{
 const a=app(valid),mod=hostModule(a),before=JSON.stringify(a.api.state);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>true});
 const result=await mod.getDashboard();
 assert.equal(result.ok,true);
 assert.equal(result.data.totalOpportunities,1);
 assert.equal(result.data.estimatedRevenue,100);
 assert.equal(result.data.estimatedCost,20);
 assert.equal(JSON.stringify(a.api.state),before);
});
test("T94 host initialization requires literal boolean true, not truthy claims",async()=>{
 const a=app(),mod=hostModule(a);
 const result=await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>"true"});
 assert.equal(result.ok,false);
 assert.equal(result.code,"FORBIDDEN");
 assert.equal((await mod.getDashboard()).code,"NOT_INITIALIZED");
});
test("T95 authorization callback failures fail closed on subsequent operations",async()=>{
 const a=app(valid),mod=hostModule(a);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async permission=>permission==="arunika:initialize"});
 const result=await mod.getReports();
 assert.equal(result.ok,false);
 assert.equal(result.code,"FORBIDDEN");
});
test("T96 host reports cover all four domains and actual realization",async()=>{
 const a=app(valid),mod=hostModule(a);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>true});
 const result=await mod.getReports();
 assert.equal(result.ok,true);
 assert.equal(result.data.domains.length,4);
 assert.ok(result.data.domains.some(row=>row.domain==="Digital Learning"));
 assert.ok(result.data.realization);
});
test("T97 denied shutdown leaves the initialized module usable",async()=>{
 const a=app(valid),mod=hostModule(a);
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async permission=>permission!=="arunika:module:shutdown"});
 assert.equal((await mod.shutdown()).code,"FORBIDDEN");
 assert.equal((await mod.getDashboard()).ok,true);
});
test("T98 integration contract remains opt-in and is not auto-initialized by the page",()=>{
 const scriptIndex=html.indexOf('script src="js/integration-contract.js"></script>');
 const inlineIndex=html.indexOf("<script>",scriptIndex);
 assert.ok(scriptIndex>=0&&inlineIndex>scriptIndex);
 assert.equal(html.includes("initialize({hostId:"),false);
 assert.equal(html.includes("fetch("),false);
});
test("T99 browser storage remains the only active persistence provider",()=>{
 assert.match(html,/ArunikaStorageAdapter\.createBrowserStorageAdapter\(localStorage\)/);
 assert.doesNotMatch(storageAdapterSource,/fetch\(|XMLHttpRequest|indexedDB|WebSocket/);
 assert.doesNotMatch(integrationContractSource,/fetch\(|XMLHttpRequest|localStorage\./);
});
test("T100 all v1.3 runtime modules referenced by the page exist",()=>{
 for(const path of ["js/storage-adapter.js","js/business-logic.js","js/integration-contract.js"])assert.equal(fs.existsSync(path),true,path+" must exist");
 assert.ok(html.indexOf('script src="js/storage-adapter.js"></script>')<html.indexOf('script src="js/business-logic.js"></script>'));
 assert.ok(html.indexOf('script src="js/business-logic.js"></script>')<html.indexOf('script src="js/integration-contract.js"></script>'));
});
test("T101 host initialization requires explicit support for the module contract version",async()=>{
 const a=app(),calls=[],mod=hostModule(a);
 const result=await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["0.9.0"],authorize:async permission=>{calls.push(permission);return true}});
 assert.equal(result.ok,false);assert.equal(result.code,"INCOMPATIBLE_HOST");
 assert.deepEqual(calls,[]);
 assert.equal((await mod.getDashboard()).code,"NOT_INITIALIZED");
});
test("T102 host initialization accepts an explicitly supported exact contract version",async()=>{
 const a=app(),mod=hostModule(a);
 const result=await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["0.9.0","1.0.0"],authorize:async()=>true});
 assert.equal(result.ok,true);assert.equal(result.data.contractVersion,"1.0.0");
});
test("T103 authorization callback exceptions fail closed during initialization and later operations",async()=>{
 const a=app(),denied=hostModule(a);
 const failed=await denied.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>{throw Error("host offline")}});
 assert.equal(failed.ok,false);assert.equal(failed.code,"AUTHORIZATION_UNAVAILABLE");
 assert.equal((await denied.getDashboard()).code,"NOT_INITIALIZED");
 const mod=hostModule(a);let calls=0;
 await mod.initialize({hostId:"renaissance",hostVersion:"1.0",supportedContractVersions:["1.0.0"],authorize:async()=>{calls++;if(calls===1)return true;throw Error("host offline")}});
 const read=await mod.getReports();
 assert.equal(read.ok,false);assert.equal(read.code,"AUTHORIZATION_UNAVAILABLE");
});
