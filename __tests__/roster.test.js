import {roster, jobs, respond, week, shiftTime} from '../src/roster';

test('two jobs stay ordered on their local day, overnight ends the next day', () => {
  expect(week).toHaveLength(7);
  expect(jobs(roster,week[0]).map(s => s.clientId)).toEqual(['c1','c2']);
  expect(shiftTime(jobs(roster,week[1])[0])).toBe('22:00 – 06:00 (+1 day)');
  expect(jobs({...roster,workers: [{id:'other'}]}, week[0])).toEqual([]);
});
test('stale offers cannot be actioned or replayed', () => {
  const [offer] = jobs(roster,week[3]);
  expect(respond(roster, {...offer, offerId:'old'}, true)).toBe(roster);
  expect(jobs(respond(roster, offer, true),week[3])[0].status).toBe('confirmed');
  const declined = respond(roster, offer, false);
  expect(jobs(declined,week[3])).toEqual([]);
  expect(respond(declined,offer,true)).toBe(declined);
});
