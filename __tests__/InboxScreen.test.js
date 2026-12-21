import React from 'react';
import {AppState} from 'react-native';
import {act,fireEvent,render,screen} from '@testing-library/react-native';
import {Theme,theme} from '../src/components/ui';
import {createDemo} from '../src/demo/demo';
import {createInbox} from '../src/pages/Inbox/inbox';
import {Inbox} from '../src/pages/Inbox/InboxScreen';

jest.mock('../src/services/staffAlerts',()=>({device:{permission:async()=>false},askPermission:async()=>false}));
const tap = label => fireEvent.press(screen.getByLabelText(label));
const flush = () => act(async () => { await Promise.resolve(); });
function setup() {
  const demo = createDemo();
  const send = jest.fn(demo.mail.session('w1'));
  const store = createInbox(demo.mail.snapshot('w1'),send);
  render(<Theme.Provider value={theme(false)}><Inbox store={store} demo={demo} worker={demo.workers[0]}
    close={jest.fn()} switchWorker={jest.fn()} visit={jest.fn()} /></Theme.Provider>);
  return {send,store,demo};
}
test('denied notifications leave announcements, reminders and confirmations available',async () => {
  setup();
  await flush();
  tap('Alerts'); await flush();
  tap('Allow notifications'); await flush();
  expect(screen.getByText(/Alerts blocked/)).toBeTruthy();
  tap('Notices');
  expect(screen.getByText('Shift confirmed')).toBeTruthy();
  expect(screen.getByText('Confirm your hours')).toBeTruthy();
  tap('Open Site briefing'); await flush();
  tap('Acknowledge announcement'); await flush();
  expect(screen.getByText('Acknowledged')).toBeTruthy();
});
test('foreground poll preserves unsent text and pauses while backgrounded',async () => {
  jest.useFakeTimers();
  let change;
  const listener = jest.spyOn(AppState,'addEventListener').mockImplementation((_,fn) => {
    change = fn; return {remove:jest.fn()};
  });
  try {
    const {send,demo,store} = setup();
    await flush();
    tap('Chats'); tap('Staff updates'); await flush();
    fireEvent.changeText(screen.getByLabelText('Message'),'Still typing');
    demo.mail.reply('w1',store.get().data.conversations[0].id);
    await act(async () => {jest.advanceTimersByTime(4000);});
    expect(screen.getByText(/Thanks, your message/)).toBeTruthy();
    expect(screen.getByDisplayValue('Still typing')).toBeTruthy();
    act(() => change('background'));
    const calls = send.mock.calls.length;
    await act(async () => {jest.advanceTimersByTime(12000);});
    expect(send).toHaveBeenCalledTimes(calls);
    expect(screen.queryByDisplayValue('Still typing')).toBeNull();
    act(() => change('active')); await flush();
    expect(screen.getByDisplayValue('Still typing')).toBeTruthy();
  } finally {listener.mockRestore();jest.useRealTimers();}
});
