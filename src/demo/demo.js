import {inboxDemo} from './inboxDemo';
import fixtures from './fixtures/performance.json';
import {validConcern, outcome} from '../pages/Profile/performance';

// Fictional server only. No profile is selected by device data in a hosted session.
export function createDemo() {
  const records = JSON.parse(JSON.stringify(fixtures));
  return {
    mail: inboxDemo(records.map(r => r.workers[0])),
    workers: records.map(r => r.workers[0]),
    session(worker) {
      const data = records.find(r => r.workers[0].id === worker);
      return async (method, path, body) => {
        if (!data) return {status: 403};
        if (method === 'POST' && path === '/api/ratings/concern') {
          const row = data.performance.find(r => r.id === body.id);
          if (!row) return {status: 404};
          if (outcome(row)) return {status: 409};
          if (!validConcern(body.concern)) return {status: 400};
          row.concern = body.concern.trim();
        } else if (method !== 'GET' || path !== '/api/workspace') return {status: 404};
        return {status: 200, data};
      };
    },
  };
}
