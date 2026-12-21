import {attendance,bookingJobs,canLog,deliver,review,submission,suggested,workerOrigin} from '../src/pages/Hours/hours';
import {hourDemo} from '../src/demo/hourDemo';
import {roster} from '../src/pages/Shifts/roster';

const [first,second] = roster.shifts;
const fields = (job, minutes='0') => ({...suggested(job),breakMinutes:minutes});
function memory() {
  const disk = {};
  let id = 0;
  const vault = {
    async write(name,value) { disk[name] = JSON.stringify(value); },
    async read(name,fallback) { return disk[name] ? JSON.parse(disk[name]) : fallback; },
  };
  return {open:() => hourDemo(roster,'test',vault,() => 'receipt-' + ++id),vault,disk};
}

test('two clients, lost reply, restart, reconnect and a single corrected sheet',async () => {
  const {open} = memory();
  let model = open();
  await model.load(true);
  await model.finishDay();
  await model.network('drop',true);
  await model.saveHours('s1',fields(first,'30'),'pending',true);
  const pending = model.snapshot().entries.s1;
  expect(pending.status).toBe('pending');
  await model.saveHours('s2',fields(second),'pending',false);
  expect(Object.keys(model.snapshot().receipts)).toEqual([pending.id]);
  model = open();
  await model.load(false);
  expect(model.snapshot().entries.s1).toEqual(pending);
  await model.network('online',true);
  await model.load(true);
  const initial = model.snapshot();
  expect(initial.entries).toEqual({});
  expect(Object.keys(initial.receipts)).toHaveLength(2);
  expect(initial.sheets.s1.receiptId).toBe(pending.id);
  expect(initial.sheets.s1.workedMinutes + initial.sheets.s2.workedMinutes).toBe(660);
  await model.returnSheet('s1');
  await model.saveHours('s1',fields(first,'45'),'pending',true);
  expect(model.snapshot().sheets.s2).toEqual(initial.sheets.s2);
  expect(model.snapshot().sheets.s1.workedMinutes).toBe(435);
  expect(model.snapshot().sheets.s1.receiptId).not.toBe(pending.id);
  expect(Object.keys(model.snapshot().receipts)).toHaveLength(3);
});

test('a saved draft survives restart and never submits itself',async () => {
  const {open} = memory();
  const model = open();
  await model.load(true);
  await model.finishDay();
  await model.saveHours('s2',fields(second,'10'),'draft',false);
  const reload = open();
  await reload.load(true);
  expect(reload.snapshot().entries.s2.fields.breakMinutes).toBe('10');
  expect(reload.snapshot().receipts).toEqual({});
});

test('fail closed if protected storage refuses to save',async () => {
  const {open,vault} = memory();
  const model = open();
  await model.load(true);
  await model.finishDay();
  vault.write = async () => {throw Error('locked');};
  await expect(model.saveHours('s1',fields(first),'pending',true)).rejects.toThrow('locked');
  expect(model.snapshot().receipts).toEqual({});
});

test('camera result is scoped to the host, assigned booking and day and only selects the job',() => {
  const url = workerOrigin + '/?bookingCheckIn=' + first.attendanceBooking + '&date=' + first.date;
  expect(bookingJobs(url,roster.shifts)).toEqual([first]);
  for (const invalid of [url+'#extra',url.replace('19','22'),url.replace(workerOrigin,'https://wrong.test'),null]) {
    expect(bookingJobs(invalid,roster.shifts)).toEqual([]);
  }
  expect(bookingJobs(url,[second])).toEqual([]);
});

test('no GPS permission is needed, equipment and eligibility still gate clock actions',() => {
  const job = {...first,canCheckIn:true,equipmentPolicy:{checkIn:true,revision:2,items:[{itemId:'boots'}]}};
  expect(attendance(job,'check-in','w1')).toBeNull();
  expect(attendance(job,'check-in','w1',['boots'])).toEqual({path:'/api/shifts/s1/check-in',
    body:{revision:first.revision,workerId:'w1',equipmentRevision:2,equipmentItems:['boots']}});
  expect(attendance({...first,canCheckIn:false},'check-in','w1')).toBeNull();
  expect(attendance({...first,canCheckIn:true},'check-in','w2')).toBeNull();
  expect(canLog({...first,ended:true,canCheckOut:true})).toBe(false);
});

test('a second job waits for check-out, and offline clock events cannot replay',async () => {
  const model = memory().open();
  await model.load(true);
  await expect(model.clock('s1','check-in',[],false)).rejects.toThrow();
  await model.clock('s1','check-in',[],true);
  await expect(model.clock('s2','check-in',[],true)).rejects.toThrow();
  await model.clock('s1','check-out',[],true);
  expect(suggested(model.snapshot().jobs[0]).finish).toBe('14:00');
  await model.clock('s2','check-in',[],true);
});

test.each([['2026-09-27',180],['2026-04-05',300]])('Auckland DST on %s uses elapsed minutes', (date,minutes) => {
  const job = {...first,date,start:'00:00',end:'04:00',ended:true};
  expect(review(job,fields(job),Infinity).minutes).toBe(minutes);
  expect(review(job,{...fields(job),start:'02:30'},Infinity).error).toBeTruthy();
});

test('recorded instant resolves repeated hour and invalid breaks cannot submit',() => {
  const job = {...first,date:'2026-04-05',start:'02:30',end:'04:00',ended:true,checkedInAt:'2026-04-04T13:30:00Z'};
  expect(review(job,fields(job),Infinity).minutes).toBe(150);
  expect(review(job,fields(job,'150'),Infinity).error).toBeTruthy();
  expect(review({...first,ended:true},fields(first),0).error).toBeTruthy();
});

test.each([[401,'locked'],[403,'locked'],[409,'conflict'],[400,'correction'],[422,'correction'],[503,'pending']])(
  'handles %i without discarding the saved entry',async (status,expected) => {
    const entry = submission(first,null,fields(first),'same','pending');
    const send = jest.fn(async () => ({status}));
    expect((await deliver(entry,send,'key')).status).toBe(expected);
    expect(send.mock.calls[0][2].receiptId).toBe('same');
    expect(send).toHaveBeenCalledTimes(1);
  });
test('mismatched worker, key, receipt or sheet cannot acknowledge a write', async () => {
  const entry = submission(first,null,fields(first),'same','pending');
  const receipt = {id:'same',sheetId:'sheet',receivedAt:new Date().toISOString()};
  const data = {savedTimeReceipt:receipt,workerDraftKey:'key',workers:roster.workers,timesheets:[{id:'sheet',shiftId:first.id}]};
  for (const patch of [{workerDraftKey:'wrong'},{workers:[{id:'other'}]},{timesheets:[]},
    {savedTimeReceipt:{...receipt,id:'other'}}]) {
    expect((await deliver(entry,async () => ({status:200,data:{...data,...patch}}),'key')).status).toBe('pending');
  }
});
