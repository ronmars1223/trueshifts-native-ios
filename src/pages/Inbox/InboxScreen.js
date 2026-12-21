import React, {useEffect,useState,useSyncExternalStore} from 'react';
import {AppState,BackHandler,Linking,ScrollView,Text,TextInput,View} from 'react-native';
import {Scene, Transition} from '../../components/Motion';
import {Button,Chip,ChoiceStrip,TintedText,Header,Menu,useTheme} from '../../components/ui';
import {jobKey,roomKey,localStamp} from './inbox';
import {askPermission,device} from '../../services/staffAlerts';

const labels = {shift:'Shifts','current-offer':'Shifts',time:'Hours','timesheet-reminder':'Hours',
  'timesheet-due':'Hours',announcement:'Announcements',document:'Documents','document-reminder':'Documents',
  training:'Training','training-result':'Training','training-cancelled':'Training',equipment:'Equipment',
  onboarding:'Onboarding','onboarding-schedule':'Onboarding',credential:'Credentials',availability:'Availability',
  leave:'Leave',pay:'Pay',safety:'Safety','safety-outcome':'Safety',form:'Forms'};
const group = item => labels[item.group] || 'Updates';

function Alerts() {
  const s = useTheme();
  const [status,set] = useState('');
  const [allowed,allow] = useState(false);
  useEffect(() => {
    const refresh = () => device?.permission().then(allow).catch(() => allow(false));
    refresh();
    const sub = AppState.addEventListener('change',state => { if (state === 'active') refresh(); });
    return () => sub.remove();
  },[]);
  async function enable() {
    try {
      const granted = await askPermission();
      allow(granted);
      set(granted ? 'Local alerts allowed.' : 'Alerts blocked. You can still use Inbox.');
    } catch { set('Alerts unavailable. Inbox still works.'); }
  }
  async function preview() {
    try {
      if (await device.permission() && await device.preview()) { set('Local test sent.'); return; }
    } catch {}
    set('Check notification permissions in Settings.');
  }
  return <Transition style={s.card}>
    <Text style={s.title}>Private alerts</Text>
    <Text style={s.body}>Only a generic reminder appears on your lock screen. Check Inbox for details.</Text>
    <View style={s.soft}>
      <Text style={s.bold}>True Shifts</Text>
      <Text style={s.body}>Open your inbox for an update.</Text>
    </View>
    <Text style={s.note}>This preview supports local tests. Agency push delivery is awaiting setup.</Text>
    {!!status && <Text style={s.bold} accessibilityLiveRegion="polite">{status}</Text>}
    {allowed ? <Button title="Send local test" type="primary" onPress={preview} /> :
      <Button title="Allow notifications" type="primary" onPress={enable} />}
    <Button title="Notification settings" onPress={() => Linking.openSettings().catch(() => set('Open Settings on this device.'))} />
  </Transition>;
}

export function Inbox({store,demo,worker,switchWorker,close,visit}) {
  const s = useTheme();
  const {data,draft,target,busy,error} = useSyncExternalStore(store.subscribe,store.get);
  const [tab,setTab] = useState(target ? 'Chats' : 'Notices');
  const [mode,setMode] = useState('Unread');
  const [filter,filterBy] = useState('All types');
  const [notice,show] = useState('');
  const [menu,choose] = useState('');
  const [active,activate] = useState(!AppState.currentState || AppState.currentState === 'active');
  const [jobs,start] = useState(false);
  const room = data?.conversations.find(r => roomKey(r.id) === target);
  const job = data?.chatJobs.find(j => jobKey(j.key) === target);
  const item = data?.inbox.find(n => n.id === notice);

  useEffect(() => {
    const sub = AppState.addEventListener('change',state => {
      if (state !== 'active') store.pause();
      activate(state === 'active');
    });
    return () => { sub.remove(); store.pause(); };
  },[store]);
  useEffect(() => {
    if (!active) return;
    if (tab === 'Chats') store.rendered(room?.id,room?.count);
    store.poll();
    const timer = setInterval(store.poll,4000);
    return () => clearInterval(timer);
  },[active,store,tab,room?.id,room?.count,room?.unread]);
  function change(next) {
    store.open(); show(''); start(false); setTab(next);
  }
  function back() {
    if (busy) return;
    if (target || item || jobs) change(tab);
    else close();
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress',() => {back(); return true;});
    return () => sub.remove();
  });
  if (!data) return <Transition style={s.card}><Text style={s.body}>Sign in to refresh your inbox.</Text><Button title="Back" onPress={close} /></Transition>;
  if (!active) return <View style={s.page} />;
  const unread = data.inbox.filter(n => !n.readAt);
  const count = data.conversations.reduce((n,r) => n+r.unread,0);
  const rows = data.inbox.filter(n => (mode === 'Unread' ? !n.readAt : mode === 'Needs action' ? n.action : true)
    && (filter === 'All types' || group(n) === filter));
  const controls = [...demo.workers.map(w => w.name),...(room && !room.closed ? ['Agency reply'] : []),
    'Replace Sam with Alex','Sign out of demo'];
  function simulate(name) {
    if (name === 'Agency reply') { demo.mail.reply(worker.id,room.id); return; }
    if (name === 'Replace Sam with Alex') { demo.mail.reassign(); store.poll(); return; }
    const id = demo.workers.find(w => w.name === name)?.id;
    if (id === worker.id) return;
    store.clear();
    switchWorker(id || null);
  }
  const counts = {Notices:unread.length,Chats:count};
  return <View style={s.flex}>
    <Header title="Inbox" back={back} disabled={busy}>
      {tab === 'Notices' && !item && !!unread.length &&
        <Button title="Mark all as read" style={s.toolbarButton} disabled={busy} onPress={() => store.mark(unread.map(n => n.id))}>
          <Text style={s.toolbarLabel}>Mark all read</Text>
        </Button>}
    </Header>
    {!!menu && <Menu title={menu} close={() => choose('')}
      value={menu === 'Notice type' ? filter : undefined}
      choices={menu === 'Demo worker' ? controls : ['All types',...new Set(data.inbox.map(group))]}
      choose={menu === 'Demo worker' ? simulate : filterBy} />}
    <Scene screen={tab+target+notice+jobs+mode+filter} style={s.flex}>
    <ScrollView key={tab+target+notice+jobs} contentContainerStyle={[s.inset,{maxWidth:620,width:'100%',alignSelf:'center'}]}
      keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={[s.row,s.segments]}>
        {['Notices','Chats','Alerts'].map(name => <Button key={name} title={name}
          accessibilityState={{selected:tab === name}} disabled={busy} onPress={() => change(name)}
          hitSlop={{top:6,bottom:6}} style={[s.segment,name === tab && s.segmentActive]}>
          <TintedText style={[s.body,{fontSize:14,fontWeight:name === tab ? '600' : '400',textAlign:'center'}]} color={name === tab ? s.bold.color : s.body.color}>
            {name}{counts[name] ? ' · '+counts[name] : ''}
          </TintedText>
        </Button>)}
      </View>
      {!!error && <Text style={s.body} accessibilityRole="alert">{error}</Text>}
      {tab === 'Alerts' ? <Alerts /> : tab === 'Notices' ? item ?
        <Transition style={s.card}>
          <Text style={s.label}>{group(item)}</Text>
          <Text style={s.title}>{item.title}</Text>
          <Text style={s.note}>{item.at && localStamp(item.at)}</Text>
          <Text style={s.body}>{item.message || item.detail}</Text>
          {item.group === 'announcement' && (item.action ?
            <Button type="primary" title="Acknowledge announcement" disabled={busy || !item.openedAt}
              onPress={() => store.mark([item.id],'confirmed')} /> :
            !!item.acknowledgedAt && <Text style={s.bold}>Acknowledged</Text>)}
          {!!item.view && <Button title={item.view === 'time-log' ? 'Open hours' : 'View roster'}
            type="primary" onPress={() => visit(item.view)} />}
        </Transition> : <>
          <ChoiceStrip style={{marginRight:-20}}
            contentContainerStyle={[s.row,{paddingRight:20}]}>
            {['Unread','Needs action','All notices'].map(name => <Chip title={name} key={name}
              label={name === 'All notices' ? 'All' : name} disabled={busy} selected={mode === name} onPress={() => setMode(name)}/>)}
            <Chip title={filter} label={(filter === 'All types' ? 'Type' : 'Type: '+filter)+' ▾'}
              style={{borderColor:s.active.color}} onPress={() => choose('Notice type')}/>
          </ChoiceStrip>
          {!rows.length && <Text style={s.body}>No notices in this view</Text>}
          {rows.map(n => <Button card key={n.id} title={'Open ' + n.title} disabled={busy}
            style={[s.card,{alignItems:'stretch',paddingHorizontal:18,gap:5}]}
            accessibilityHint={[group(n),n.detail,n.action && 'Needs action'].filter(Boolean).join(', ')}
            onPress={async () => {if (await store.mark([n.id],'opened')) show(n.id);}}>
            <View style={[s.between,{flexWrap:'wrap'}]}>
              <Text style={s.dim}>{group(n)}</Text>
              <Text style={s.dim}>{n.at ? localStamp(n.at) : n.date}</Text>
            </View>
            <Text style={s.bold}>{n.title}</Text>
            {!!n.detail && <Text style={s.note}>{n.detail}</Text>}
            {!!n.action && <Text style={s.note}>Needs action{n.group === 'announcement' ? ' · Open to acknowledge' : ''}</Text>}
          </Button>)}
        </> : target ? <>
          <Text style={s.title}>{room?.title || job?.title || 'Message agency'}</Text>
          <Text style={s.note}>{room ? 'Agency management and ' + room.names.join(', ') :
            job ? job.count + ' confirmed crew and agency management' : 'Private conversation with agency management'}</Text>
          {room?.posts.map((p,i) => <Transition key={i} style={s.card}>
            <Text style={s.label}>{p.name}{p.agency ? ' · Agency' : ''}</Text>
            <Text style={s.body}>{p.message}</Text>
            <Text style={s.note}>{localStamp(p.at)}</Text>
          </Transition>)}
          {room?.closed ? <Text style={s.bold}>Conversation closed</Text> :
            <Transition style={s.card}>
              <TextInput multiline accessibilityLabel="Message" placeholder="Write a message" maxLength={1500}
                style={s.field} editable={!busy} value={draft} onChangeText={store.edit} />
              <Button title="Send" disabled={busy || !draft.trim()} type="primary" onPress={store.submit} />
            </Transition>}
        </> : jobs ? <>
          <Text style={s.title}>Confirmed crew</Text>
          {!data.chatJobs.length && <Text style={s.body}>No eligible jobs. At least two confirmed crew members are required.</Text>}
          {data.chatJobs.map(j => <Button key={j.key} title={j.title + ' · ' + j.count + ' crew'}
            type="soft" onPress={() => {start(false); store.open(jobKey(j.key));}} />)}
        </> : <>
          <Transition style={s.hero}>
            <Text style={s.title}>Crew messages</Text>
            <Text style={[s.note,s.summary]}>Group members and agency management can see messages. Keep private details out of chat.</Text>
          </Transition>
          <Button title="Start job chat" type="primary" onPress={() => start(true)} />
          <Button title="Message agency" type="soft" onPress={() => store.open('agency')} />
          {data.conversations.map(r => <Transition key={r.id} style={s.card}>
            <Text style={s.note}>{r.closed ? 'Closed · ' : ''}{r.unread ? r.unread + ' unread' : 'Read'}</Text>
            <Button title={r.title} onPress={() => store.open(roomKey(r.id))} style={{alignItems:'flex-start'}} />
            <Text style={s.note}>{r.posts.at(-1)?.name} · {localStamp(r.posts.at(-1)?.at)}</Text>
          </Transition>)}
        </>}
      <Button title="Demo worker" disabled={busy} onPress={() => choose('Demo worker')}>
        <Text style={s.label}>{worker.name} ▾</Text>
      </Button>
    </ScrollView>
    </Scene>
  </View>;
}
