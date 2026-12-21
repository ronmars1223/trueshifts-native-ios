import {DateTime} from 'luxon';
import {addDays} from '../Shifts/roster';

export const minutesLabel = n => Math.floor(n / 60) + 'h ' + String(n % 60).padStart(2,'0') + 'm';
export const workerOrigin = 'https://ts-test-worker-170444147377.australia-southeast1.run.app';

// QR is a lookup only. Never open, persist or log arbitrary camera input.
export function bookingJobs(value, jobs, origin = workerOrigin) {
  if (typeof value !== 'string' || !value.startsWith(origin + '/?')) return [];
  const parts = value.slice(origin.length + 2).split('&');
  if (parts.length !== 2 || !parts.every(x => /^(bookingCheckIn=[a-f0-9]{24}|date=\d{4}-\d\d-\d\d)$/.test(x))) return [];
  const {bookingCheckIn,date} = Object.fromEntries(parts.map(x => x.split('=')));
  return bookingCheckIn && date ? jobs.filter(j => j.status === 'confirmed' &&
    j.attendanceBooking === bookingCheckIn && j.date === date) : [];
}

function instant(date, time, zone, recorded) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const input = date + 'T' + time;
  const local = DateTime.fromISO(input, {zone});
  if (!local.isValid || local.toFormat("yyyy-MM-dd'T'HH:mm") !== input) return null;
  const choices = local.getPossibleOffsets();
  if (choices.length === 1) return local.toMillis();
  return choices.find(d => Math.floor(Date.parse(recorded)/60000) === d.toMillis()/60000)?.toMillis() ?? null;
}

export function review(job, fields, now = Date.now()) {
  const {startDate,start,finishDate,finish,breakMinutes} = fields;
  const zone = job.timeZone || 'Pacific/Auckland';
  const from = instant(startDate,start,zone,job.checkedInAt);
  const to = instant(finishDate,finish,zone,job.checkedOutAt);
  if (from == null || to == null) return {error:'Check the date and time. Skipped or repeated local times need a recorded clock event.'};
  const elapsed = (to - from) / 60000;
  if (startDate < addDays(job.date,-1) || startDate > addDays(job.date,1) || elapsed <= 0 ||
      elapsed > 1440 || to > now) return {error:'Check the dates. Enter a completed period of up to 24 hours.'};
  if (!job.ended && (!job.checkedOutAt || to > Date.parse(job.checkedOutAt))) return {error:'Finish cannot be later than check-out.'};
  if (!/^\d+$/.test(breakMinutes) || Number(breakMinutes) >= elapsed) return {error:'Enter unpaid minutes from zero up to less than the shift length.'};
  return {minutes:elapsed - Number(breakMinutes),from,to};
}

export function suggested(job) {
  const local = value => value && DateTime.fromISO(value, {zone:job.timeZone || 'Pacific/Auckland'});
  const began = local(job.checkedInAt);
  const ended = local(job.checkedOutAt);
  return {startDate:began?.toISODate() || job.date, start:began?.toFormat('HH:mm') || job.start,
    finishDate:ended?.toISODate() || (job.end < job.start ? addDays(job.date,1) : job.date),
    finish:ended?.toFormat('HH:mm') || job.end, breakMinutes:'0', notes:''};
}

export function attendance(job, action, workerId, equipment = []) {
  const arrival = action === 'check-in';
  if (!job || job.workerId !== workerId || job.status !== 'confirmed' || job.checkedOutAt ||
      (arrival ? !job.canCheckIn || job.checkedInAt || job.ended :
        action !== 'check-out' || !job.canCheckOut || !job.checkedInAt)) return null;
  const body = {workerId,revision:job.revision ?? 0};
  if (arrival && job.equipmentPolicy?.checkIn) {
    const ids = job.equipmentPolicy.items.map(item => item.itemId);
    if (!ids.every(id => equipment.includes(id))) return null;
    Object.assign(body,{equipmentRevision:job.equipmentPolicy.revision,equipmentItems:ids});
  }
  return {path:'/api/shifts/' + encodeURIComponent(job.id) + '/' + action,body};
}

export function canLog(job, sheet) {
  return job.status === 'confirmed' && (job.ended || !!job.checkedOutAt) && !job.canCheckOut &&
    (!sheet || sheet.status === 'returned');
}

export function submission(job, sheet, fields, id, status) {
  const {startDate,finishDate,start,finish,breakMinutes,notes} = fields;
  return {id,status,path:sheet ? '/api/timesheets/' + encodeURIComponent(sheet.id) + '/resubmit' : '/api/timesheets',
    fields:{startDate,finishDate,start,finish,breakMinutes,notes,mode:'clock',workerId:job.workerId,shiftId:job.id,shiftRevision:job.revision ?? 0,
      ...(sheet && {revision:sheet.revision ?? 0})}};
}

export async function deliver(entry, send, binding) {
  try {
    const {status,data} = await send('POST',entry.path,{...entry.fields,receiptId:entry.id});
    if ([400,409,422].includes(status)) return {status:status === 409 ? 'conflict' : 'correction'};
    if ([401,403].includes(status)) return {status:'locked'};
    const receipt = data?.savedTimeReceipt;
    const sheet = data?.timesheets?.find(s => s.shiftId === entry.fields.shiftId);
    if (status === 200 && binding && data?.workerDraftKey === binding &&
        data?.workers?.length === 1 && data.workers[0].id === entry.fields.workerId &&
        receipt?.id === entry.id && receipt.sheetId && receipt.sheetId === sheet?.id &&
        Number.isFinite(Date.parse(receipt.receivedAt))) return {status:'received',receipt,sheet};
  } catch { /* Preserve the original receipt and body on uncertain delivery. */ }
  return {status:'pending'};
}
