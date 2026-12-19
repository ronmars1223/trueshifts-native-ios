// Staff material from public/portal-learning.js and portal-lessons.js at 97ded76.
import guides from './staff-guides.json';

const workerOrigin = 'https://ts-test-worker-170444147377.australia-southeast1.run.app';
export const videoSource = id => ({uri: workerOrigin + '/assets/tutorials/' + id + '.mp4'});
export const time = seconds => '0:' + String(Math.floor(seconds)).padStart(2, '0');

export function searchGuides(query) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return guides.filter(({title, body, lesson}) => {
    const text = [title, body, lesson?.title, ...(lesson?.chapters.flat() || [])].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
}

export function tourSteps(list) {
  const steps = [
    {id: 'day', control: 'Week dates', title: 'Plan your week',
      body: list.length ? 'Tap a date to see the jobs starting that day. Dots mark days with work. Check offers and times before accepting.'
        : 'Tap a date to check for work. Dots mark days with jobs. If you have no shifts yet, check your profile and contact your agency.'},
  ];
  if (list.length) steps.push({
    id: 'shifts', control: 'Site instructions', title: 'Find your next shift',
    body: (list.length > 1 ? 'You have ' + list.length + ' jobs this day. Check each client separately and record hours for each job. ' : '') +
      'Open the first job’s instructions to check the site and arrival details.',
    action: 'Open instructions',
  });
  return [...steps,
    {id: 'profile', control: 'My profile', title: 'Check your profile',
      body: 'Tap your initials to see shift performance and feedback. Ask the agency about missing details before your first shift.', action: 'Open profile'},
    {id: 'more', control: 'More', title: 'Find staff help',
      body: 'Open More and choose How to use the app for guidance on availability, timesheets, Inbox and forms.', action: 'Open More'},
    {id: 'help', control: 'Videos & guides', title: 'Help when you need it',
      body: 'Search by task, play a video or follow the written steps. You can replay this tour at any time.', action: 'Explore help'},
  ];
}

export const progressKey = (workspace, worker) => JSON.stringify(['staff-tour-v1',workspace,worker]);
export const tourLabel = saved => saved === 'done' ? 'Replay guided tour' : saved ? 'Resume guided tour' : 'Start guided tour';
