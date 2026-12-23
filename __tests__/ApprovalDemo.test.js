import React from 'react';
import {AppState,Linking} from 'react-native';
import {render,screen,fireEvent,act} from '@testing-library/react-native';
import App from '../testSupport/StaffFixtureApp';
import {workerBackupUrl} from '../src/pages/WebBackup/workerBackup';
import {checkDemoReturn,backupAddress} from '../src/pages/WebBackup/BackupSheet';
import {reviewDemo} from '../src/demo/reviewDemo';
import {checkEntry, newEntry} from '../src/pages/InternalHours/internalTime';
import {expenseCents} from '../src/pages/Expenses/expenseClaim';
import {placements} from '../src/shared/placements';
import {trainingConflict} from '../src/pages/Training/trainingConflict';
import {sharePreview} from '../src/pages/Experience/sharePreview';
import {roster} from '../src/pages/Shifts/roster';

jest.mock('react-native-safe-area-context',()=>{
  const {View}=require('react-native');
  return {SafeAreaProvider:View,SafeAreaView:View};
});
afterEach(()=>jest.restoreAllMocks());
const tap = name=>fireEvent.press(screen.getAllByLabelText(name)[0]);
const fill = (name,value)=>fireEvent.changeText(screen.getAllByLabelText(name)[0],value);
const settle = ()=>act(async()=>{});
async function start() {
  render(<App/>);
  await settle();
  expect(screen.getByText(/True Shifts Demo/)).toBeTruthy();
}
function more(page) {
  tap('More');
  tap(page);
}
test('onboarding requires evidence, supports corrections and keeps approvals on navigation',async()=>{
  await start();
  more('Onboarding');
  fill('Home city','Wellington');
  tap('Save details');
  expect(screen.getByText('Saved in demo')).toBeTruthy();
  tap('Attach Sample ID front.jpg');
  tap('I reviewed the sample evidence');
  expect(screen.getByLabelText('Submit identity check')).toBeDisabled();
  tap('Attach Sample ID back.jpg');
  tap('I reviewed the sample evidence');
  tap('Submit identity check');
  tap('Demo request changes');
  expect(screen.getByLabelText('Submit identity check')).toBeDisabled();
  tap('Attach Sample first aid.pdf');
  fireEvent.press(screen.getAllByLabelText('I reviewed the sample evidence')[1]);
  tap('Submit renewal');
  tap('Demo approve');
  tap('Back');
  more('Onboarding');
  expect(screen.getByText(/1\/4 approved/)).toBeTruthy();
  expect(screen.getByLabelText('Home city').props.value).toBe('Wellington');
  more('Experience');
  expect(screen.getByLabelText('First aid certificate')).toBeTruthy();
});
test('internal time calculates overnight work, rejects clashes and replaces a returned entry',async()=>{
  await start();
  more('Internal hours');
  fill('Start (HH:mm)','22:00');
  fill('Finish (HH:mm)','06:00');
  expect(screen.getByText('7h 45m paid · Overnight')).toBeTruthy();
  tap('Submit internal hours');
  tap('Demo request changes');
  tap('Correct hours');
  fill('Unpaid break (minutes)','30');
  tap('Resubmit hours');
  tap('Demo approve');
  expect(screen.getByText('7h 30m recorded')).toBeTruthy();
  tap('Previous week');
  expect(screen.getByText('0h 0m recorded')).toBeTruthy();
  tap('Next week');
  expect(screen.getByText('Approved')).toBeTruthy();
});
test('office time respects DST, breaks, existing entries and placement conflicts',()=>{
  const row = {...newEntry('2026-09-27'),start:'01:00',end:'04:00',pause:'0'};
  expect(checkEntry(row,[],roster).minutes).toBe(120);
  expect(checkEntry({...row,start:'02:30'},[],roster).error).toBeTruthy();
  expect(checkEntry({...row,pause:'120'},[],roster).error).toBeTruthy();
  expect(checkEntry(newEntry(roster.today),[],roster).error).toMatch(/overlaps/);
  expect(checkEntry(row,[{...row,id:1}],roster).error).toMatch(/overlaps/);
});
test('declining a training invitation clears the overlap and completion adds experience',async()=>{
  const scheduled = reviewDemo(roster.workers[0],roster.today).sessions;
  expect(trainingConflict(roster.shifts[3],scheduled)).toBe(scheduled[0]);
  expect(trainingConflict(roster.shifts[3],[{...scheduled[0],reply:'Unable to attend'}])).toBeUndefined();
  await start();
  tap('Tuesday, 22 December, 1 offer');
  tap('View training');
  tap('I cannot attend');
  tap('Send reply');
  tap('Back');
  expect(screen.queryByText(/Training overlap/)).toBeNull();
  more('Training');
  tap('I can attend');
  tap('Update reply');
  tap('Completed');
  more('Experience');
  expect(screen.getByLabelText('Loading bay induction')).toBeTruthy();
});
test('passport preview shares selected records only and revocation blocks access',async()=>{
  await start();
  more('Experience');
  fill('Who is this for?','Example recipient');
  tap('Manual handling');
  const consent = 'I agree to share my name and selected records with anyone who has this link.';
  tap(consent);
  tap('30 days');
  expect(screen.getByLabelText('Create demo link')).toBeDisabled();
  tap(consent);
  tap('Create demo link');
  tap('Preview shared records');
  expect(screen.getByText('Jamie Lee · Manual handling')).toBeTruthy();
  tap('Revoke link');
  expect(screen.queryByText('Jamie Lee · Manual handling')).toBeNull();
  expect(screen.getByText('Revoked')).toBeTruthy();
  expect(sharePreview({expires:'2026-12-19',records:['A']},'2026-12-19')).toEqual([]);
});
test('claim requires eligible work and evidence, shows reimbursement and clears on account switch',async()=>{
  expect(placements(roster).map(j=>j.id)).toEqual(['s1','s2','s3','s5']);
  expect(placements({...roster,shifts:roster.shifts.map(j=>({...j,supplierCovered:true}))})).toEqual([]);
  for (const amount of ['0','-1','1.123','1e2','100000.01']) expect(expenseCents(amount)).toBeNull();
  await start();
  more('Expenses');
  tap(/19 Dec 2026 · Northline Events/);
  fill('Receipt total (NZD)','23.10');
  fill('What was the expense for?','Parking');
  expect(screen.getByLabelText('Submit expense')).toBeDisabled();
  tap('Attach sample receipt.pdf');
  tap('Submit expense');
  expect(screen.getByText('Travel · $23.10')).toBeTruthy();
  tap('Demo approve');
  tap('Demo reimburse');
  expect(screen.getByText('Reimbursed')).toBeTruthy();
  tap('Back');
  tap('Demo');
  tap('Sam Patel');
  await settle();
  more('Expenses');
  expect(screen.getByText(/No eligible placements/)).toBeTruthy();
  expect(screen.queryByText('Parking')).toBeNull();
});
test('only the trusted test browser address is used, even after opening fails',async()=>{
  const origin = backupAddress.replace('/browser','');
  expect(workerBackupUrl(origin)).toBeNull();
  for (const suffix of ['#invite','?query','/login','.other.example','@example.com',' '])
    expect(workerBackupUrl(origin+suffix,'test')).toBeNull();
  const open = jest.spyOn(Linking,'openURL').mockRejectedValueOnce(Error('no browser'));
  await start();
  for (const mode of ['Startup','Update required','Offline','Error']) {
    tap('Demo');
    tap(mode);
    tap('Open web backup');
    expect(screen.getByText(backupAddress).props.selectable).toBe(true);
    tap('Back to demo');
  }
  expect(open).not.toHaveBeenCalled();
  tap('Open web backup');
  tap('Open Test Company in browser');
  await settle();
  expect(open).toHaveBeenCalledWith('https://ts-test-worker-170444147377.australia-southeast1.run.app/browser');
  expect(screen.getByText(/Couldn’t open the browser/)).toBeTruthy();
});
test('web return gates dismissal and retains unsent forms, sign-out forgets the agency',async()=>{
  jest.spyOn(Linking,'openURL').mockResolvedValue(true);
  await start();
  more('Expenses');
  fill('Receipt total (NZD)','5.25');
  tap('Back');
  tap('Open web backup');
  tap('Open Test Company in browser');
  await settle();
  expect(screen.queryByLabelText('Back to demo')).toBeNull();
  tap('Check demo and return');
  await settle();
  expect(screen.getByText(/Local demo records refreshed/)).toBeTruthy();
  tap('Back to demo');
  more('Expenses');
  expect(screen.getByLabelText('Receipt total (NZD)').props.value).toBe('5.25');
  tap('Profile');
  await settle();
  tap('Demo worker');
  tap('Sign out of demo');
  tap('Open web backup');
  expect(screen.queryByText(backupAddress)).toBeNull();
  tap('Test Company');
  expect(screen.getByText(backupAddress)).toBeTruthy();
});
test('browser return revalidates identity before reading private data and never writes',async()=>{
  const get = jest.fn(async()=>({status:200,data:roster}));
  const demo = {session:()=>get};
  const service = {store:{refresh:jest.fn(),get:()=>({data:roster})},attendance:jest.fn()};
  const vault = {read:jest.fn(async key=>key==='device'?{events:{},entries:{s1:{}}}:{sheets:{s1:1,s2:2}}),write:jest.fn()};
  await expect(checkDemoReturn({demo,worker:{id:'other'},service,vault})).rejects.toThrow();
  expect(vault.read).not.toHaveBeenCalled();
  expect(await checkDemoReturn({demo,worker:roster.workers[0],service,vault})).toEqual({s2:2});
  expect(get).toHaveBeenCalledWith('GET','/api/workspace');
  expect(service.store.refresh).toHaveBeenCalledTimes(1);
  expect(service.attendance).toHaveBeenCalledWith({},undefined);
  expect(vault.write).not.toHaveBeenCalled();
});

test('returning from the browser automatically refreshes demo records',async()=>{
  const listeners = new Set();
  jest.spyOn(AppState,'addEventListener').mockImplementation((name,handler)=>{
    if (name==='change') listeners.add(handler);
    return {remove:()=>listeners.delete(handler)};
  });
  jest.spyOn(Linking,'openURL').mockResolvedValue(true);
  await start();
  tap('Open web backup');
  tap('Open Test Company in browser');
  await act(async()=>{
    for (const state of ['background','active']) [...listeners].forEach(listener=>listener(state));
  });
  expect(screen.getByText(/Local demo records refreshed/)).toBeTruthy();
  tap('Back to demo');
  expect(screen.getByText('Harbour Logistics')).toBeTruthy();
});
