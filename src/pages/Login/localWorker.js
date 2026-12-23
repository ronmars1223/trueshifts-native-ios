// Development worker API only. The Android simulator uses adb reverse on this port.
const base = 'http://127.0.0.1:4179/api';

async function request(path, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(base + path, {
      method: payload ? 'POST' : 'GET',
      credentials: 'omit', redirect: 'error',
      signal: controller.signal,
      headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store, no-cache'},
      ...(payload && {body: JSON.stringify(payload)}),
    });
    if (!response.ok || (response.url && response.url !== base + path)) {
      throw new Error('Worker request failed');
    }
    if (!payload) return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function readSchedule() {
  const data = await request('/workspace');
  if (data.access?.secured !== false || data.workspaceName !== 'Atlas Staffing' ||
      data.workers?.length !== 1 || !data.workers[0].id || !Array.isArray(data.shifts)) {
    throw new Error('Expected the local worker demo');
  }
  const {id, name} = data.workers[0];
  const shifts = data.shifts.filter(s => s.workerId === id && !s.ended &&
    (s.status === 'confirmed' || s.status === 'offered'))
    .sort((a,b) => (a.date + a.start).localeCompare(b.date + b.start))
    .map(({id, role, date, start, end, location, status, offerId, jobNumber}) =>
      ({id, role, date, start, end, location, status, offerId, jobNumber}));
  return {id, name, shifts};
}

export async function answerOffer(schedule, shift, action) {
  if (!['accept', 'decline'].includes(action) || !schedule.shifts.includes(shift) ||
      shift.status !== 'offered' || !/^[\w-]+$/.test(shift.id)) throw new Error('Invalid offer');
  // Legacy seeded offers have no offerId. Never fabricate one or retry a POST.
  await request('/shifts/' + shift.id + '/' + action, {workerId: schedule.id, offerId: shift.offerId});
}
