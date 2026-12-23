import React from 'react';
import {Linking} from 'react-native';
import {render, screen, fireEvent, waitFor} from '@testing-library/react-native';
import App from '../App';

jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaProvider:View, SafeAreaView:View};
});

const original = global.fetch;
const tap = label => fireEvent.press(screen.getByLabelText(label));
function roster(status = 'offered', secured = false) {
  return {ok:true, json:async () => ({
    access:{secured}, workspaceName:'Atlas Staffing', workers:[{id:'w1', name:'Jamie Morgan'}],
    shifts:[{id:'s5', role:'Warehouse Assistant', workerId:'w1', status, offerId:'sample',
      jobNumber:'000005', start:'07:00', end:'15:00', date:'2026-12-24'}],
  })};
}

beforeEach(() => { global.fetch = jest.fn(); });
afterEach(() => {global.fetch = original; jest.restoreAllMocks();});

test('test build opens only the clean worker browser route and never collects credentials', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  render(<App testBuild />);
  expect(screen.queryByLabelText('Password')).toBeNull();
  tap('Open web backup');
  await waitFor(() => expect(open).toHaveBeenCalledWith('https://ts-test-worker-170444147377.australia-southeast1.run.app/browser'));
  expect(fetch).not.toHaveBeenCalled();
});

test('local acceptance posts once, then refreshes from the worker API', async () => {
  fetch.mockResolvedValueOnce(roster()).mockResolvedValueOnce({ok:true}).mockResolvedValueOnce(roster('confirmed'));
  render(<App testBuild />);
  tap('Open local shifts');
  await screen.findByText('Warehouse Assistant');
  tap('Accept shift');
  await screen.findByText(/Confirmed · Job/);
  expect(fetch.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
    ['http://127.0.0.1:4179/api/workspace','GET'],
    ['http://127.0.0.1:4179/api/shifts/s5/accept','POST'],
    ['http://127.0.0.1:4179/api/workspace','GET'],
  ]);
  // React Native adds a timestamp to GET URLs with the fetch cache option.
  expect(fetch.mock.calls[0][1].cache).toBeUndefined();
  expect(fetch.mock.calls[0][1].headers["Cache-Control"]).toContain("no-store");
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({workerId:'w1',offerId:'sample'});
});

test('uncertain replies only re-read the schedule', async () => {
  fetch.mockResolvedValueOnce(roster()).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(roster('confirmed'));
  render(<App testBuild />);
  tap('Open local shifts');
  await screen.findByText('Warehouse Assistant');
  tap('Decline');
  await screen.findByText(/Could not confirm/);
  expect(fetch.mock.calls.map(([, o]) => o.method)).toEqual(['GET','POST','GET']);
});

test('refuses a protected workspace and leaves web backup available', async () => {
  fetch.mockResolvedValueOnce(roster('offered',true));
  render(<App testBuild />);
  tap('Open local shifts');
  await screen.findByText(/Cannot load the local demo/);
  expect(screen.queryByText('Jamie Morgan')).toBeNull();
  expect(screen.getByLabelText('Open web backup')).toBeTruthy();
});
