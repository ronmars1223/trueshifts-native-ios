import {arrivalRequest, schedule} from '../shared/operations';
import {roster, clientName, dateText, upcoming, command} from '../pages/Shifts/roster';
import {createRosterStore} from '../pages/Shifts/rosterStore';

const copy = value => JSON.parse(JSON.stringify(value));

// This fictional service keeps its own copy so a posting can change after
// the screen loaded. No user selection is forwarded to a hosted service.
export function rosterDemo(worker,received=false) {
  const data = copy(roster);
  data.workers = [worker];
  data.shifts = data.shifts.filter(s => s.workerId === worker.id);
  if (worker.id !== 'w1') {
    data.clients = [];
    data.openWork = [];
    data.swaps = [];
    data.inbox = [];
  }
  for (const job of data.shifts) {
    if (job.id === 's2') {
      job.equipmentPolicy = {revision:1,checkIn:true,requireIssued:false,
        items:[{name:'High-visibility vest',itemId:'vest',supply:'agency',quantity:1}]};
      job.equipmentBlocked = job.equipmentPolicy.requireIssued && !received;
    }
  }
  let sequence = 1;
  let now = Date.parse('2026-12-18T16:30:00Z');
  function eligibility(events,finished) {
    for (const job of data.shifts) {
      const {start,end} = schedule(job);
      const event = events[job.id];
      job.checkedInAt = event?.checkedInAt;
      job.checkedOutAt = event?.checkedOutAt;
      job.ended = !!job.checkedOutAt || (!!finished && job.date === data.today) || +end <= now;
      job.canReportArrival = job.status === 'confirmed' && !job.ended && !job.checkedInAt &&
        now >= +start - 14400000 && now < +end;
      if (!job.canReportArrival) delete job.arrivalUpdate;
    }
  }
  const snapshot = () => ({status: 200, data: copy(data)});
  function record(job, title) {
    data.inbox.unshift({id: 'shift:' + ++sequence, group: 'shift', title,
      entity: job.id, detail: [dateText(job.date, 'history'), clientName(data, job), job.role].join(' · ')});
  }
  function confirm(job) {
    Object.assign(job, {workerId: worker.id, status: 'confirmed', canRequestSwap: true});
    delete job.offerId;
    delete job.swapId;
    if (!data.shifts.includes(job)) data.shifts.push(job);
    record(job, 'Shift confirmed');
  }
  function remove(job, title) {
    data.shifts = data.shifts.filter(s => s !== job);
    record(job, title);
  }

  async function send(method, path, body) {
    if (method === 'GET' && path === '/api/workspace') return snapshot();
    const match = /^\/api\/shifts\/([^/]+)\/(.+)$/.exec(path);
    if (method === 'POST' && match?.[2] === 'arrival-update') {
      const job = data.shifts.find(j => j.id === match[1]);
      const expected = job && arrivalRequest(data,job,body);
      if (!expected || expected.body.priorAt !== body.priorAt || expected.body.revision !== body.revision)
        return {status:409};
      const eta = body.minutes && now + body.minutes*60000;
      if (eta >= +schedule(job).end) return {status:400};
      if (body.state === 'clear') delete job.arrivalUpdate;
      else job.arrivalUpdate = {state:body.state,at:new Date(now + ++sequence).toISOString(),
        ...(eta && {eta:new Date(eta).toISOString()})};
      return snapshot();
    }
    if (method !== 'POST' || !match || body.workerId !== worker.id) return {status: 403};
    const [, id, action] = match;
    const rows = action.startsWith('open-work/') ? data.openWork :
      ['swap-accept','swap-decline'].includes(action) ? data.swaps : data.shifts;
    const item = rows.find(row => (row.shiftId || row.id) === id);
    const expected = item && command(data, item, action, body.reason || body.note);
    if (!expected || Object.entries(expected.body).some(([key,value]) => value !== body[key])) return {status: 409};
    if (action === 'accept') confirm(item);
    else if (action === 'decline') remove(item, 'Shift declined');
    else if (action === 'swap-request') {
      item.revision++;
      item.swap = {id: 'request-' + ++sequence, status: 'requested'};
      record(item, 'Swap requested');
    } else if (action === 'swap-withdraw') {
      item.revision++;
      delete item.swap;
      record(item, 'Swap withdrawn');
    } else if (action.startsWith('swap-')) {
      data.swaps = data.swaps.filter(row => row !== item);
      if (action === 'swap-accept') confirm(item);
      else record(item, 'Swap invitation declined');
    } else if (action === 'open-work/withdraw') {
      item.canRequest = true;
      item.canWithdraw = false;
      item.request.status = 'withdrawn';
    } else {
      item.canRequest = false;
      item.canWithdraw = !item.urgent;
      item.request = {id: 'work-' + ++sequence, status: item.urgent ? 'assigned' : 'pending'};
      if (item.urgent) {
        const client = data.clients.find(c => c.name === item.work.clientName);
        confirm({...item.work, id, clientId: client.id, revision: 1,
          location: 'Eden Park, Auckland', notes: item.work.summary});
      }
    }
    return snapshot();
  }

  const store = createRosterStore(copy(data), send);
  function simulate(event) {
    if (event === 'Overnight travel') {
      now = Date.parse('2026-12-20T08:30:00Z');
      for (const job of data.shifts) {
        if (+schedule(job).end <= now) job.ended = true;
        job.canReportArrival = job.id === 's3' && !job.checkedInAt && !job.ended;
        if (!job.canReportArrival) delete job.arrivalUpdate;
      }
      return store.refresh('Demo time · 21:30 before overnight work');
    }
    const change = event === 'Change next shift';
    const job = upcoming(data, change ? 'confirmed' : 'offered')[0];
    if (!job) return store.refresh('No matching shift remains. Reset the demo roster.');
    if (event === 'Require vest for offer') {
      job.equipmentBlocked = !received;
      job.equipmentPolicy = {...data.shifts.find(j => j.id === 's2').equipmentPolicy,requireIssued:true};
      return store.refresh('Equipment required for this offer');
    }
    if (change) {
      job.start = job.start === '06:00' ? '07:00' : '06:00';
      job.revision++;
      delete job.arrivalUpdate;
      delete job.swap;
      record(job, 'Shift details updated');
      return store.refresh('Start time updated to ' + job.start);
    }
    const filled = event === 'Fill next offer elsewhere';
    remove(job, filled ? 'Offer filled elsewhere' : 'Shift cancelled');
    // Leave the old offer visible until a response triggers a conflict.
    if (!filled) return store.refresh('Shift cancelled');
  }
  return {store, simulate, lockTravel() {
    for (const job of data.shifts) {job.canReportArrival = false; delete job.arrivalUpdate;}
    store.mergeAttendance(data.shifts);
  }, receive() {
    received = true;
    for (const job of data.shifts) job.equipmentBlocked = false;
    return store.refresh('Equipment receipt confirmed');
  }, attendance(events,finished) {
    eligibility(events,finished);
    store.mergeAttendance(data.shifts);
  }};
}
