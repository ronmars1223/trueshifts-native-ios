import React from 'react';
import {act, render, screen, fireEvent} from '@testing-library/react-native';
import App from '../testSupport/StaffFixtureApp';

jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaProvider: View, SafeAreaView: View};
});
const tap = label => fireEvent.press(screen.getAllByLabelText(label)[0]);

test('Today expands instructions, switches demo states and resets offers', async () => {
  render(<App />);
  await act(async () => {});
  tap('Site instructions');
  expect(screen.getByText(/^Check in at the dispatch/)).toBeTruthy();
  for (const [mode, message] of [
    ['Loading', 'Loading shifts…'], ['Offline', 'You’re offline'],
    ['Error', 'Couldn’t load shifts'], ['Empty', 'No shifts on this date'],
  ]) {
    tap('Demo');
    tap(mode);
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByText('Harbour Logistics')).toBeNull();
  }
  tap('Show demo roster');
  tap('Tuesday, 22 December, 1 offer');
  tap('Accept shift');
  expect(await screen.findByText('Shift confirmed')).toBeTruthy();
  tap('Demo');
  tap('Roster');
  await act(async () => {});
  tap('Tuesday, 22 December, 1 offer');
  tap('Decline shift');
  tap('Confirm decline shift');
  await screen.findByText('Shift declined');
  expect(screen.getByText('No shifts on this date')).toBeTruthy();
});

test('accessible history, matching review details, one submission and account switching', async () => {
  render(<App />);
  await act(async () => {});
  tap('My profile');
  await screen.findByText('Shift performance');
  expect(screen.getByLabelText('Overall, 3.5 out of 5, 4 rated shifts')).toBeTruthy();
  expect(screen.getByLabelText('Last 30 days, 4.0 out of 5, 3 rated shifts')).toBeTruthy();
  for (const label of ['5 stars · Excellent','4 stars · Good','3 stars · Meets expectations',
    '2 stars · Needs improvement','1 star · Unsatisfactory']) {
    expect(screen.getByLabelText(label)).toBeTruthy();
    expect(screen.getByText(label.split(' · ')[1])).toBeTruthy();
  }
  tap('Raise a concern');
  expect(screen.getByLabelText('5 stars · Excellent')).toBeTruthy();
  const submit = screen.getByLabelText('Submit demo concern');
  expect(submit).toBeDisabled();
  fireEvent.changeText(screen.getByTestId('review-input'), 'Please check.');
  fireEvent.press(submit);
  await screen.findByText('Please check.');
  expect(screen.getAllByLabelText('Raise a concern')).toHaveLength(1);
  tap('Demo worker');
  tap('Sam Patel');
  await act(async () => {});
  await screen.findByText('Checked every pallet before dispatch.');
  expect(screen.queryByText('Please check.')).toBeNull();
  tap('Demo worker');
  tap('Sign out of demo');
  expect(screen.getByText('Signed out')).toBeTruthy();
  expect(screen.queryByText('Checked every pallet before dispatch.')).toBeNull();
});

test('week paging, overnight date and confirmed-only contact', async () => {
  render(<App />);
  await act(async () => {});
  tap('Next 7 days');
  expect(screen.getByText('Saturday, 26 December')).toBeTruthy();
  tap('Today');
  tap('Site instructions');
  expect(screen.getByLabelText('Call site contact')).toBeTruthy();
  tap('Sunday, 20 December, 1 shift');
  expect(screen.getByText(/Ends Monday, 21 December/)).toBeTruthy();
  tap('Shift views');
  tap('Offers');
  tap('Site instructions');
  expect(screen.queryByLabelText('Call site contact')).toBeNull();
  expect(screen.getByLabelText('Get directions')).toBeTruthy();
});

test('review and cancel a decline, then accept one offer and decline the other', async () => {
  render(<App />);
  await act(async () => {});
  tap('Shift views');
  tap('Offers');
  tap('Decline shift');
  tap('Cancel');
  expect(screen.getAllByLabelText('Accept shift')).toHaveLength(2);
  tap('Accept shift');
  await screen.findByText('Shift confirmed');
  expect(screen.getByText('Northline Events · 22 Dec 2026 · 11:00 – 16:00')).toBeTruthy();
  expect(screen.getAllByLabelText('Accept shift')).toHaveLength(1);
  tap('Decline shift');
  tap('Confirm decline shift');
  await screen.findByText('No offers awaiting a reply');
  expect(screen.getByText('Harbour Logistics · 24 Dec 2026 · 09:00 – 15:00')).toBeTruthy();
  tap('Shift views');
  tap('Upcoming');
  expect(screen.getByText('11:00 – 16:00')).toBeTruthy();
  expect(screen.queryByText('09:00 – 15:00')).toBeNull();
});

test('a filled offer refreshes and a cancelled offer leaves no buttons', async () => {
  render(<App />);
  await act(async () => {});
  tap('Demo');
  tap('Fill next offer elsewhere');
  tap('Accept shift');
  await screen.findByText(/This shift changed/);
  expect(screen.queryByText('Shift confirmed')).toBeNull();
  expect(screen.getAllByLabelText('Accept shift')).toHaveLength(1);
  tap('Demo');
  tap('Cancel next offer');
  await screen.findByText('Shift cancelled');
  expect(screen.queryByLabelText('Accept shift')).toBeNull();
  expect(screen.queryByLabelText('Decline shift')).toBeNull();
  tap('Shift views');
  tap('Changes');
  expect(screen.getByText('Offer filled elsewhere')).toBeTruthy();
  expect(screen.getByText('Shift cancelled')).toBeTruthy();
});

test('swap and open work forms validate input and respect worker changes', async () => {
  render(<App />);
  await act(async () => {});
  tap('Shift views');
  tap('Swaps');
  tap('Request swap');
  expect(screen.getByLabelText('Confirm request swap')).toBeDisabled();
  fireEvent.changeText(screen.getByLabelText('Reason for the agency'),'Appointment');
  tap('Confirm request swap');
  await screen.findByText('Swap awaiting agency review');
  tap('Withdraw swap request');
  tap('Confirm withdraw swap request');
  await screen.findByText('Swap request withdrawn');
  tap('Shift views');
  tap('Open work');
  tap('Request shift');
  fireEvent.changeText(screen.getByLabelText('Note for the agency (optional)'),'Available');
  tap('Confirm request shift');
  await screen.findByText('Sent for review');
  tap('Demo');
  tap('Alex Chen');
  await act(async () => {});
  tap('Shift views');
  tap('Open work');
  expect(screen.getByText('No available shifts right now')).toBeTruthy();
  expect(screen.queryByText('Sent for review')).toBeNull();
  tap('Shift views');
  tap('Swaps');
  expect(screen.queryByLabelText('Accept swap')).toBeNull();
});

test('Inbox stays open across worker changes and hides prior drafts and reassigned rooms', async () => {
  render(<App />);
  await act(async () => {});
  const job = 'Job 2701 · Harbour Logistics';
  tap('Inbox');
  tap('Chats');
  tap('Start job chat');
  tap(job + ' · 2 crew');
  fireEvent.changeText(screen.getByLabelText('Message'),'At dispatch');
  tap('Send');
  await screen.findByLabelText(job);
  tap(job);
  fireEvent.changeText(screen.getByLabelText('Message'),'My private draft');
  tap('Demo worker');
  tap('Sam Patel');
  await act(async () => {});
  tap('Chats');
  tap(job);
  expect(screen.getByText('At dispatch')).toBeTruthy();
  expect(screen.queryByDisplayValue('My private draft')).toBeNull();
  await screen.findByText('At dispatch');
  tap('Demo worker');
  tap('Replace Sam with Alex');
  await screen.findByLabelText('Start job chat');
  expect(screen.queryByLabelText(job)).toBeNull();
  expect(screen.queryByText('At dispatch')).toBeNull();
  tap('Demo worker');
  tap('Alex Chen');
  await act(async () => {});
  tap('Chats');
  expect(screen.queryByLabelText(job)).toBeNull();
  tap('Start job chat');
  tap(job + ' · 2 crew');
  expect(screen.queryByText('At dispatch')).toBeNull();
  tap('Demo worker');
  tap('Sign out of demo');
  await screen.findByText('Signed out');
  expect(screen.queryByLabelText('Message')).toBeNull();
});
