import {createDemo} from '../src/demo/demo';
import {createInbox,roomKey,jobKey,chatPath,readPath,unread} from '../src/pages/Inbox/inbox';
import {alertRegistration} from '../src/services/staffAlerts';

function setup() {
  const {mail} = createDemo();
  const send = jest.fn(mail.session('w1'));
  const a = createInbox(mail.snapshot('w1'),send);
  const key = a.get().data.chatJobs[0].key;
  return {mail,send,a,key};
}
test('job audiences come only from server choices, with separate read positions',async () => {
  const {mail,a,key,send} = setup();
  a.open(jobKey(key));
  a.edit('First message');
  await a.submit();
  expect(send).toHaveBeenCalledWith('POST',chatPath,{job:key,message:'First message'});
  const room = mail.snapshot('w2').conversations.find(r => r.title.startsWith('Job '));
  expect(room.unread).toBe(1);
  expect(mail.snapshot('w1').conversations.find(r => r.id === room.id).unread).toBe(0);
  expect(mail.snapshot('w3').chatJobs).toEqual([]);
  const other = mail.session('w3');
  for (const body of [{job:key},{room:room.id}]) {
    expect((await other('POST',chatPath,{...body,message:'No'})).status).toBe(403);
  }
  const reply = jest.fn(mail.session('w2'));
  const b = createInbox(mail.snapshot('w2'),reply);
  b.open(roomKey(room.id));
  await b.poll();
  expect(reply).toHaveBeenLastCalledWith('POST',chatPath,{poll:true});
  b.rendered(room.id,room.count);
  b.edit('Keep this draft');
  mail.reply('w2',room.id);
  await b.poll();
  expect(reply).toHaveBeenLastCalledWith('POST',chatPath,{poll:true,room:room.id,seen:1});
  expect(b.get().data.conversations.find(r => r.id === room.id).unread).toBe(1);
  expect(b.get().draft).toBe('Keep this draft');
  await b.submit();
  expect(reply).toHaveBeenLastCalledWith('POST',chatPath,{room:room.id,message:'Keep this draft'});
  await a.poll();
  expect(a.get().data.conversations.find(r => r.id === room.id).unread).toBe(2);
});

test('old room closes on crew conflict, replacement has no access to history',async () => {
  const {mail,a,key,send} = setup();
  a.open(jobKey(key)); a.edit('old'); await a.submit();
  const room = a.get().data.conversations.find(r => r.title.startsWith('Job '));
  a.open(roomKey(room.id)); a.edit('never send this');
  mail.reassign();
  await a.submit();
  expect(send).toHaveBeenLastCalledWith('GET','/api/workspace');
  expect(a.get().draft).toBe('');
  expect(a.get().data.conversations.find(r => r.id === room.id).closed).toBe(true);
  expect(mail.snapshot('w2').conversations.some(r => r.id === room.id)).toBe(false);
  expect(mail.snapshot('w3').conversations).toEqual([]);
  await mail.session('w3')('POST',chatPath,{job:key,message:'fresh'});
  expect(mail.snapshot('w3').conversations[0].posts.map(p => p.message)).toEqual(['fresh']);
});

test('direct agency messages never enter group history',async () => {
  const {mail,a,send} = setup();
  a.open('agency'); a.edit('direct'); await a.submit();
  expect(send).toHaveBeenCalledWith('POST',chatPath,{message:'direct'});
  expect(JSON.stringify(mail.snapshot('w2'))).not.toContain('direct');
});

test('mark all read does not acknowledge announcements or touch other workers',async () => {
  const {mail,a} = setup();
  const before = unread(mail.snapshot('w2'));
  await a.mark(a.get().data.inbox.map(n => n.id));
  expect(unread(mail.snapshot('w2'))).toBe(before);
  expect(a.get().data.inbox[0].action).toBe(true);
  expect((await mail.session('w1')('POST',readPath,{ids:['news'],confirmed:true})).status).toBe(409);
  await a.mark(['news'],'opened'); await a.mark(['news'],'confirmed');
  expect(a.get().data.inbox[0].acknowledgedAt).toBeTruthy();
});

test('a failed message stays editable and polling cannot replay it',async () => {
  const {a,send} = setup();
  a.open('agency'); a.edit('Draft');
  send.mockRejectedValueOnce(Error('lost reply'));
  await Promise.all([a.submit(),a.submit()]);
  await a.poll();
  expect(send.mock.calls.filter(c => c[2]?.message)).toHaveLength(1);
  expect(a.get().draft).toBe('Draft');
});

test('late responses after sign-out cannot repopulate the next session',async () => {
  const {a,send,mail} = setup();
  let end;
  send.mockImplementationOnce(() => new Promise(resolve => {end=resolve;}));
  a.open('agency'); a.edit('Private');
  const pending = a.poll(); a.clear();
  end({status:200,data:mail.snapshot('w1')});
  await pending;
  expect(a.get()).toMatchObject({data:null,draft:'',target:''});
});

function alerts() {
  const native = {disable:jest.fn(),permission:jest.fn(async () => true),token:jest.fn(async () => 'device'),bind:jest.fn()};
  const server = {replace:jest.fn(async () => 'first'),revoke:jest.fn()};
  const session = {verifyWorker:jest.fn(async () => true),currentWorkspace:jest.fn(async () => 'current')};
  return {native,server,session,client:alertRegistration(native,server,session,'apns')};
}
test('permission denial never registers, tap rechecks session before reading',async () => {
  const {native,server,session,client} = alerts();
  native.permission.mockResolvedValue(false);
  expect(await client.refresh()).toBe(false);
  expect(server.replace).not.toHaveBeenCalled();
  expect(await client.open()).toBe('current');
  session.verifyWorker.mockResolvedValue(false);
  expect(await client.open()).toBeNull();
  expect(session.currentWorkspace).toHaveBeenCalledTimes(1);
});
test('rotation replaces this registration, revocation disables and detaches',async () => {
  const {native,server,session,client} = alerts();
  await client.refresh();
  native.token.mockResolvedValue('rotated');
  server.replace.mockResolvedValue('next');
  await client.refresh();
  expect(server.replace).toHaveBeenLastCalledWith({provider:'apns',token:'rotated',previous:'first'});
  session.verifyWorker.mockResolvedValue(false);
  await client.refresh();
  expect(native.disable).toHaveBeenCalled();
  expect(server.revoke).toHaveBeenCalledWith('next');
});
test('registration finishing after sign-out is revoked immediately',async () => {
  const {native,server,client} = alerts();
  server.replace.mockImplementation(async () => {await client.stop(); return 'stale';});
  expect(await client.refresh()).toBe(false);
  expect(server.revoke).toHaveBeenCalledWith('stale');
  expect(native.bind).not.toHaveBeenCalled();
});
