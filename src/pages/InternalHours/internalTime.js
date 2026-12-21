import {DateTime} from 'luxon';
import {schedule} from '../../shared/operations';
import {overlaps, placements} from '../../shared/placements';

export const categories = ['Administration','Training','Team meeting','Internal operations','Other internal work'];

export const zones = {'New Zealand':'Pacific/Auckland','Sydney':'Australia/Sydney','Brisbane':'Australia/Brisbane','Perth':'Australia/Perth'};

export function newEntry(date) {
  return {date,place:'New Zealand',start:'09:00',end:'12:00',pause:'15',category:categories[0],note:''};
}

export function checkEntry(entry,entries,data) {
  const {date,start,end,pause,place,category,id} = entry;
  const timeZone = zones[place];
  if (!timeZone || !categories.includes(category) || !DateTime.fromISO(date).isValid || date>data.today)
    return {error:'Choose a work day up to today.'};
  const valid = clock=>/^([01]\d|2[0-3]):[0-5]\d$/.test(clock);
  if (!valid(start) || !valid(end) || start===end) return {error:'Enter different times in 24-hour HH:mm format.'};
  const row = {...entry,timeZone};
  const span = schedule(row);
  if (!span.start.isValid || !span.end.isValid || span.start.toFormat('HH:mm')!==start || span.end.toFormat('HH:mm')!==end)
    return {error:'Check these times against the local clock change.'};
  if (!/^\d{1,4}$/.test(pause) || +pause>=span.minutes || +pause>1439)
    return {error:'Enter an unpaid break shorter than the hours worked.'};
  if (entries.some(other=>other.id!==id && overlaps(row,other)) || placements(data).some(job=>overlaps(row,job)))
    return {error:'This overlaps existing work. Check the date and times.'};
  return {minutes:span.minutes-Number(pause),timeZone};
}
