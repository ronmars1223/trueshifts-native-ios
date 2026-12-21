import {createProfile, project, validConcern, ratingLabel, outcome} from '../src/pages/Profile/performance';
import {createDemo} from '../src/demo/demo';
import fixtures from '../src/demo/fixtures/performance.json';

const [jamie, sam, alex] = fixtures;
const get = '/api/workspace';
const post = '/api/ratings/concern';
const concern = {id: 'a1', concern: 'Please check.'};

test('30 dates include day 30 and exclude day 31. Excluded shifts remain readable', () => {
  const view = project(jamie, 'w1');
  expect(view.overall).toEqual({count: 4, mean: '3.5'});
  expect(view.recent).toEqual({count: 3, mean: '4.0'});
  expect(view.history.map(outcome)).toEqual([null, null, 'Excluded from averages', 'Rating retained', 'Under review']);
  expect(view.history[2].response).toContain('different shift');
  expect(project({...jamie, today: '2026-12-20'}, 'w1').recent).toEqual({count: 2, mean: '4.5'});
  expect(project(alex, 'w3').overall).toEqual({count: 0, mean: null});
});
test('one authenticated worker and only worker-visible fields', () => {
  expect(() => project(sam, 'w1')).toThrow();
  expect(() => project({...jamie, workers: [...jamie.workers, ...sam.workers]}, 'w1')).toThrow();
  const view = project({...jamie, performance: [
    {...jamie.performance[0], managementNotes: 'private', reviewer: 'private'},
    {...sam.performance[0], workerId: 'w2'},
  ]}, 'w1');
  expect(view.history).toEqual([jamie.performance[0]]);
  expect(JSON.stringify(view)).not.toContain('private');
});
test('browser labels on all five scores', () => {
  expect([5,4,3,2,1].map(ratingLabel)).toEqual(['5 stars · Excellent','4 stars · Good',
    '3 stars · Meets expectations','2 stars · Needs improvement','1 star · Unsatisfactory']);
});
test('concern limit is 600 UTF-16 units', () => {
  expect(validConcern('   ')).toBe(false);
  expect(validConcern('😀'.repeat(300))).toBe(true);
  expect(validConcern('😀'.repeat(300) + 'a')).toBe(false);
});
test('another worker cannot submit for Jamie and a submitted rating cannot be reopened', async () => {
  const demo = createDemo();
  const send = jest.fn(demo.session('w1'));
  expect((await demo.session('w2')('POST', post, concern)).status).toBe(404);
  const store = createProfile();
  await store.connect('w1', send);
  store.review('a1');
  store.edit('  Please check. ');
  await Promise.all([store.submit(), store.submit()]);
  expect(send.mock.calls).toEqual([['GET',get], ['POST',post,concern]]);
  expect((await send('POST', post, concern)).status).toBe(409);
  store.review('a1');
  expect(store.get().selection).toBeNull();
  expect(store.get().snapshot.overall.mean).toBe('3.5');
});
test.each([409, 'timeout'])('reconcile %s with a single read, never replay the POST', async code => {
  const session = createDemo().session('w1');
  const send = jest.fn(async (...args) => {
    const response = await session(...args);
    if (args[0] === 'GET') return response;
    if (code === 'timeout') throw Error('lost reply');
    return {status: code};
  });
  const store = createProfile();
  await store.connect('w1', send);
  store.review('a1');
  store.edit(concern.concern);
  await store.submit();
  expect(send.mock.calls).toEqual([['GET',get], ['POST',post,concern], ['GET',get]]);
  expect(outcome(store.get().snapshot.history[0])).toBe('Under review');
});
test('switching during a write and signing out during a read invalidate replies', async () => {
  const store = createProfile();
  const demo = createDemo();
  let finish;
  const wait = () => new Promise(resolve => {finish = resolve;});
  await store.connect('w1', method => method === 'POST' ? wait() : {status: 200, data: jamie});
  store.review('a1');
  store.edit('Private');
  const pending = store.submit();
  await store.connect('w2', demo.session('w2'));
  finish({status: 200, data: jamie});
  await pending;
  expect(store.get().snapshot.name).toBe('Sam Patel');
  expect(store.get().draft).toBe('');
  const read = store.connect('w1', wait);
  store.clear();
  finish({status: 200, data: jamie});
  await read;
  expect(store.get().snapshot).toBeNull();
});
test.each([401,403])('session %i clears selection, draft and history', async status => {
  const store = createProfile();
  await store.connect('w1', method => method === 'POST' ? {status} : {status: 200, data: jamie});
  store.review('a1');
  store.edit('Private draft');
  await store.submit();
  expect(store.get()).toMatchObject({snapshot: null, draft: '', selection: null, busy: false});
});
