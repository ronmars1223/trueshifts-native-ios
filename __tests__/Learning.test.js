import React from 'react';
import {render, screen, fireEvent, act} from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {player} from 'react-native-video';
import {progressKey, searchGuides, tourSteps} from '../src/pages/Help/learning';
import App from '../testSupport/StaffFixtureApp';
import {AccessibilityInfo} from 'react-native';

jest.setTimeout(30000);

jest.mock('react-native-safe-area-context', () => {
  const {View} = require('react-native');
  return {SafeAreaProvider: View, SafeAreaView: View};
});
const tap = label => fireEvent.press(screen.getAllByLabelText(label)[0]);
function enterTour() {
  if (screen.queryByLabelText('Resume guided tour')) {
    tap('Resume guided tour');
    for (let i=0; i<5 && screen.queryByLabelText('Next'); i++) tap('Next');
    tap('Finish');
  }
  fireEvent.press(screen.getByLabelText(/guided tour$/));
}
const topic = 'Submit hours for multiple jobs';

test('all five staff topics and 15 ordered cues match task, title and transcript searches', () => {
  const results = searchGuides('');
  expect(results.map(item => item.id)).toEqual(['staff-day', 'staff-hours', 'staff-dates','staff-profile','staff-inbox']);
  for (const item of results.slice(0,3)) {
    const {chapters, seconds} = item.lesson;
    expect(chapters).toHaveLength(5);
    chapters.forEach(([timestamp,line],i) => {
      expect(timestamp).toBeLessThan(seconds);
      if (i) expect(timestamp).toBeGreaterThan(chapters[i-1][0]);
      else expect(timestamp).toBe(0);
      expect(searchGuides(line)).toContain(item);
    });
  }
  expect(searchGuides('  ENDING   Multiple  ')).toEqual([results[1]]);
  expect(searchGuides('availability alert')).toEqual([]);
});

test('new starters skip details, two jobs give specific guidance, and unavailable controls are absent', () => {
  expect(tourSteps([]).map(s => s.id)).toEqual(['day','profile','more','help']);
  expect(tourSteps([{},{}])[1].body).toContain('2 jobs');
  expect(progressKey('abc', 'worker')).not.toBe(progressKey('other', 'worker'));
  expect(progressKey('a', 'b:c')).not.toBe(progressKey('a:b','c'));
});

test('save, restore per worker, open only safe destinations, finish and replay', async () => {
  render(<App />);
  await act(async () => {});
  enterTour();
  expect(screen.queryByLabelText('My profile')).toBeNull();
  tap('Next');
  expect(screen.getByText(/You have 2 jobs/)).toBeTruthy();
  tap('Save & exit');
  expect(AsyncStorage.setItem).toHaveBeenCalledWith(progressKey('test-company','w1'), 'shifts');
  tap('Demo');
  tap('Alex Chen');
  await act(async () => {});
  expect(screen.queryByText('Harbour Logistics')).toBeNull();
  tap('More');
  tap('How to use the app');
  tap('Start guided tour');
  tap('Next');
  expect(screen.getByText('Step 2 of 4')).toBeTruthy();
  tap('Save & exit');
  tap('Resume guided tour');
  tap('Open profile');
  await screen.findByText('No ratings yet');
  tap('Back');
  tap('Demo');
  tap('Jamie Lee');
  await act(async () => {});
  tap('Resume guided tour');
  tap('Open instructions');
  expect(screen.getByText(/^Check in at/)).toBeTruthy();
  tap('Resume guided tour');
  tap('Next');
  tap('Next');
  tap('Finish');
  tap('Replay guided tour');
  expect(screen.getByText('Step 1 of 5')).toBeTruthy();
  tap('Save & exit');
});

test('tour on an offered shift cannot accept or decline even through the details action', async () => {
  render(<App />);
  await act(async () => {});
  tap('Tuesday, 22 December, 1 offer');
  enterTour();
  tap('Next');
  expect(screen.queryByLabelText('Accept shift')).toBeNull();
  expect(screen.queryByLabelText('Decline shift')).toBeNull();
  tap('Open instructions');
  expect(screen.getByText('Offer')).toBeTruthy();
  expect(screen.getByLabelText('Accept shift')).toBeEnabled();
});

test('filter by cue, load only the selected video, queue a seek, stop on back, close and switch', async () => {
  render(<App />);
  await act(async () => {});
  tap('Videos & guides');
  const input = screen.getByLabelText('Search help');
  fireEvent.changeText(input, 'xyzzz');
  expect(screen.getByText('No matches. Try a shorter search.')).toBeTruthy();
  fireEvent.changeText(input, 'week ending');
  expect(screen.queryByText('Availability and leave')).toBeNull();
  expect(screen.queryByTestId('lesson-video')).toBeNull();
  tap(topic);
  const video = screen.getByTestId('lesson-video');
  expect(video.props.source.uri).toMatch(/\/assets\/tutorials\/staff-hours.mp4$/);
  expect(video.props.paused).toBe(true);
  fireEvent.press(screen.getByTestId('chapter-17'));
  expect(player.seek).not.toHaveBeenCalled();
  act(() => video.props.onLoad());
  expect(player.seek).toHaveBeenCalledWith(17,0);
  fireEvent.press(screen.getByTestId('chapter-25'));
  expect(player.seek).toHaveBeenCalledWith(25,0);
  expect(video.props.paused).toBe(false);
  tap('All topics');
  expect(screen.queryByTestId('lesson-video')).toBeNull();
  expect(screen.getByLabelText('Search help').props.defaultValue).toBe('week ending');
  tap(topic);
  tap('Play video');
  tap('Close');
  expect(screen.queryByTestId('lesson-video')).toBeNull();
  tap('Videos & guides');
  tap(topic);
  tap('Play video');
  tap('Demo worker');
  expect(screen.getByTestId('lesson-video').props.paused).toBe(true);
  tap('Alex Chen');
  await act(async () => {});
  expect(screen.queryByTestId('lesson-video')).toBeNull();
  expect(player.pause).toHaveBeenCalledTimes(3);
});

test('text works without a player on error or offline, and text-only articles never load video', async () => {
  render(<App />);
  await act(async () => {});
  tap('Videos & guides');
  tap('Finish your profile');
  expect(screen.queryByTestId('lesson-video')).toBeNull();
  tap('All topics');
  tap(topic);
  act(() => screen.getByTestId('lesson-video').props.onError({}));
  expect(screen.getByText(/^Video unavailable/)).toBeTruthy();
  expect(screen.queryByTestId('lesson-video')).toBeNull();
  expect(screen.getByText(/3. Filter by week ending/)).toBeTruthy();
  tap('Close');
  tap('Demo');
  tap('Offline');
  tap('How to use the app');
  tap('Availability and leave');
  expect(screen.queryByTestId('lesson-video')).toBeNull();
  expect(screen.getByText(/5. Add a note/)).toBeTruthy();
});

test('accessibility announces the focused control and the position while masking the background', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  try {
    render(<App />);
    await act(async () => {});
    enterTour();
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({min:1, now:1, max:5});
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 180)); });
    expect(announce).toHaveBeenCalledWith(expect.stringContaining('Step 1 of 5. Week dates.'));
    expect(screen.queryByLabelText('My profile')).toBeNull();
    tap('Next');
    expect(screen.getByRole('header').props.accessibilityLabel).toContain('Site instructions');
    tap('Back');
    tap('Save & exit');
  } finally { announce.mockRestore(); }
});

test.each(searchGuides('').filter(g => g.lesson))('plays all five cues for $id and clears the search', async topic => {
  render(<App />);
  await act(async () => {});
  tap('Videos & guides');
  fireEvent.changeText(screen.getByLabelText('Search help'), 'no matches here');
  tap('Clear search');
  tap(topic.title);
  const video = screen.getByTestId('lesson-video');
  expect(video.props.source.uri.endsWith('/' + topic.id + '.mp4')).toBe(true);
  act(() => video.props.onLoad());
  for (const [at, line] of topic.lesson.chapters) {
    tap('Play from ' + at + ' seconds. ' + line);
    expect(player.seek).toHaveBeenLastCalledWith(at, 0);
    expect(video.props.paused).toBe(false);
    tap('Pause video');
    expect(video.props.paused).toBe(true);
  }
  tap('Close');
});
