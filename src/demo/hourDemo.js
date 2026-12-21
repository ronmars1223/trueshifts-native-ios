import {DateTime} from 'luxon';
import {attendance, canLog, deliver, review, submission} from '../pages/Hours/hours';

// The demo advances the worksite clock to each scheduled event. Live events
// must instead come from the server, including eligibility and timestamps.
const empty = () => ({entries:{},events:{},offline:false,drop:false});
const ledger = () => ({sheets:{},receipts:{}});
const done = Date.parse('2026-12-19T10:00:00Z');

export function hourDemo(data, scope, vault, uuid) {
  const worker = data.workers[0].id;
  const shifts = data.shifts.filter(s => s.workerId === worker && s.status === 'confirmed');
  let state, agency;
  const projected = () => shifts.map(s => {
    const today = s.date === data.today;
    const event = state.events[s.id] || {};
    const live = event.checkedInAt && !event.checkedOutAt;
    return {...s, ...event, ended:today && !live && (!!event.checkedOutAt || !!state.finished),
      canCheckIn:today && !state.finished && !event.checkedInAt && !agency.sheets[s.id] && !state.entries[s.id],
      canCheckOut:!!live};
  });
  const snapshot = () => ({...state,jobs:projected(),sheets:agency.sheets,receipts:agency.receipts});
  const save = async next => { await vault.write('device',next); state = next; };
  const commit = async next => { await vault.write('agency',next); agency = next; };
  async function setEntry(key, entry) {
    const entries = {...state.entries};
    if (entry) entries[key] = entry;
    else delete entries[key];
    await save({...state,entries});
  }

  // Separate durable mock agency. A lost reply occurs AFTER this commit.
  async function post(method, path, body) {
    const job = projected().find(s => s.id === body.shiftId);
    const previous = agency.sheets[body.shiftId];
    const replay = agency.receipts[body.receiptId];
    if (!job || worker !== body.workerId || method !== 'POST') return {status:403};
    if (replay && replay.payload !== JSON.stringify([path,body])) return {status:409};
    if (!replay) {
      if (!canLog(job,previous) || (job.revision ?? 0) !== body.shiftRevision ||
          previous?.revision !== body.revision) return {status:409};
      const totals = review(job,body,done);
      if (totals.error) return {status:422};
      const id = previous?.id || 'sheet-' + job.id;
      const sheet = {id,shiftId:job.id,status:'submitted',revision:(previous?.revision ?? -1)+1,
        workedMinutes:totals.minutes,fields:body,receiptId:body.receiptId};
      const receipt = {id:body.receiptId,sheetId:id,receivedAt:new Date().toISOString()};
      await commit({sheets:{...agency.sheets,[job.id]:sheet},receipts:{...agency.receipts,
        [body.receiptId]:{receipt,payload:JSON.stringify([path,body])}}});
      if (state.drop) {
        await save({...state,drop:false,offline:true});
        throw Error('Lost response');
      }
    }
    return {status:200,data:{savedTimeReceipt:agency.receipts[body.receiptId].receipt,
      workerDraftKey:scope,workers:data.workers,timesheets:Object.values(agency.sheets)}};
  }

  async function sync(connected) {
    for (const [key, entry] of Object.entries(state.entries)) {
      if (!connected || state.offline) break;
      if (entry.status !== 'pending') continue;
      const result = await deliver(entry,post,scope);
      if (result.status === 'locked') throw Error('Access ended');
      if (state.entries[key]?.id !== entry.id) continue;
      if (result.status === 'received') await setEntry(key,null);
      else if (result.status !== 'pending') await setEntry(key,{...entry,status:result.status});
    }
  }
  return {
    snapshot,
    async load(connected) {
      state = await vault.read('device',empty());
      agency = await vault.read('agency',ledger());
      await sync(connected);
    },
    async network(mode,connected) {
      await save({...state,offline:mode === 'offline',drop:mode === 'drop'});
      await sync(connected);
    },
    async clock(id, action, gear, connected) {
      const jobs = projected();
      const job = jobs.find(s => s.id === id);
      if (!connected || state.offline || !attendance(job,action,worker,gear) ||
          (action === 'check-in' && jobs.some(s => s.canCheckOut))) throw Error('Unavailable');
      const arrival = action === 'check-in';
      const value = DateTime.fromISO(job.date + 'T' + (arrival ? job.start : job.end),
        {zone:job.timeZone}).toUTC().toISO();
      await save({...state,events:{...state.events,[id]:{...state.events[id],
        revision:(job.revision ?? 0)+1,[arrival ? 'checkedInAt' : 'checkedOutAt']:value}}});
    },
    async saveHours(id, fields, status, connected) {
      const job = projected().find(s => s.id === id);
      const sheet = agency.sheets[id];
      if (!job || !canLog(job,sheet) || state.entries[id]?.status === 'pending') throw Error('Unavailable');
      if (status === 'pending' && review(job,fields,done).error) throw Error('Check hours');
      await setEntry(id,submission(job,sheet,fields,uuid(),status));
      await sync(connected);
    },
    async returnSheet(id) {
      const sheet = agency.sheets[id];
      if (sheet?.status !== 'submitted' || state.entries[id]) return;
      await commit({...agency,sheets:{...agency.sheets,[id]:{...sheet,status:'returned',
        revision:sheet.revision+1,returnReason:'Please check the unpaid break and resubmit.'}}});
    },
    async finishDay() {
      if (projected().some(j => j.canCheckOut)) throw Error('Check out first');
      await save({...state,finished:true});
    },
    async reset() { await save(empty()); await commit(ledger()); },
    now:done,
  };
}
