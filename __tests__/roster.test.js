import {roster, jobs, command, upcoming, directions, addDays, week, shiftTime} from '../src/pages/Shifts/roster';

import {createRosterStore} from '../src/pages/Shifts/rosterStore';
import {rosterDemo} from '../src/demo/rosterDemo';

test('two jobs stay ordered on their local day, overnight ends the next day', () => {
  expect(week).toHaveLength(7);
  expect(jobs(roster,week[0]).map(s => s.clientId)).toEqual(['c1','c2']);
  expect(shiftTime(jobs(roster,week[1])[0])).toBe('22:00 – 06:00 (+1 day)');
  expect(jobs({...roster,workers: [{id:'other'}]}, week[0])).toEqual([]);
});
test('stale, ended and cancelled offers cannot be actioned or replayed', () => {
  const [offer] = jobs(roster, week[3]);
  expect(command(roster, {...offer, offerId:'old'}, 'accept')).toBeNull();
  expect(command(roster, offer, 'accept').body.offerId).toBe(offer.offerId);
  for (const patch of [{ended:true}, {status:'cancelled'}, {status:'confirmed'}, {workerId:'other'}]) {
    const item = {...offer, ...patch};
    expect(command({...roster,shifts:[item]}, item, 'decline')).toBeNull();
  }
});

const offers = data => upcoming(data, 'offered');
const demo = () => rosterDemo(roster.workers[0]);

test('overnight and month changes use worksite dates even across new year', () => {
  const night = jobs(roster,week[1])[0];
  expect(jobs(roster,week[2])).not.toContain(night);
  expect(addDays('2026-12-31',1)).toBe('2027-01-01');
  expect(addDays('2027-01-03',-7)).toBe('2026-12-27');
  expect(jobs({...roster,shifts:[{...night,status:'completed'}]},night.date)).toHaveLength(1);
});

test.each(['ios','android'])('directions prefer the pin, validate coordinates and encode the fallback on %s', platform => {
  const [job] = roster.shifts;
  const link = patch => directions({...job,...patch}, roster.clients[0], platform)?.url;
  expect(link({})).toContain(platform === 'ios' ? 'maps.apple.com' : 'google.com/maps');
  expect(link({})).toContain(encodeURIComponent(job.mapTarget));
  expect(link({mapTarget:'91,-200',location:'10 A & B'})).toContain('10%20A%20%26%20B%2C%20New%20Zealand');
  expect(link({mapTarget:'place:Example_10'})).toContain('destination_place_id=Example_10');
  expect(link({mapTarget:'javascript:bad',location:''})).toBeUndefined();
  expect(link({ended:true})).toBeUndefined();
});

test('separate offer IDs accept and decline only the intended assignment', async () => {
  const {store} = demo();
  const first = offers(store.get().data)[0];
  await store.submit(first, 'accept');
  expect(upcoming(store.get().data, 'confirmed').some(s => s.id === first.id)).toBe(true);
  const [second] = offers(store.get().data);
  expect(second.id).not.toBe(first.id);
  await store.submit(second, 'decline');
  expect(offers(store.get().data)).toEqual([]);
  expect(store.get().data.shifts.some(s => s.id === second.id)).toBe(false);
});

test('a stale offer refreshes exactly once and never reports success or replays a write', async () => {
  const [first] = offers(roster);
  const updated = {...roster,shifts:roster.shifts.filter(s => s !== first)};
  const send = jest.fn().mockResolvedValueOnce({status:409}).mockResolvedValueOnce({status:200,data:updated});
  const store = createRosterStore(roster,send);
  await Promise.all([store.submit(first,'accept'),store.submit(first,'decline')]);
  await store.submit(first,'accept');
  expect(send.mock.calls).toEqual([['POST','/api/shifts/s4/accept',{offerId:'demo-offer',workerId:'w1'}],
    ['GET','/api/workspace']]);
  expect(store.get().notice).toContain('Roster refreshed');
  expect(store.get().data).toBe(updated);
});

test('uncertain response followed by failed refresh hides old actions', async () => {
  const send = jest.fn().mockRejectedValue(Error('offline'));
  const store = createRosterStore(roster,send);
  await store.submit(offers(roster)[0],'accept');
  expect(send).toHaveBeenCalledTimes(2);
  expect(store.get().data).toBeNull();
});

test('cancellation removes both actions, preserves another client and records a change', async () => {
  const {store,simulate} = demo();
  const [first, second] = offers(store.get().data);
  await simulate('Cancel next offer');
  await store.submit(first, 'accept');
  expect(offers(store.get().data)).toEqual([second]);
  expect(store.get().data.inbox[0]).toMatchObject({title:'Shift cancelled',entity:first.id});
  await simulate('Change next shift');
  expect(jobs(store.get().data,week[0]).map(s => s.start)).toEqual(['07:00','17:30']);
});

test('open work sends current publication, request ID and explicit cover consent', async () => {
  const {store} = demo();
  const snapshot = () => store.get().data;
  const posting = () => snapshot().openWork[0];
  expect(command(snapshot(),posting(),'open-work/request',' Interested ')).toEqual({
    path:'/api/shifts/s7/open-work/request',
    body:{workerId:'w1',publicationId:'post-1',acceptCover:false,note:'Interested'},
  });
  await store.submit(posting(),'open-work/request');
  expect(posting().canWithdraw).toBe(true);
  expect(command(snapshot(),posting(),'open-work/withdraw').body.requestId).toBe(posting().request.id);
  await store.submit(posting(),'open-work/withdraw');
  expect(posting().canRequest).toBe(true);
  const cover = snapshot().openWork[1];
  expect(command(snapshot(),cover,'open-work/request').body.acceptCover).toBe(true);
  await store.submit(cover,'open-work/request');
  expect(upcoming(snapshot(),'confirmed').some(s => s.id === cover.shiftId)).toBe(true);
});

test('swap request and withdrawal preserve original worker and use latest revision and swap ID', async () => {
  const {store} = demo();
  const job = () => store.get().data.shifts[0];
  const original = job();
  expect(command(store.get().data,original,'swap-request','   ')).toBeNull();
  await store.submit(original,'swap-request','  Appointment  ');
  expect(job().workerId).toBe('w1');
  expect(command(store.get().data,job(),'swap-withdraw').body)
    .toEqual({workerId:'w1',revision:original.revision+1,swapId:job().swap.id});
  await store.submit(job(),'swap-withdraw');
  expect(job().swap).toBeUndefined();
  expect(job().status).toBe('confirmed');
});

test.each(['swap-accept','swap-decline'])('%s uses invitation revision and consumes the invitation',async action => {
  const {store} = demo();
  const before = store.get().data;
  const [invite] = before.swaps;
  expect(command(before,invite,action).body).toEqual({workerId:'w1',swapId:invite.swapId,revision:invite.revision});
  await store.submit(invite,action);
  expect(store.get().data.swaps).toHaveLength(0);
  expect(store.get().data.shifts.some(s => s.id === invite.id)).toBe(action === 'swap-accept');
});

test('session switch discards pending roster and mismatched projections', async () => {
  const other = rosterDemo({id:'w2',name:'Sam'}).store.get().data;
  const store = createRosterStore(roster,async () => ({status:200,data:other}));
  await store.refresh();
  expect(store.get().data).toBeNull();
  const pending = store.refresh();
  store.clear();
  await pending;
  expect(store.get().data).toBeNull();
  expect(other.shifts.concat(other.openWork,other.swaps,other.inbox)).toEqual([]);
});
