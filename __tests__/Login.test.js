import React from 'react';
import {AppState, NativeModules} from 'react-native';
import {act, render, screen, fireEvent} from '@testing-library/react-native';
import App from '../App';

jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaProvider:View, SafeAreaView:View};
});

// Fail if the signed-out app ever loads the staff fixture.
jest.mock('../src/demo/demo', () => { throw new Error('Loaded demo from the real app'); });

const field = label => screen.getByLabelText(label);
const tap = label => fireEvent.press(field(label));
const enter = (label, value) => fireEvent.changeText(field(label), value);
const fetchBefore = global.fetch;
const alertsBefore = NativeModules.StaffAlerts;

let appStateListener;

beforeEach(async () => {
  appStateListener = jest.spyOn(AppState, 'addEventListener');
  global.fetch = jest.fn();
  NativeModules.StaffAlerts = {disable:jest.fn(), takeTap:jest.fn(async () => true)};
  render(<App />);
  await act(async () => {});
});

afterEach(() => {
  global.fetch = fetchBefore;
  NativeModules.StaffAlerts = alertsBefore;
  jest.restoreAllMocks();
});

test('launch stays signed out even with a pending alert', () => {
  expect(screen.getByText('Staff sign in')).toBeTruthy();
  expect(NativeModules.StaffAlerts.disable).toHaveBeenCalled();
  expect(NativeModules.StaffAlerts.takeTap).not.toHaveBeenCalled();
  expect(screen.queryByText(/Demo|Harbour Logistics|My shifts/i)).toBeNull();
  expect(field('Password').props.secureTextEntry).toBe(true);
});

test('local checks and the keyboard submit never create a session or transmit credentials', () => {
  enter('Email address', 'invalid');
  tap('Sign in');
  expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
  enter('Email address', 'worker@example.invalid');
  tap('Sign in');
  expect(screen.getByText('Enter a password.')).toBeTruthy();
  enter('Password', 'fixture');
  tap('Show password');
  expect(field('Password').props.secureTextEntry).toBe(false);
  fireEvent(field('Password'), 'submitEditing');
  expect(screen.getByText('Mobile sign-in unavailable')).toBeTruthy();
  tap('Done');
  expect(field('Password').props.secureTextEntry).toBe(true);
  expect(field('Password').props.value).toBe('');
  expect(field('Email address').props.value).toBe('');
  expect(global.fetch).not.toHaveBeenCalled();
  expect(screen.queryByText('My shifts')).toBeNull();
});

test.each([['Forgot password?', 'Reset your password'], ['How to sign in on the web', 'Sign in on the web']])(
  '%s clears the password and shows agency guidance', (button, heading) => {
    enter('Password', 'fixture');
    tap(button);
    expect(screen.getByText(heading)).toBeTruthy();
    tap('Done');
    expect(field('Password').props.value).toBe('');
    expect(global.fetch).not.toHaveBeenCalled();
  },
);

test('backgrounding clears both fields and hides the password', () => {
  enter('Email address', 'worker@example.invalid');
  enter('Password', 'fixture');
  tap('Show password');
  act(() => {
    for (const [event, notify] of appStateListener.mock.calls) {
      if (event === 'change') notify('background');
    }
  });
  expect(field('Password').props.secureTextEntry).toBe(true);
  expect(field('Password').props.value).toBe('');
  expect(field('Email address').props.value).toBe('');
});
