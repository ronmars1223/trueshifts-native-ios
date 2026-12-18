import sample from './fixtures/demo.json';

// Calendar labels are worksite dates. Device time zones must not move a shift to another day.
export function addDays(date, offset) {
  const time = new Date(date + 'T00:00:00Z');
  time.setUTCDate(time.getUTCDate() + offset);
  return time.toISOString().slice(0, 10);
}

export function dateText(date, style = 'full') {
  const d = new Date(date + 'T00:00:00Z');
  const day = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d.getUTCDay()];
  const month = ['January','February','March','April','May','June','July','August','September','October','November','December'][d.getUTCMonth()];
  if (style === 'short') return day.slice(0, 3);
  if (style === 'history') return `${d.getUTCDate()} ${month.slice(0, 3)} ${d.getUTCFullYear()}`;
  return `${day}, ${d.getUTCDate()} ${month}`;
}

export const roster = sample;
export const week = Array.from({length: 7}, (_, i) => addDays(sample.today, i));

export function jobs(data, date) {
  if (data.workers.length !== 1) return [];
  return data.shifts.filter(s => s.workerId === data.workers[0].id && s.date === date &&
    ['confirmed', 'offered'].includes(s.status)).sort((a,b) => a.start.localeCompare(b.start));
}

export function shiftTime(s) {
  return s.start + ' – ' + s.end + (s.end < s.start ? ' (+1 day)' : '');
}

export function respond(data, offer, accept) {
  if (!offer.offerId || !jobs(data, offer.date).some(s =>
    s.id === offer.id && s.offerId === offer.offerId && s.status === 'offered')) return data;
  return {...data, shifts: data.shifts.map(s => s.id === offer.id
    ? {...s, status: accept ? 'confirmed' : 'declined'} : s)};
}
