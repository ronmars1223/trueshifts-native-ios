import {addDays} from '../Shifts/roster';

export const meanings = ['Unsatisfactory','Needs improvement','Meets expectations','Good','Excellent'];
export function ratingLabel(score) {
  return Number.isInteger(score) && meanings[score - 1]
    ? `${score} ${score === 1 ? 'star' : 'stars'} · ${meanings[score - 1]}` : '';
}

export function outcome(row) {
  if (row.decision === 'exclude') return 'Excluded from averages';
  if (row.decision === 'retain') return 'Rating retained';
  return row.concern ? 'Under review' : null;
}

export const validConcern = text => typeof text === 'string' && !!text.trim() && text.length <= 600;

function stats(rows) {
  return {count: rows.length, mean: rows.length
    ? (rows.reduce((sum, row) => sum + row.score, 0) / rows.length).toFixed(1) : null};
}

export function project(data, worker) {
  if (!worker || data?.workers?.length !== 1 || data.workers[0].id !== worker ||
      !Array.isArray(data.performance) || !/^\d{4}-\d{2}-\d{2}$/.test(data.today)) {
    throw new Error('Invalid worker snapshot');
  }
  // Only worker-visible fields enter state, even if the upstream projection changes.
  const history = data.performance.filter(r => ratingLabel(r.score) &&
      (r.workerId == null || r.workerId === worker))
    .map(({id, date, client, site, role, score, comment, decision, concern, response}) =>
      ({id, date, client, site, role, score, comment, decision, concern, response}))
    .sort((a,b) => b.date.localeCompare(a.date));
  const counted = history.filter(r => r.decision !== 'exclude');
  const since = addDays(data.today, -29);
  return {name: data.workers[0].name, history, overall: stats(counted),
    recent: stats(counted.filter(r => r.date >= since && r.date <= data.today))};
}

const blank = {snapshot: null, selection: null, draft: '', busy: false, notice: ''};

// A session transport accepts (method, path, body) and returns {status, data}.
// Keep this instance scoped to one profile. Replacing a session invalidates late replies.
export function createProfile() {
  let state = blank;
  let session = null;
  const listeners = new Set();
  function set(changes) {
    state = {...state, ...changes};
    listeners.forEach(fn => fn());
  }
  function clear(notice = '') {
    session = null;
    set({...blank, notice});
  }
  const closeReview = () => { if (!state.busy) set({selection: null, draft: ''}); };

  async function run(body) {
    if (!session || state.busy) return;
    const active = session;
    set({busy: true, notice: ''});
    try {
      let result, confirmed = false;
      if (body) {
        try {
          result = await active.send('POST', '/api/ratings/concern', body);
          confirmed = result?.status === 200;
        } catch { /* Reconcile via GET. Never automatically repeat a POST. */ }
        if (session !== active) return;
      }
      if (!result || ![200, 401, 403].includes(result.status)) {
        result = await active.send('GET', '/api/workspace');
      }
      if (session !== active) return;
      if ([401, 403].includes(result.status)) return clear('Session ended. Sign in again.');
      if (result.status !== 200) throw new Error('Refresh failed');
      let snapshot;
      try { snapshot = project(result.data, active.worker); }
      catch { return clear('Profile unavailable. Sign in again.'); }
      let notice = '';
      if (body) {
        const updated = snapshot.history.find(row => row.id === body.id);
        if (!updated || !outcome(updated)) notice = 'Delivery unconfirmed. Check the rating before trying again.';
        else notice = confirmed ? 'Concern submitted for review.' : 'Updated from the latest rating history.';
      }
      set({...blank, snapshot, notice});
    } catch {
      if (session === active) set({...blank, notice: 'Can’t verify this profile. Reconnect to refresh.'});
    }
  }

  return {
    get: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    clear,
    connect(worker, send) {
      clear();
      session = {worker, send};
      return run();
    },
    refresh: () => run(),
    review(id) {
      const row = state.snapshot?.history.find(r => r.id === id);
      if (!state.busy && row && !outcome(row)) set({selection: row, draft: ''});
    },
    edit(text) { if (state.selection && !state.busy) set({draft: text}); },
    closeReview,
    submit() {
      const {selection, draft} = state;
      if (state.busy || !selection || outcome(selection) || !validConcern(draft)) return;
      return run({id: selection.id, concern: draft.trim()});
    },
  };
}
