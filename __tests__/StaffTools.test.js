import React from 'react';
import {render,fireEvent,screen,act} from '@testing-library/react-native';
import App from '../testSupport/StaffFixtureApp';
import {prepareForm} from '../src/pages/SiteActions/requiredForms';

jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaProvider:View,SafeAreaView:View};
});
jest.mock('../src/services/hourVault',() => ({
  receiptId:()=>'fictional-receipt',
  hourVault:() => ({read:async (_,v) => v,write:async () => {}}),
}));
const tap = text => fireEvent.press(screen.getAllByLabelText(text)[0]);
const fill = (name,value) => fireEvent.changeText(screen.getByLabelText(name),value);
async function open(name) {
  render(<App/>);
  await act(async () => {});
  tap('More');
  tap(name);
  await act(async () => {});
}

test('calculator loses rate on navigation and other workers cannot open Pay',async () => {
  await open('Weekly earnings');
  fill('Hourly rate ($)','24');
  expect(screen.getByText(/gross ·/)).toBeTruthy();
  tap('Back');
  tap('Weekly earnings');
  expect(screen.getByLabelText('Hourly rate ($)').props.value).toBe('');
  tap('Back');
  tap('Demo');
  tap('Alex Chen');
  await act(async () => {});
  tap('More');
  expect(screen.queryByLabelText('Pay')).toBeNull();
});
test('a payroll question blocks duplicates, unlocks after reply and keeps follow-ups',async () => {
  await open('Pay');
  fill('Your question','First question');
  tap('Send to payroll');
  expect(screen.queryByLabelText('Your question')).toBeNull();
  expect(screen.queryByLabelText('Follow-up')).toBeNull();
  tap('Demo payroll reply');
  fill('Follow-up','Second question');
  tap('Send follow-up');
  expect(screen.getByText(/Second question/)).toBeTruthy();
  expect(screen.getByText(/First question/)).toBeTruthy();
  expect(screen.queryByLabelText('Send follow-up')).toBeNull();
});
test('leave history records the decision and dates remain assigned',async () => {
  await open('Leave');
  expect(screen.getByText(/Keep these assignments/)).toBeTruthy();
  tap('Submit request');
  tap('Demo approve');
  expect(screen.getByText(/Annual holiday · approved/)).toBeTruthy();
  tap('Back');
  expect(screen.getByText('Harbour Logistics')).toBeTruthy();
});
test('availability automatically approves available time and allows withdrawal',async () => {
  await open('Availability');
  expect(screen.getByLabelText('Unavailable').props.accessibilityState.selected).toBe(true);
  tap('Available');
  tap('Submit availability');
  expect(screen.getByText(/Available · approved/)).toBeTruthy();
  tap('Withdraw request');
  expect(screen.getByText(/Available · cancelled/)).toBeTruthy();
});
test('required actions and document read gates',async () => {
  await open('Site actions');
  expect(screen.getByLabelText('Submit form')).toBeDisabled();
  tap('No');
  expect(screen.getByLabelText('Submit form')).toBeDisabled();
  fill('What needs attention? · Required','Replace torn vest');
  tap('Submit form');
  expect(screen.queryByLabelText('I have read this version')).toBeNull();
  tap('Open document');
  tap('I have read this version');
  tap('Open equipment');
  tap('Confirm equipment receipt');
  await act(async () => {});
  expect(screen.getByText('0 outstanding')).toBeTruthy();
});
test('interrupted delivery stays unconfirmed until an explicit retry',async () => {
  await open('Incident reports');
  await screen.findByText('Draft · Not submitted');
  fill('Brief title','Example hazard');
  fill('Site or location','Demo site');
  fill('What happened?','Example only');
  tap('Demo interrupt next reply');
  await act(async () => {tap('Send demo report');});
  await screen.findByText('Delivery unconfirmed');
  expect(screen.queryByLabelText('Brief title')).toBeNull();
  await act(async () => {tap('Retry report');});
  await screen.findByText('Demo receipt confirmed · No live report sent');
});
test('multi-choice, checkbox, date and signature on a returned form require valid answers',() => {
  const record = {id:'id',revision:3,status:'returned',schema:{fields:[
    {id:'list',type:'multi',required:true,options:['A','B']},
    {id:'accepted',type:'checkbox',required:true},
    {id:'decl',type:'signature',required:true},
    {id:'date',type:'date',required:true},
  ]}};
  const raw={list:['A'],accepted:true,decl:{name:'Worker',accepted:false},date:'2026-12-19'};
  expect(prepareForm(record,raw,'id').valid).toBe(false);
  raw.decl.accepted=true;
  expect(prepareForm(record,raw,'id').request.body.revision).toBe(3);
});
