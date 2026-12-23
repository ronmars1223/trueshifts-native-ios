import React from 'react';
import {AccessibilityInfo, Animated} from 'react-native';
import {act,fireEvent,render,screen} from '@testing-library/react-native';
import App from '../testSupport/StaffFixtureApp';
import {Theme,theme} from '../src/components/ui';
import {ShiftMenu} from '../src/pages/Shifts/ShiftMenu';

jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaProvider:View,SafeAreaView:View};
});
const tap = label => fireEvent.press(screen.getByLabelText(label));
const flush = () => act(async () => {});

test('open work chips and sheet narrow jobs without making a request', async () => {
  render(<App/>);
  await flush();
  tap('Shift views');
  tap('Open work');
  tap('This week');
  expect(screen.queryByText('Stock Controller')).toBeNull();
  expect(screen.getByLabelText('Accept cover')).toBeEnabled();
  tap('Nearby');
  expect(screen.queryByLabelText('Accept cover')).toBeNull();
  expect(screen.getByLabelText('Request shift')).toBeEnabled();
  tap('Filter');
  fireEvent.press(screen.getByRole('radio',{name:'Urgent cover'}));
  tap('Apply filter');
  expect(screen.queryByText('Stock Controller')).toBeNull();
  tap('Accept cover');
  expect(screen.getByLabelText('Confirm accept cover')).toBeEnabled();
  tap('Cancel');
  tap('All');
  expect(screen.getByLabelText('Request shift')).toBeEnabled();
  expect(screen.getByLabelText('Accept cover')).toBeEnabled();
});

test('inbox filters stage changes, dismiss safely and apply without marking notices read', async () => {
  render(<App/>);
  await flush();
  tap('Notifications');
  await flush();
  tap('All types');
  fireEvent.press(screen.getByRole('radio',{name:'Shifts'}));
  fireEvent(screen.getByRole('radio',{name:'Shifts'}),'requestClose');
  expect(screen.getByLabelText('Open Site briefing')).toBeEnabled();
  tap('All types');
  expect(screen.getByRole('radio',{name:'All types'}).props.accessibilityState.checked).toBe(true);
  fireEvent.press(screen.getByRole('radio',{name:'Shifts'}));
  tap('Apply filter');
  expect(screen.getByText('Shift confirmed')).toBeTruthy();
  expect(screen.queryByText('Site briefing')).toBeNull();
  expect(screen.getByText('Notices · 3')).toBeTruthy();
});

test('bottom tabs release video and retain draft only for the same worker', async () => {
  render(<App/>);
  await flush();
  tap('Inbox');
  tap('Chats');
  tap('Message agency');
  fireEvent.changeText(screen.getByLabelText('Message'),'Private unsent draft');
  tap('More');
  tap('How to use the app');
  tap('Offers, directions and check-in');
  tap('Play video');
  tap('Inbox');
  await flush();
  expect(screen.queryByTestId('lesson-video')).toBeNull();
  expect(screen.getByDisplayValue('Private unsent draft')).toBeTruthy();
  tap('Profile');
  await flush();
  tap('Demo worker');
  tap('Sam Patel');
  await flush();
  tap('Inbox');
  await flush();
  expect(screen.queryByDisplayValue('Private unsent draft')).toBeNull();
});

test('sheet and navigation skip animations when reduced motion is enabled', async () => {
  const timing = jest.spyOn(Animated,'timing');
  try {
    render(<App/>);
    await flush();
    tap('Shift views');
    fireEvent(screen.getByLabelText('Upcoming'),'pressIn');
    fireEvent(screen.getByLabelText('Upcoming'),'pressOut');
    tap('Upcoming');
    tap('More');
    tap('Availability');
    tap('Profile');
    await flush();
    expect(AccessibilityInfo.isReduceMotionEnabled).toHaveBeenCalled();
    expect(timing).not.toHaveBeenCalled();
  } finally {timing.mockRestore();}
});

test('the animated sheet navigates once after dismissal and ignores repeat taps', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValueOnce(false);
  let finish;
  const timing = jest.spyOn(Animated,'timing').mockImplementation((value,config) => ({
    start: callback => {
      if (config.toValue === 0 && config.duration === 280) finish = callback;
      else value.setValue(config.toValue);
    },
    stop: jest.fn(),
  }));
  try {
    render(<App/>);
    await flush();
    tap('More');
    tap('Availability');
    tap('Leave');
    expect(screen.queryByLabelText('Submit availability')).toBeNull();
    act(() => finish({finished:true}));
    expect(screen.getByLabelText('Submit availability')).toBeEnabled();
    const closing = timing.mock.calls.map(([,config]) => config).filter(config => config.toValue === 0);
    expect(closing.map(config => config.duration)).toEqual([200,280]);
  } finally { timing.mockRestore(); }
});

test('cards enter and chips ease their color and press scale when motion is allowed', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValueOnce(false);
  const timing = jest.spyOn(Animated,'timing').mockImplementation((value,config) => ({
    start: () => value.setValue(config.toValue), stop: jest.fn(),
  }));
  try {
    render(<App/>);
    await flush();
    const animations = () => timing.mock.calls.map(([,config]) => config);
    expect(animations()).toContainEqual(expect.objectContaining({toValue:1,duration:280,useNativeDriver:true}));
    timing.mockClear();
    tap('Shift views');
    const chip = screen.getByLabelText('Upcoming');
    fireEvent(chip,'pressIn');
    expect(animations()).toContainEqual(expect.objectContaining({toValue:0.97,useNativeDriver:true}));
    expect(animations()).toContainEqual(expect.objectContaining({duration:180,toValue:{r:220,g:230,b:255,a:1}}));
    fireEvent(chip,'pressOut');
    expect(animations()).toContainEqual(expect.objectContaining({toValue:1,duration:140}));
    tap('Upcoming');
    expect(screen.getByText('Upcoming shifts')).toBeTruthy();
    tap('Shift views');
    expect(screen.getByLabelText('Upcoming').props.accessibilityState.selected).toBe(true);
  } finally {timing.mockRestore();}
});

function luminance(hex) {
  const [r,g,b] = hex.slice(1).match(/../g).map(channel => {
    const c = parseInt(channel,16)/255;
    return c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4;
  });
  return 0.2126*r + 0.7152*g + 0.0722*b;
}

test.each([false,true])('common label and surface pairs have 4.5:1 contrast (dark %s)',dark => {
  const s = theme(dark);
  const pairs = [
    [s.body,s.page],[s.note,s.card],[s.summary,s.hero],[s.figure,s.hero],
    [s.light,s.primary],[s.selectedLabel,s.soft],[s.selectedLabel,s.selected],
    [s.active,s.nav],[s.dim,s.nav],[s.disabledLabel,s.disabled],[s.info,s.info],[s.toolbarLabel,s.page],
  ];
  for (const [label,surface] of pairs) {
    const a = luminance(label.color);
    const b = luminance(surface.backgroundColor);
    expect((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)).toBeGreaterThanOrEqual(4.5);
  }
});

test('turning on Reduce Motion during dismissal finishes the selected action once', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValueOnce(false);
  const listeners = jest.spyOn(AccessibilityInfo,'addEventListener').mockClear();
  const timing = jest.spyOn(Animated,'timing').mockImplementation(() => ({
    start: jest.fn(), stop: jest.fn(),
  }));
  try {
    render(<App/>);
    await flush();
    const [,setReduced] = listeners.mock.calls.find(([name]) => name === 'reduceMotionChanged');
    tap('More');
    tap('Availability');
    expect(screen.queryByLabelText('Submit availability')).toBeNull();
    timing.mockClear();
    act(() => setReduced(true));
    expect(screen.getByLabelText('Submit availability')).toBeEnabled();
    tap('Back');
    tap('Inbox');
    expect(screen.getByLabelText('Notices').props.accessibilityState.selected).toBe(true);
    expect(timing).not.toHaveBeenCalled();
    await flush();
  } finally {
    listeners.mockRestore();
    timing.mockRestore();
  }
});

test('shift popup retains the active view on dismissal and only switches on selection', () => {
  const onChange = jest.fn();
  const menu = disabled =>
    <Theme.Provider value={theme(false)}>
      <ShiftMenu value="Offers" disabled={disabled}
        counts={{Offers:12,'Open work':2,Swaps:0}} onChange={onChange}/>
    </Theme.Provider>;
  const {rerender} = render(menu(false));
  expect(screen.queryByLabelText('Open work')).toBeNull();
  tap('Shift views');
  for (const name of ['My week','Upcoming','Offers','Open work','Swaps','Changes']) {
    expect(screen.getByLabelText(name).props.accessibilityState.selected).toBe(name === 'Offers');
  }
  expect(screen.getByText('12')).toBeTruthy();
  expect(screen.queryByText('0')).toBeNull();
  tap('Close shift views');
  expect(screen.queryByLabelText('Open work')).toBeNull();
  tap('Shift views');
  fireEvent(screen.getByLabelText('Swaps'),'requestClose');
  expect(screen.queryByLabelText('Open work')).toBeNull();
  tap('Shift views');
  tap('Offers');
  expect(onChange).not.toHaveBeenCalled();
  tap('Shift views');
  tap('Open work');
  expect(onChange).toHaveBeenCalledWith('Open work');
  expect(screen.queryByLabelText('Open work')).toBeNull();
  tap('Shift views');
  rerender(menu(true));
  expect(screen.getByLabelText('Shift views')).toBeDisabled();
  expect(screen.queryByLabelText('Swaps')).toBeNull();
  rerender(menu(false));
  expect(screen.queryByLabelText('Swaps')).toBeNull();
});
