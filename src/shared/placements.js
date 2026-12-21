import {schedule} from './operations';

export function overlaps(a,b) {
  const left = schedule(a), right = schedule(b);
  return left.start < right.end && right.start < left.end;
}

export function placements(data) {
  if (data.workers.length !== 1) return [];
  return data.shifts.filter(job=>job.workerId===data.workers[0].id && !job.supplierCovered &&
    ['completed','confirmed'].includes(job.status));
}
