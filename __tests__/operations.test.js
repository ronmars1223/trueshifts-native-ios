import {arrivalRequest,personalWeek,estimate,schedule} from '../src/shared/operations';
import {createRosterStore} from '../src/pages/Shifts/rosterStore';
import {rosterDemo} from '../src/demo/rosterDemo';
import {roster} from '../src/pages/Shifts/roster';
import {attendance} from '../src/pages/Hours/hours';

const data = () => JSON.parse(JSON.stringify(roster));
const choice = {state:'late',minutes:30};
const sample = () => {
  const d = data();
  d.shifts[0].canReportArrival = true;
  return d;
};
test('strict worker flag, status and allowlisted minutes, no GPS or worker identifier',() => {
  const d = sample(), job = d.shifts[0];
  expect(arrivalRequest(d,job,choice)).toEqual({path:'/api/shifts/s1/arrival-update',
    body:{state:'late',minutes:30,revision:1,priorAt:''}});
  expect(arrivalRequest(d,job,{state:'late'}).body).not.toHaveProperty('minutes');
  expect(arrivalRequest(d,job,{state:'late',minutes:7})).toBeNull();
  for (const patch of [{canReportArrival:'true'},{canReportArrival:undefined},{workerId:'other'},
    {status:'offered'},{checkedInAt:'now'},{ended:true},{checkedOutAt:'now'}]) {
    const copy = sample();
    expect(arrivalRequest(copy,Object.assign(copy.shifts[0],patch),choice)).toBeNull();
  }
});
test('two clients, late, clear, prior timestamp and check-in remove travel',async () => {
  const demo = rosterDemo(roster.workers[0]);
  const job = i => demo.store.get().data.shifts[i];
  demo.attendance({});
  expect(job(1).canReportArrival).toBe(false);
  await demo.store.submit(job(0),'arrival-update',{state:'travelling'});
  expect(job(0).checkedInAt).toBeFalsy();
  const stale = job(0);
  expect(arrivalRequest(demo.store.get().data,job(0),choice).body.priorAt).toBe(stale.arrivalUpdate.at);
  await demo.store.submit(stale,'arrival-update',choice);
  await demo.store.submit(stale,'arrival-update',{state:'clear'});
  expect(job(0).arrivalUpdate.eta).toBe('2026-12-18T17:00:00.000Z');
  expect(job(1).arrivalUpdate).toBeUndefined();
  await demo.store.submit(job(0),'arrival-update',{state:'clear'});
  expect(job(0).arrivalUpdate).toBeUndefined();
  await demo.store.submit(job(0),'arrival-update',choice);
  demo.attendance({s1:{checkedInAt:'now'}});
  expect(job(0).canReportArrival).toBe(false);
  expect(job(0).arrivalUpdate).toBeUndefined();
});
test('slow response, conflict on reassignment, no duplicate or automatic replay',async () => {
  const d = sample();
  let release;
  const send = jest.fn().mockImplementationOnce(() => new Promise(resolve => {release=resolve;}))
    .mockResolvedValue({status:200,data:{...d,shifts:[]}});
  const store = createRosterStore(d,send);
  const first = store.submit(d.shifts[0],'arrival-update',choice);
  await store.submit(d.shifts[0],'arrival-update',choice);
  expect(send).toHaveBeenCalledTimes(1);
  release({status:409});
  await first;
  expect(send.mock.calls[1]).toEqual(['GET','/api/workspace']);
  expect(store.get().data.shifts).toEqual([]);
  expect(store.get().notice).toMatch(/changed/);
});
test('transport failure only reads the latest state',async () => {
  const d=sample();
  const send=jest.fn().mockRejectedValueOnce(Error()).mockResolvedValue({status:200,data:d});
  const store=createRosterStore(d,send);
  await store.submit(d.shifts[0],'arrival-update',choice);
  expect(send.mock.calls.map(c => c[0])).toEqual(['POST','GET']);
  expect(store.get().notice).toMatch(/try again/);
  expect(store.get().retry).toEqual({id:'s1',state:'late'});
});
test('seven dates, end boundary, overnight, checked-out work and DST',() => {
  const d = data();
  const j = d.shifts[0];
  d.shifts = ['2026-12-18','2026-12-19','2026-12-25','2026-12-26'].map((date,id) => ({...j,id,date}));
  d.shifts.push({...j,checkedOutAt:'now'},{...j,ended:true},{...j,status:'offered'},{...j,workerId:'other'});
  expect(personalWeek(d).map(r => r.job.id)).toEqual([1,2]);
  expect(schedule({...j,date:'2026-09-26',start:'22:00',end:'06:00',timeZone:'Pacific/Auckland'}).minutes).toBe(420);
});
test('single and split rates, each rounded before summing, no partial totals',() => {
  const row = (id,minutes) => ({job:{id},minutes});
  const rows = [row('x',180),row('y',120)];
  expect(estimate(rows,{x:{rate:'25',unpaid:'15'},y:{rate:'30'}},true)).toEqual({paid:285,cents:12875});
  expect(estimate([row('x',480)],{all:{rate:'25',unpaid:'30'}},false).cents).toBe(18750);
  expect(estimate([row('x',1),row('y',1)],{x:{rate:'1'},y:{rate:'1'}},true).cents).toBe(4);
  for (const v of [{rate:''},{rate:'0'},{rate:'3.121'},{rate:'2',unpaid:'121'},{rate:'4',unpaid:'-3'}])
    expect(estimate(rows,{x:{rate:'30'},y:v},true)).toBeNull();
});
test('issued gear blocks acceptance and the check-in checklist requires all items',async () => {
  const demo=rosterDemo(roster.workers[0]);
  await demo.simulate('Require vest for offer');
  const offer = () => demo.store.get().data.shifts.find(j => j.id === 's4');
  await demo.store.submit(offer(),'accept');
  expect(offer().status).toBe('offered');
  await demo.receive();
  await demo.store.submit(offer(),'accept');
  const job={...offer(),canCheckIn:true};
  expect(attendance(job,'check-in','w1')).toBeNull();
  expect(attendance(job,'check-in','w1',['vest']).body.equipmentItems).toEqual(['vest']);
});
