// Node 24. Pass the path to a local c69cf05 checkout. No hosted calls.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {randomUUID} = require('node:crypto');
const {registerHooks} = require('node:module');
const {transformFileSync} = require('@babel/core');
const src = path.resolve(__dirname,'../src');
const backend = name => require(path.resolve(process.argv[2],name+'.mjs'));
const hook = registerHooks({load(url,context,next) {
  if (url.startsWith(pathToFileURL(src).href+'/') && url.endsWith('.js')) {
    const output = transformFileSync(require('node:url').fileURLToPath(url),{babelrc:false,configFile:false,
      plugins:['@babel/plugin-transform-modules-commonjs']});
    return {shortCircuit:true,format:'commonjs',source:output.code};
  }
  return next(url,context);
}});
const {arrivalRequest} = require('../src/shared/operations');
const {periodRequest,payRequest} = require('../src/shared/staffRequests');
const {incidentRequest,attachment} = require('../src/shared/siteActions');
const {inspection,prepareForm} = require('../src/pages/SiteActions/requiredForms');
hook.deregister();
const {seedWorkspace} = backend('data');
const {initialWorkerProfile} = backend('worker-data');
const {updateWorkerLeave,updatePayrollLeave,workerLeaveRecords} = backend('payroll-leave-data');
const {updateAvailability,workerAvailabilitySnapshot} = backend('availability-data');
const {workerPayHistory,updatePayQuery} = backend('payroll-data');
const {safetyLedger,updateSafety} = backend('safety-data');
const {portalSnapshot,requestLedger} = backend('request-data');
const {estimateLedger} = backend('estimate-data');
const {updateShiftOperations} = backend('shift-operations');
const today = '2026-12-19', now = new Date('2026-12-18T16:30:00Z');
const ws = seedWorkspace(today);
ws.payroll = {batches:[],leave:[],queries:[]};
ws.timesheets = [];
ws.billing = backend('billing-data').initialBilling();
const worker = ws.workers[0], workerId = worker.id;
worker.profile = initialWorkerProfile(worker,today);
const data = {today,workers:[worker],shifts:[]};
const period = {from:'2026-12-26',to:'2026-12-26',partial:true,start:'08:00',end:'12:00',kind:'available',
  note:'Fictional',zone:'Pacific/Auckland'};
const available = periodRequest(period,data,[],randomUUID());
const submit = () => updateAvailability(ws,available.path,{...available.body,workerId},true,now);
const receipt = submit();
assert.deepEqual(receipt,submit());
assert.equal(workerAvailabilitySnapshot(worker).changes.find(r => r.id===receipt.recordId).status,'approved');
console.log('PASS availability receipt replay and automatic approval');
const leave = periodRequest({...period,kind:'annual',leave:true},data,[],randomUUID());
updateWorkerLeave(ws,leave.path,{...leave.body,workerId},now);
const record = workerLeaveRecords(ws,workerId).find(r => r.from===period.from);
assert.equal(record.status,'pending');
updatePayrollLeave(ws,'/api/payroll/leave/'+record.id+'/review',{revision:record.revision,decision:'approve',
  message:'Approved',note:'Private',acknowledge:true},now,'Demo');
const outcome = workerLeaveRecords(ws,workerId).find(r => r.id===record.id);
assert.equal(outcome.status,'approved');
assert.equal(outcome.note,undefined);
console.log('PASS leave, agency review and private note filtering');
ws.payroll.batches = [{id:'b',number:'QA',status:'imported',importReceipt:{at:now.toISOString()},
  items:[{sheetId:'sheet',workerId,date:today,lines:[{minutes:120,label:'Test',rateCents:2500}]}]}];
const pay = () => workerPayHistory(ws,workerId);
const ask = payRequest(pay(),{},'Wrong line');
assert.equal(ask,null);
const history = pay();
const query = payRequest(history,history.runs[0].items[0].lines[0],'Please check');
updatePayQuery(ws,'open',query.body,{workerId,now});
const id = pay().queries[0].id;
updatePayQuery(ws,'reply',{revision:0,note:'Reviewed'},{actor:'Demo',id,now});
const reply = pay();
const follow = payRequest(reply,reply.queries[0],'Please clarify');
updatePayQuery(ws,'reply',follow.body,{workerId,id,now});
assert.equal(pay().queries[0].messages.length,3);
assert.deepEqual(workerPayHistory(ws,'other'),{runs:[],queries:[]});
console.log('PASS pay question, agency reply, follow-up and second worker isolation');
ws.safety = safetyLedger();
const file = attachment([],Buffer.from('%PDF-1.4\nSynthetic test').toString('base64'));
const incident = incidentRequest({submissionKey:randomUUID(),files:[file],title:'Walkway obstruction',location:'QA',
  date:today,time:'05:00',timeZone:'Pacific/Auckland',kind:'near-miss',description:'Fictional obstruction on walkway',
  urgent:false,impact:'none',controls:'safe',witnesses:'',immediate:'Removed',shiftId:''},data);
const send = () => updateSafety(ws,incident.path,incident.body,worker,workerId,now);
const first = send();
assert.ok(first.savedSafetyId);
assert.equal(send().savedSafetyId,first.savedSafetyId);
assert.equal(ws.safety.records.length,1);
console.log('PASS incident with PDF replayed once under the same key');
const job = {id:'s1',date:today,start:'06:00',end:'14:00',role:'QA',timeZone:'Pacific/Auckland',
  workerId,status:'confirmed',clientId:'c1',siteId:'north',requestId:'request',canReportArrival:true};
data.shifts=[job];
ws.shifts=[job];
const travel = arrivalRequest(data,job,{state:'late',minutes:45});
updateShiftOperations(ws,['s1','arrival-update'],{...travel.body,workerId},true,now);
assert.equal(job.checkedInAt,undefined);
assert.throws(() => updateShiftOperations(ws,['s1','arrival-update'],{...travel.body,workerId},true,now),{status:409});
const client = id => ({id,name:id,profile:{contact:{name:'Test'},defaultSiteId:'north',sites:[
  {id:'north',name:'Test',status:'active',address:'Test'}]}});
ws.clients = [client('c1'),client('c2')];
ws.estimates=estimateLedger();
ws.requests=requestLedger();
ws.requests.records.push({id:'request',clientId:'c1',siteId:'north',dates:[today],role:'QA',status:'approved',
  shiftIds:['s1'],start:job.start,end:job.end,history:[],headcount:1,number:'QA',revision:0});
const original = Date.now;
try {
  Date.now = () => +now;
  const view = (client,site) => portalSnapshot(ws,client,{name:'Test',role:'viewer',clientId:client.id,siteIds:[site]});
  assert.equal(view(ws.clients[0],'north').requests[0].team[0].status,'Delayed · ETA 06:15');
  assert.deepEqual(view(ws.clients[1],'north').requests,[]);
  assert.deepEqual(view(ws.clients[0],'south').requests,[]);
  console.log('PASS travel without attendance, stale update, matching client and denial for another client/site');
} finally {Date.now=original;}

const {updateCustomForms,workerForms} = backend('custom-forms');
const agency = {name:'QA',id:'owner'};
const base = '/api/forms/templates';
const {savedFormTemplateId:template} = updateCustomForms(ws,base+'/publish',{schema:inspection.schema},agency,undefined,now);
const {savedFormRecordId:assigned} = updateCustomForms(ws,base+'/'+template+'/assign',
  {version:1,workerIds:[workerId]},agency,undefined,now);
const form = workerForms(ws,workerId,+now).records.find(r => r.id === assigned);
assert.equal(prepareForm(form,{safe:'No'},randomUUID()).request,null);
const formRequest = prepareForm(form,{safe:'No',details:'Sample issue'},randomUUID()).request;
updateCustomForms(ws,formRequest.path,formRequest.body,worker,workerId,now);
assert.equal(ws.customForms.records.find(r => r.id===assigned).status,'submitted');
console.log('PASS published form, conditional requirement and worker submission to local agency');
