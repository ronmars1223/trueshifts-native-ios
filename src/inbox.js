export const chatPath = '/api/announcements/chat';
export const readPath = '/api/worker-inbox/read';
export const unread = data => data.inbox.filter(n => !n.readAt).length +
  data.conversations.reduce((n,r) => n + r.unread,0);
export const localStamp = at => new Date(at).toLocaleString(undefined,{
  month:'short',day:'numeric',hour:'numeric',minute:'2-digit',
});
export const roomKey = id => 'room:' + id;
export const jobKey = key => 'job:' + key;

export function createInbox(initial, send) {
  const listeners = new Set();
  const drafts = new Map();
  let generation = 0;
  let polling = false;
  let rendered = null;
  let state = {data:initial,target:'',draft:'',busy:false,error:''};
  function update(patch) {
    state = {...state,...patch};
    listeners.forEach(fn => fn());
  }
  function open(target = '') {
    rendered = null;
    update({target,draft:drafts.get(target) || '',error:''});
  }
  function apply(data) {
    const valid = new Set(['agency','',...data.conversations.filter(r => !r.closed).map(r => roomKey(r.id)),
      ...data.chatJobs.map(j => jobKey(j.key))]);
    for (const key of drafts.keys()) if (!valid.has(key)) drafts.delete(key);
    const missing = !valid.has(state.target);
    const closed = data.conversations.some(r => roomKey(r.id) === state.target && r.closed);
    if (missing) rendered = null;
    update({data,error:missing ? 'This conversation is no longer available.' :
      state.error.startsWith('Delivery unconfirmed') ? state.error : '',
      ...(missing && {target:closed ? state.target : '',draft:''})});
  }
  function clear() {
    generation++;
    drafts.clear();
    rendered = null;
    update({data:null,target:'',draft:'',busy:false,error:''});
  }
  async function poll() {
    if (polling || state.busy || !state.data) return;
    polling = true;
    const ticket = generation;
    try {
      const marker = rendered && state.target === roomKey(rendered.room) ? rendered : {};
      const result = await send('POST',chatPath,{poll:true,...marker});
      if (ticket !== generation) return;
      if ([401,403].includes(result.status)) return clear();
      if (result.status !== 200) throw Error();
      apply({...state.data,conversations:result.data.conversations,chatJobs:result.data.chatJobs});
    } catch {
      if (ticket === generation) update({error:'Reconnecting…'});
    } finally { polling = false; }
  }
  async function write(path,body) {
    if (state.busy || !state.data) return false;
    const ticket = ++generation;
    const key = state.target;
    update({busy:true,error:''});
    try {
      const result = await send('POST',path,body);
      if (ticket !== generation) return false;
      if (result.status === 401) { clear(); return false; }
      if ([403,409].includes(result.status)) {
        const refreshed = await send('GET','/api/workspace');
        if (ticket !== generation) return false;
        if (refreshed.status !== 200) { clear(); return false; }
        apply(refreshed.data);
        update({error:'Access or crew changed. Check the latest Inbox.'});
        return false;
      }
      if (result.status !== 200) throw Error();
      apply(result.data);
      if (path === chatPath) {
        drafts.delete(key);
        if (state.target === key) open();
      }
      return true;
    } catch {
      if (ticket === generation) update({error:'Delivery unconfirmed. Check for updates before retrying.'});
      return false;
    } finally { if (ticket === generation) update({busy:false}); }
  }
  return {
    get:() => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    open, clear, poll,
    pause() { rendered = null; if (!state.busy) generation++; },
    rendered(room,count) { rendered = room ? {room,seen:count} : null; },
    edit(draft) {
      if (!state.target || state.busy) return;
      drafts.set(state.target,draft);
      update({draft});
    },
    submit() {
      const {data,target,draft} = state;
      const message = draft.trim();
      if (!message || message.length > 1500 || !data) return;
      const job = data.chatJobs.find(j => jobKey(j.key) === target);
      const room = data.conversations.find(r => roomKey(r.id) === target && !r.closed);
      if (job) return write(chatPath,{job:job.key,message});
      if (room) return write(chatPath,{room:room.id,message});
      if (target === 'agency') return write(chatPath,{message});
    },
    mark(ids,flag) { return write(readPath,{ids,...(flag && {[flag]:true})}); },
  };
}
