import React from 'react';
import {fireEvent,render,screen} from '@testing-library/react-native';
import * as Keychain from 'react-native-keychain';
import {hourVault} from '../src/services/hourVault';
import {BookingScanner} from '../src/pages/Hours/BookingScanner';
import {Theme,theme} from '../src/components/ui';
import {roster} from '../src/pages/Shifts/roster';

test('protected drafts are scoped to workspace and worker and a swapped record fails closed',async () => {
  const store = new Map();
  Keychain.getGenericPassword.mockImplementation(async ({service}) => store.get(service) || false);
  Keychain.setGenericPassword.mockImplementation(async (user,password,{service}) => {
    store.set(service,{password});
    return true;
  });
  const a = hourVault(JSON.stringify(['a','w1']));
  const b = hourVault(JSON.stringify(['a','w2']));
  const c = hourVault(JSON.stringify(['b','w1']));
  await a.write('device',{draft:7});
  expect(await a.read('device',null)).toEqual({draft:7});
  expect(await b.read('device',null)).toBeNull();
  expect(await c.read('device',null)).toBeNull();
  Keychain.getGenericPassword.mockResolvedValueOnce([...store.values()][0]);
  await expect(b.read('device',null)).rejects.toThrow('Wrong account');
});

test('unavailable camera gives a manual fallback without triggering attendance',async () => {
  const choose = jest.fn();
  const jobs = [{...roster.shifts[0],canCheckIn:true}];
  render(<Theme.Provider value={theme(false)}>
    <BookingScanner jobs={jobs} choose={choose} cancel={() => {}} />
  </Theme.Provider>);
  fireEvent.press(screen.getByLabelText('Open camera'));
  await screen.findByText(/Camera unavailable/);
  fireEvent.press(screen.getByLabelText('Use demo QR'));
  expect(choose).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Review job 2701 · Forklift Operator'));
  expect(choose).toHaveBeenCalledWith(jobs[0]);
});
