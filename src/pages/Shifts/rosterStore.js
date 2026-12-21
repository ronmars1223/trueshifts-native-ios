import {arrivalRequest} from '../../shared/operations';
import {actions, clientName, command, dateText, shiftTime} from './roster';

// A successful mutation returns a complete worker workspace. Read once after
// a conflict or transport failure. A write with an unknown outcome is never retried.
export function createRosterStore(initial, send) {
  const worker = initial.workers[0].id;
  const listeners = new Set();
  let state = {data: initial, busy: false, notice: ''};
  let version = 0;

  function publish(data, busy, notice, item, retry) {
    const job = item?.work || item;
    const detail = data && job ? [clientName(state.data,job),dateText(job.date,'history'),shiftTime(job)].join(' · ') : '';
    state = {data, busy, notice, detail, retry};
    listeners.forEach(fn => fn());
  }

  function checked(result) {
    const data = result?.data;
    if (result?.status !== 200 || data?.workers?.length !== 1 ||
        data.workers[0].id !== worker || !Array.isArray(data.shifts) ||
        !data.shifts.every(job => job.workerId === worker) ||
        !['clients','openWork','swaps','inbox'].every(key => Array.isArray(data[key]))) return null;
    return data;
  }

  async function run(item, action, text, message) {
    if (state.busy || (action && !state.data)) return;
    const travel = action === 'arrival-update';
    const request = travel ? arrivalRequest(state.data,item,text) : action && command(state.data, item, action, text);
    if (action && !request) return;
    const ticket = ++version;
    publish(state.data, true, '');
    let notice = message;
    let result;
    if (request) {
      try { result = await send('POST', request.path, request.body); }
      catch { result = null; }
      if (version !== ticket) return;
      if (result?.status === 200) {
        const data = checked(result);
        const success = travel ? text.state === 'clear' ? 'Travel update cleared' : 'Travel update shared' : item.urgent && action === 'open-work/request' ? 'Cover confirmed' : actions[action][1];
        publish(data, false, data ? success : 'Unable to verify the roster.', item);
        return;
      }
      if ([401,403].includes(result?.status)) {
        publish(null, false, 'Sign in again to check your shifts.');
        return;
      }
      notice = [404,409,410].includes(result?.status)
        ? 'This shift changed or is no longer available. Roster refreshed.'
        : travel ? result?.status === 400 ? 'Check the ETA. Arrival must be before the shift ends.' :
            'Travel update unconfirmed. Check the current status and try again.' :
          'Couldn’t confirm your response. Check the refreshed roster.';
    }
    try { result = await send('GET', '/api/workspace'); }
    catch { result = null; }
    if (version !== ticket) return;
    const data = checked(result);
    const latest = data?.shifts.find(job => job.id === item?.id);
    const retry = travel && latest && notice.startsWith('Travel update unconfirmed') &&
      (latest.revision ?? 0) === request.body.revision && (latest.arrivalUpdate?.at || '') === request.body.priorAt &&
      arrivalRequest(data,latest,text) ? {id:latest.id,state:text.state} : null;
    publish(data, false, data ? notice : 'Couldn’t verify the latest shifts. Try again.', item, retry);
  }

  return {
    get: () => state,
    mergeAttendance(jobs) {
      if (!state.data || state.busy) return;
      const shifts = state.data.shifts.map(row => {
        const current = jobs.find(j => j.id === row.id && j.workerId === row.workerId);
        return current ? {...row,checkedInAt:current.checkedInAt,checkedOutAt:current.checkedOutAt,
          ended:current.ended,canReportArrival:current.canReportArrival,
          arrivalUpdate:current.arrivalUpdate} : row;
      });
      state = {...state,data:{...state.data,shifts}};
      listeners.forEach(fn => fn());
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    refresh: (message = 'Roster refreshed') => run(null, null, null, message),
    submit: (item, action, text) => run(item, action, text),
    dismiss() { if (state.notice) publish(state.data, state.busy, ''); },
    clear() { version++; listeners.clear(); state = {data: null, busy: false, notice: ''}; },
  };
}
