import {chatPath,readPath} from '../pages/Inbox/inbox';

// Fictional server. Membership and read positions never come from the composer.
export function inboxDemo(workers) {
  const key = 'demo-crew-1';
  const title = 'Job 2701 · Harbour Logistics';
  let crew = ['w1','w2'];
  let serial = 0;
  const rooms = [];
  const records = new Map();
  const now = () => new Date().toISOString();
  const name = id => workers.find(w => w.id === id)?.name || 'Agency';
  const eligible = id => crew.includes(id);
  const current = r => !r.job || (r.members.length === crew.length && crew.every(id => r.members.includes(id)));
  const visible = (id,r) => r.members.includes(id) && (!r.job || eligible(id));
  function create(title,members,kind) {
    const r = {id:'r' + ++serial,title,members:[...members],posts:[],seen:{},...kind};
    rooms.push(r);
    return r;
  }
  function post(room,author,message) {
    room.posts.push({name:name(author),author,agency:author === 'agency',message,at:now()});
  }
  post(create('Staff updates',['w1','w2'],{}),'agency','Please check your roster for the latest arrival details.');
  function notices(id) {
    if (!records.has(id)) records.set(id,[
      {id:'news',group:'announcement',title:'Site briefing',message:'Read the site instructions before each shift. Check in with the crew lead on arrival.',action:true,at:now()},
      ...(id === 'w1' ? [
        {id:'job',group:'shift',title:'Shift confirmed',detail:'Harbour Logistics · Job 2701',view:'upcoming',at:now()},
        {id:'hours',group:'timesheet-reminder',title:'Confirm your hours',detail:'Check your finish time and unpaid break.',action:true,view:'time-log',at:now()},
      ] : []),
    ]);
    return records.get(id);
  }
  function snapshot(id) {
    const conversations = rooms.filter(r => visible(id,r)).map(r => ({
      id:r.id,title:r.title,closed:!!r.closed || !current(r),count:r.posts.length,
      names:r.members.map(name),unread:r.posts.slice(r.seen[id] || 0).filter(p => p.author !== id).length,
      posts:r.posts.slice(-50).map(({author,...content}) => content),
    })).sort((a,b) => b.posts.at(-1).at.localeCompare(a.posts.at(-1).at));
    return {inbox:notices(id).map(n => ({...n})),conversations,
      chatJobs:eligible(id) ? [{key,title,count:crew.length}] : []};
  }
  function session(id) {
    return async (method,path,body) => {
      if (!workers.some(w => w.id === id)) return {status:401};
      const ok = () => ({status:200,data:snapshot(id)});
      if (method === 'GET' && path === '/api/workspace') return ok();
      if (method !== 'POST') return {status:404};
      if (path === readPath) {
        const rows = body.ids.map(k => notices(id).find(n => n.id === k));
        if (rows.some(n => !n) || (body.confirmed && (rows.length !== 1 ||
            rows[0].group !== 'announcement' || !rows[0].openedAt))) return {status:409};
        rows.forEach(n => {
          n.readAt ||= now();
          if (body.opened) n.openedAt ||= now();
          if (body.confirmed) { n.acknowledgedAt = now(); n.action = false; }
        });
        return ok();
      }
      if (path !== chatPath) return {status:404};
      let room = rooms.find(r => r.id === body.room);
      if (body.poll) {
        if (room && visible(id,room) && Number.isSafeInteger(body.seen) &&
            body.seen > (room.seen[id] || 0) && body.seen <= room.posts.length) room.seen[id] = body.seen;
        const {conversations,chatJobs} = snapshot(id);
        return {status:200,data:{conversations,chatJobs}};
      }
      if (!body.message?.trim() || body.message.length > 1500) return {status:400};
      if (body.room && (!room || !visible(id,room))) return {status:403};
      if (room && (room.closed || !current(room))) return {status:409};
      if (body.job) {
        if (!eligible(id) || body.job !== key) return {status:403};
        room = rooms.find(r => r.job === key && current(r) && !r.closed) || create(title,crew,{job:key});
      }
      room ||= rooms.find(r => r.direct === id && !r.closed) || create('Agency · ' + name(id),[id],{direct:id});
      post(room,id,body.message);
      return ok();
    };
  }
  return {snapshot,session,
    reassign() { crew = ['w1','w3']; },
    reply(id,roomId) {
      const room = rooms.find(r => r.id === roomId && visible(id,r) && current(r) && !r.closed);
      if (room) post(room,'agency','Thanks, your message reached the agency.');
    },
  };
}
