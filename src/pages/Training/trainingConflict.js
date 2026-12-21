import {overlaps} from '../../shared/placements';

export function trainingConflict(job,sessions) {
  return sessions.find(item=>!item.outcome && item.reply !== 'Unable to attend' && overlaps(item,job));
}
