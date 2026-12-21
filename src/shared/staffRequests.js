import {DateTime} from 'luxon';
import {addDays} from '../pages/Shifts/roster';
import {schedule} from './operations';

export const leaveTypes = {annual:'Annual holiday',sick:'Sick leave',bereavement:'Bereavement leave',
  alternative:'Alternative holiday taken',unpaid:'Unpaid leave',other:'Other leave'};
export const types = {unavailable:'Unavailable',available:'Available'};
export const zones = ['Pacific/Auckland','Australia/Sydney','Australia/Brisbane','Australia/Perth'];
export const validDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && DateTime.fromISO(d,{zone:'utc'}).isValid;
export const validTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

function instant(date,time,zone) {
  const dt = DateTime.fromISO(date+'T'+time,{zone});
  return dt.isValid && dt.toFormat('HH:mm') === time && dt.getPossibleOffsets().length === 1 ? +dt : NaN;
}

export function windows(period) {
  const {from,to,start,end,partial,zone} = period;
  if (!validDate(from) || !validDate(to) || to < from || to > addDays(from,365) || !zones.includes(zone)) return [];
  if (!partial) return [[instant(from,'00:00',zone),instant(addDays(to,1),'00:00',zone)]];
  if (!validTime(start) || !validTime(end) || start === end) return [];
  const times = [];
  for (let d=from;d<=to;d=addDays(d,1)) {
    const range = [instant(d,start,zone),instant(end < start ? addDays(d,1) : d,end,zone)];
    if (!range.every(Number.isFinite)) return [];
    times.push(range);
  }
  return times;
}

export function periodRequest(period,data,history,id) {
  const {leave,from,to,kind,partial,start,end,note} = period;
  const dates = windows(period);
  if (!dates.length || !Object.hasOwn(leave ? leaveTypes : types,kind) || note.length>500 ||
      (leave ? partial && (to !== from || end <= start) : from < data.today || to > addDays(from,90)))
    return {error:'Check the dates and local times, including daylight saving.'};
  const intersects = ([a,b]) => dates.some(([x,y]) => x < b && a < y);
  const conflicts = data.shifts.filter(j => {
    if (j.workerId !== data.workers[0]?.id || j.status !== 'confirmed' || j.ended || j.checkedOutAt) return false;
    const range = schedule(j);
    return intersects([+range.start,+range.end]);
  });
  if (history.some(h => h.leave === leave && ['pending','approved'].includes(h.status) &&
      (leave ? windows(h).some(intersects) : h.kind === kind && h.from === from && h.to === to &&
        h.partial === partial && (!partial || h.start === start && h.end === end))))
    return {error:'Check the existing request for these dates.',conflicts};
  const times = partial ? {partial:leave ? 'yes' : true,start,end} : {};
  const body = leave ? {type:kind,from,to,...times,submission:id,requestNote:note.trim()} :
    {kind,from,to,...times,partial:!!partial,receiptId:id,note:note.trim()};
  return {path:leave ? '/api/worker-leave' : '/api/availability',body,conflicts};
}

export function withdrawal(record,today) {
  if (record.status !== 'pending' && !(record.status === 'approved' && record.kind === 'available' &&
      !record.leave && record.to >= today)) return null;
  const id = encodeURIComponent(record.id);
  return {path:record.leave ? '/api/worker-leave/'+id+'/withdraw' : '/api/availability/'+id+'/cancel',
    body:{revision:record.revision}};
}

export function payRequest(payHistory,source,note) {
  const value = note.trim();
  if (!payHistory || !value || value.length > 800) return null;
  if (source.messages) {
    if (!payHistory.queries.includes(source) || source.state !== 'answered' || source.messages.length >= 30) return null;
    return {path:'/api/worker-pay/queries/'+encodeURIComponent(source.id)+'/reply',
      body:{revision:source.revision,note:value}};
  }
  for (const run of payHistory.runs) for (const entry of run.items) {
    if (entry.lines.includes(source) && !payHistory.queries.some(q => q.batchId === run.id &&
        q.sheetId === entry.sheetId && q.line === source.index)) return {path:'/api/worker-pay/queries',
      body:{batchId:run.id,sheetId:entry.sheetId,line:source.index,note:value}};
  }
  return null;
}

export function demoStaff(worker) {
  const enabled = worker.id === 'w1';
  return {requests:[],received:false,gearRequest:null,read:false,ack:false,form:null,
    payHistory:enabled ? {runs:[{id:'run1',number:'Test run 01',items:[{date:'2026-12-16',sheetId:'prev',
      lines:[{index:0,label:'Ordinary hours',description:'7h 30m · NZD $187.50'}]}]}],queries:[]} : null};
}
