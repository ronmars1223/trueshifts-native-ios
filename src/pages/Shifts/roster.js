import sample from '../../demo/fixtures/demo.json';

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
  if (style === 'weekday') return day;
  if (style === 'short') return day.slice(0, 3);
  if (style === 'history') return `${d.getUTCDate()} ${month.slice(0, 3)} ${d.getUTCFullYear()}`;
  return `${day}, ${d.getUTCDate()} ${month}`;
}

export const roster = sample;
export const week = Array.from({length: 7}, (_, i) => addDays(sample.today, i));

export function jobs(data, date) {
  if (data.workers.length !== 1) return [];
  return data.shifts.filter(s => s.workerId === data.workers[0].id && s.date === date &&
    (s.status === 'confirmed' || s.status === 'completed' || (s.status === 'offered' && !s.ended))).sort((a,b) => a.start.localeCompare(b.start));
}

export function shiftTime(s) {
  return s.start + ' – ' + s.end + (s.end < s.start ? ' (+1 day)' : '');
}

export function upcoming(data, status) {
  return data.shifts.filter(s => s.workerId === data.workers[0].id &&
    s.status === status && !s.ended && !s.checkedOutAt)
    .sort((a,b) => (a.date + a.start).localeCompare(b.date + b.start));
}

export function clientName(data, job) {
  return job.clientName || data.clients.find(c => c.id === job.clientId)?.name || 'Worksite';
}

// Match public/site-maps.js. Only a validated saved pin overrides the address.
export function directions(job, client, platform) {
  if (job.ended || !['confirmed', 'offered'].includes(job.status)) return null;
  const target = job.mapTarget?.trim() || '';
  const coords = target.match(/^([+-]?\d{1,3}(?:\.\d{1,9})?)\s*,\s*([+-]?\d{1,3}(?:\.\d{1,9})?)$/);
  const pin = coords && Math.abs(+coords[1]) <= 90 && Math.abs(+coords[2]) <= 180
    ? Number(coords[1]) + ',' + Number(coords[2]) : '';
  const place = /^place:[\w-]{1,512}$/.test(target) ? target.slice(6) : '';
  const address = job.location?.trim();
  if (!pin && !address) return null;
  const zone = job.timeZone || 'Pacific/Auckland';
  const country = job.workCountry || client?.country || (zone.startsWith('Australia/') ? 'AU'
    : zone === 'Europe/London' ? 'GB' : ['Pacific/Auckland','Pacific/Chatham'].includes(zone) ? 'NZ' : '');
  const region = {AU:'Australia', NZ:'New Zealand', GB:'United Kingdom', US:'United States'}[country] || country;
  const label = address?.toLowerCase() || '';
  const suffix = !region || [region, country, ...(country === 'GB' ? ['UK'] : [])]
    .some(name => (' ' + label).endsWith(' ' + name.toLowerCase())) ? '' : ', ' + region;
  const destination = encodeURIComponent(pin || address + suffix);
  const url = platform === 'ios' && !place
    ? 'https://maps.apple.com/?daddr=' + destination + '&dirflg=d'
    : 'https://www.google.com/maps/dir/?api=1&destination=' + destination +
      (place ? '&destination_place_id=' + place : '') + '&travelmode=driving&dir_action=navigate';
  return {url, label: pin ? 'Entrance pin · ' + pin : place ? 'Saved place'
    : /\d/.test(address) ? 'Site address' : 'Area only. Confirm the entrance with your agency.'};
}

export const actions = {
  accept: ['Accept shift', 'Shift confirmed'],
  decline: ['Decline shift', 'Shift declined'],
  'open-work/request': ['Request shift', 'Request sent for review'],
  'open-work/withdraw': ['Withdraw request', 'Request withdrawn'],
  'swap-request': ['Request swap', 'Swap sent to the agency'],
  'swap-withdraw': ['Withdraw swap request', 'Swap request withdrawn'],
  'swap-accept': ['Accept swap', 'Shift confirmed'],
  'swap-decline': ['Decline swap', 'Swap invitation declined'],
};

// Use the exact item that was reviewed. Refreshing invalidates old confirmations.
export function command(data, item, action, text = '') {
  const workerId = data.workers[0].id;
  const id = item.shiftId || item.id;
  const body = {workerId};
  if (!Object.hasOwn(actions, action) || !id || item.ended) return null;
  if (['accept','swap-accept','open-work/request'].includes(action) && item.equipmentBlocked) return null;
  if (action.startsWith('open-work/')) {
    const request = action === 'open-work/request';
    if (!data.openWork.includes(item) || !item.publicationId ||
        (request ? !item.canRequest || text.length > 300 : !item.canWithdraw || !item.request?.id)) return null;
    Object.assign(body, {publicationId: item.publicationId, acceptCover: !!item.urgent});
    if (item.request?.id) body.requestId = item.request.id;
    if (request) body.note = text.trim();
  } else if (action.startsWith('swap-')) {
    const invited = action === 'swap-accept' || action === 'swap-decline';
    if (invited ? !data.swaps.includes(item) || !item.swapId :
        !data.shifts.includes(item) || item.workerId !== workerId || item.status !== 'confirmed' ||
        !item.canRequestSwap || item.started || item.checkedInAt) return null;
    body.revision = item.revision ?? 0;
    if (action === 'swap-request') {
      if (item.swap || !text.trim() || text.length > 500) return null;
      body.reason = text.trim();
    } else {
      body.swapId = invited ? item.swapId : item.swap?.id;
      if (!body.swapId) return null;
    }
  } else {
    if (!['accept', 'decline'].includes(action) || !item.offerId ||
        !upcoming(data, 'offered').includes(item)) return null;
    body.offerId = item.offerId;
  }
  return {path: '/api/shifts/' + encodeURIComponent(id) + '/' + action, body};
}
