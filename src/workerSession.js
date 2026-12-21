// Native 02 rehearsal only. No network transport or screen integration.
// The adapter must obtain this binding from a verified session, never from
// the selected Google account, a saved worker ID or the invitation itself.
const blank = status => Object.freeze({status, worker: null});
const validId = id => typeof id === 'string' && id.trim().length > 0;

function validWorker(binding, data, previous) {
  if (binding?.role !== 'worker' || !validId(binding.workspaceId) ||
      !validId(binding.workerId) || !Number.isSafeInteger(binding.expiresAtMs) ||
      binding.expiresAtMs <= Date.now()) return false;
  if (previous && (previous.workerId !== binding.workerId ||
      previous.workspaceId !== binding.workspaceId ||
      previous.expiresAtMs <= Date.now())) return false;
  return data?.access?.secured === true && !data.team && !data.workerAccess &&
    Array.isArray(data.workers) && data.workers.length === 1 &&
    data.workers[0]?.id === binding.workerId;
}

// clearPrivate must synchronously drop private stores, drafts and pending views.
// The adapter owns credential lifecycle. Never publish raw responses or errors.
export function createWorkerSession(clearPrivate) {
  const listeners = new Set();
  let state = blank('signedOut');
  let adapter = null;
  let previous = null;
  let generation = 0;
  let timeout;

  function publish(next) {
    state = next;
    listeners.forEach(notify => notify());
  }

  function lock(status, forget = false) {
    generation++;
    clearTimeout(timeout);
    if (forget) {
      adapter = null;
      previous = null;
    }
    state = blank(status);
    clearPrivate();
    listeners.forEach(notify => notify());
  }

  function expire() {
    if (!state.worker) return;
    const remaining = state.worker.expiresAtMs - Date.now();
    if (remaining <= 0) lock('signedOut', true);
    else timeout = setTimeout(expire, Math.min(remaining, 2147483647));
  }

  function fail(status) {
    if ([401, 403, 410].includes(status)) lock('signedOut', true);
    else lock('unavailable');
    return null;
  }

  // Discard late successes and failures alike when the account changes.
  async function verify() {
    const ticket = generation;
    if (previous && previous.expiresAtMs <= Date.now()) return fail(401);
    let response;
    try {
      response = await adapter.verify();
    } catch (error) {
      return ticket === generation ? fail(error?.status) : null;
    }
    if (ticket !== generation) return null;
    if (response?.status !== 200) return fail(response?.status);
    if (!validWorker(response.binding, response.data, previous)) return fail(401);
    const {workspaceId, workerId, expiresAtMs} = response.binding;
    previous = Object.freeze({workspaceId, workerId, expiresAtMs});
    clearTimeout(timeout);
    publish(Object.freeze({status: 'ready', worker: previous}));
    expire();
    return ticket === generation ? response.data : null;
  }

  async function revalidate() {
    if (!adapter) return false;
    lock('checking');
    return Boolean(await verify());
  }

  return {
    get: () => state,
    subscribe(notify) { listeners.add(notify); return () => listeners.delete(notify); },
    connect(next) {
      previous = null;
      adapter = next;
      if (!adapter) {
        lock('signedOut', true);
        return Promise.resolve(false);
      }
      return revalidate();
    },
    suspend() { if (adapter) lock('locked'); },
    revalidate,
    async readWorkspace() { return state.worker ? verify() : null; },
    async signOut() {
      const old = adapter;
      lock('signedOut', true);
      if (!old) return true;
      try { return await old.signOut() === true; }
      catch { return false; }
    },
  };
}
