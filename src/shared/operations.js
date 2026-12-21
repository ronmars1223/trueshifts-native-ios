import {DateTime} from 'luxon';
import {addDays, upcoming} from '../pages/Shifts/roster';

export const delays = [5,10,15,20,30,45,60,90,120];
export const statuses = {travelling:'On my way',late:'Running late',clear:'Clear update'};

export function arrivalRequest(data, job, choice) {
  if (!choice || data.workers.length !== 1 || data.workers[0].id !== job.workerId ||
      !data.shifts.includes(job) || job.status !== 'confirmed' || job.canReportArrival !== true ||
      job.checkedInAt || job.checkedOutAt || job.ended || !Object.hasOwn(statuses,choice.state)) return null;
  const {state,minutes} = choice;
  const body = {state,revision:job.revision ?? 0,priorAt:job.arrivalUpdate?.at || ''};
  if (state === 'clear' && !body.priorAt) return null;
  if (state === 'late' && minutes != null) {
    if (!delays.includes(minutes)) return null;
    body.minutes = minutes;
  }
  return {path:'/api/shifts/' + encodeURIComponent(job.id) + '/arrival-update',body};
}

export function schedule(job) {
  const zone = job.timeZone || 'Pacific/Auckland';
  const start = DateTime.fromISO(job.date+'T'+job.start,{zone});
  const end = DateTime.fromISO((job.end < job.start ? addDays(job.date,1) : job.date)+'T'+job.end,{zone});
  return {start,end,minutes:end.diff(start,'minutes').minutes};
}

export function personalWeek(data) {
  if (data.workers.length !== 1) return [];
  const end = addDays(data.today,6);
  return upcoming(data,'confirmed').filter(j => j.date >= data.today && j.date <= end)
    .map(job => ({job,minutes:schedule(job).minutes}));
}

export function estimate(rows, entries, split) {
  if (!rows.length || rows.some(r => !Number.isInteger(r.minutes) || r.minutes <= 0)) return null;
  const lines = split ? rows : [{job:{id:'all'},minutes:rows.reduce((sum,r) => sum+r.minutes,0)}];
  let paid = 0, cents = 0;
  for (const {job,minutes} of lines) {
    const {rate='',unpaid='0'} = entries[job.id] || {};
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(rate.trim()) || +rate <= 0 ||
        !/^\d+$/.test(unpaid.trim()) || +unpaid > minutes) return null;
    const net = minutes - Number(unpaid);
    paid += net;
    cents += Math.round(net * Math.round(Number(rate)*100) / 60);
  }
  return {paid,cents};
}
