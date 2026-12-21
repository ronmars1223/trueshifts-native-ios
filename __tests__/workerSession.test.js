import {createWorkerSession} from '../src/services/workerSession';
import {createProfile} from '../src/pages/Profile/performance';
import fixtures from '../src/demo/fixtures/performance.json';

// Fictional, post-verification adapter results. No live credentials or links.
function reply(workerId = 'w1', workspaceId = 'first') {
  return {
    status: 200,
    binding: {role: 'worker', workerId, workspaceId, expiresAtMs: Date.now() + 60000},
    data: {...fixtures.find(row => row.workers[0].id === workerId), access: {secured: true}},
  };
}
function adapter(id) {
  return {verify: jest.fn(async () => reply(id)), signOut: jest.fn(async () => true)};
}
function deferred() {
  let finish;
  const promise = new Promise(resolve => { finish = resolve; });
  return {finish, promise};
}

let session, profile, first;
beforeEach(() => {
  jest.useFakeTimers();
  profile = createProfile();
  session = createWorkerSession(profile.clear);
  first = adapter('w1');
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

test('switch clears Native 10 history and draft before the next worker is verified', async () => {
  await session.connect(first);
  await profile.connect('w1', async () => ({status: 200, data: await session.readWorkspace()}));
  profile.review('a1');
  profile.edit('First worker only');
  expect(profile.get().draft).toBe('First worker only');
  const late = deferred();
  first.verify.mockReturnValueOnce(late.promise);
  const read = session.readWorkspace();
  const next = session.connect(adapter('w2'));
  expect(session.get()).toEqual({status: 'checking', worker: null});
  expect(profile.get()).toMatchObject({snapshot: null, selection: null, draft: ''});
  expect(await next).toBe(true);
  late.finish(reply());
  expect(await read).toBeNull();
  expect((await session.readWorkspace()).workers[0].id).toBe('w2');
  expect(profile.get().snapshot).toBeNull();
});

test.each([200, 403])('late verification with status %i cannot change a new account', async status => {
  const late = deferred();
  first.verify.mockReturnValueOnce(late.promise);
  const pending = session.connect(first);
  await session.connect(adapter('w2'));
  late.finish({...reply(), status});
  expect(await pending).toBe(false);
  expect(session.get().worker.workerId).toBe('w2');
});

test.each([
  ['agency session', r => { r.binding.role = 'agency'; }],
  ['missing tenant', r => { r.binding.workspaceId = ''; }],
  ['unsecured demo', r => { r.data.access.secured = false; }],
  ['different worker', r => { r.binding.workerId = 'w2'; }],
  ['mixed workers', r => { r.data.workers = [{id: 'w1'}, {id: 'w2'}]; }],
  ['agency records', r => { r.data.workerAccess = {}; }],
  ['missing expiry', r => { delete r.binding.expiresAtMs; }],
  ['expired session', r => { r.binding.expiresAtMs = Date.now(); }],
])('rejects %s without exposing private data', async (_, change) => {
  const result = reply();
  change(result);
  first.verify.mockResolvedValueOnce(result);
  expect(await session.connect(first)).toBe(false);
  expect(session.get()).toEqual({status: 'signedOut', worker: null});
  expect(await session.readWorkspace()).toBeNull();
});

test('worker IDs reused in another workspace cannot pass a refresh', async () => {
  await session.connect(first);
  first.verify.mockResolvedValueOnce(reply('w1', 'second'));
  expect(await session.readWorkspace()).toBeNull();
  expect(session.get().status).toBe('signedOut');
});

test('background locks immediately and offline revalidation cannot restore data', async () => {
  await session.connect(first);
  session.suspend();
  expect(session.get()).toEqual({status: 'locked', worker: null});
  expect(await session.readWorkspace()).toBeNull();
  first.verify.mockRejectedValueOnce(Error('private provider details'));
  expect(await session.revalidate()).toBe(false);
  expect(session.get()).toEqual({status: 'unavailable', worker: null});
  expect(await session.revalidate()).toBe(true);
  expect(session.get().worker.workerId).toBe('w1');
});

test('expiry discards an in-flight response even if it returns a later expiry', async () => {
  await session.connect(first);
  const late = deferred();
  first.verify.mockReturnValueOnce(late.promise);
  const pending = session.readWorkspace();
  jest.advanceTimersByTime(60000);
  late.finish(reply());
  expect(await pending).toBeNull();
  expect(session.get()).toEqual({status: 'signedOut', worker: null});
  expect(await session.revalidate()).toBe(false);
});

test.each([401, 403, 410])('status %i ends access and prevents silent retry', async status => {
  await session.connect(first);
  first.verify.mockResolvedValueOnce({status});
  expect(await session.readWorkspace()).toBeNull();
  expect(session.get()).toEqual({status: 'signedOut', worker: null});
  expect(await session.revalidate()).toBe(false);
});

test('failed remote sign-out still clears locally and invalidates pending verification', async () => {
  await session.connect(first);
  const late = deferred();
  first.verify.mockReturnValueOnce(late.promise);
  const pending = session.revalidate();
  first.signOut.mockRejectedValueOnce(Error('offline'));
  const result = session.signOut();
  expect(session.get()).toEqual({status: 'signedOut', worker: null});
  late.finish(reply());
  expect(await result).toBe(false);
  expect(await pending).toBe(false);
  expect(await session.revalidate()).toBe(false);
});
