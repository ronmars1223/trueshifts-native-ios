import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react-native';
import App from '../App';

jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaProvider: View, SafeAreaView: View};
});
const tap = label => fireEvent.press(screen.getAllByLabelText(label)[0]);

test('Today expands instructions, switches demo states and resets offers', () => {
  render(<App />);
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
  tap('Tuesday, 22 December, 1 shift');
  tap('Accept demo offer');
  expect(screen.getByText('Demo offer accepted')).toBeTruthy();
  tap('Demo');
  tap('Roster');
  tap('Tuesday, 22 December, 1 shift');
  tap('Decline demo offer');
  expect(screen.getByText('No shifts on this date')).toBeTruthy();
});

test('accessible history, matching review details, one submission and account switching', async () => {
  render(<App />);
  tap('My profile');
  await screen.findByText('Shift performance');
  expect(screen.getByLabelText('Overall, 3.5 out of 5, 4 rated shifts')).toBeTruthy();
  expect(screen.getByLabelText('Last 30 days, 4.0 out of 5, 3 rated shifts')).toBeTruthy();
  for (const label of ['5 stars · Excellent','4 stars · Good','3 stars · Meets expectations',
    '2 stars · Needs improvement','1 star · Unsatisfactory']) {
    expect(screen.getByLabelText(label)).toBeTruthy();
    expect(screen.getByText(label)).toBeTruthy();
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
  await screen.findByText('Checked every pallet before dispatch.');
  expect(screen.queryByText('Please check.')).toBeNull();
  tap('Demo worker');
  tap('Sign out of demo');
  expect(screen.getByText('Signed out')).toBeTruthy();
  expect(screen.queryByText('Checked every pallet before dispatch.')).toBeNull();
});
