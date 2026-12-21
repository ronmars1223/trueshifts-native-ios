import {reviewDemo} from '../../demo/reviewDemo';
import {reviewPages} from '../../navigation/ReviewPages';
import {trainingConflict} from '../Training/trainingConflict';
import {WorkerBackup,checkDemoReturn} from '../WebBackup/BackupSheet';
import {StaffTools} from '../../navigation/StaffTools';
import {demoStaff} from '../../shared/staffRequests';
import {hourVault} from '../../services/hourVault';
import React, {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {ActivityIndicator, AppState, RefreshControl, Text, View, ScrollView, useWindowDimensions} from 'react-native';
import {Profile} from '../Profile/Profile';
import {Icon} from '../../components/Icon';
import {Scene, Transition} from '../../components/Motion';
import {Navigation} from '../../navigation/Navigation';
import {OpenWork} from './OpenWork';
import {Button, Chip, ChoiceStrip, TintedText, Menu, useTheme} from '../../components/ui';
import {addDays, dateText, jobs, roster, upcoming} from './roster';
import {rosterDemo} from '../../demo/rosterDemo';
import {ConfirmAction, ShiftCard} from './ShiftCard';

import {tourSteps} from '../Help/learning';
import {useTour, TourCard} from '../Help/Tour';
import {Inbox} from '../Inbox/InboxScreen';
import {createInbox,unread} from '../Inbox/inbox';
import {HoursScreen} from '../Hours/HoursScreen';
import {Help} from '../Help/Help';

const modes = {Roster: '', Startup: 'Starting True Shifts…', 'Update required': 'Update required to continue', Loading: 'Loading shifts…', Empty: 'No shifts on this date',
  Offline: 'You’re offline', Error: 'Couldn’t load shifts'};

function Spot({id, active, anchor, children}) {
  const focus = id === active;
  return <View ref={focus ? anchor : null} collapsable={false} testID={focus ? 'highlight-' + id : undefined}>
    {children}
    {focus && <View pointerEvents="none" style={{position:'absolute', top:-4, bottom:-4, left:-4, right:-4,
      borderRadius: 14, borderWidth: 3, borderColor: '#f3a51e', backgroundColor: '#f3a51e15'}} />}
  </View>;
}

export function Today({route,go,changeAccount, worker, workspace, switchWorker, demo}) {
  const s = useTheme();
  const [mail] = useState(() => createInbox(demo.mail.snapshot(worker.id),demo.mail.session(worker.id)));
  const messages = useSyncExternalStore(mail.subscribe,mail.get);
  const total = messages.data ? unread(messages.data) : 0;
  const [service, setService] = useState(() => rosterDemo(worker));
  const {store} = service;
  const {data, busy, notice, detail, retry} = useSyncExternalStore(store.subscribe, store.get);
  const [selected, setDay] = useState(roster.today);
  const [first, setFirst] = useState(roster.today);
  const week = Array.from({length: 7}, (_, i) => addDays(first, i));
  const [expanded, expand] = useState(null);
  const [pending, confirm] = useState(null);
  const [tab, setTab] = useState('My week');
  const [mode, setMode] = useState('Roster');
  const [menu, showMenu] = useState(false);
  const [savingHours,setSavingHours] = useState(false);
  const hours = route === 'Hours';
  const help = route === 'How to use the app';
  const home = () => go('Shifts');
  const openProfile = () => go('Profile');
  const [more, setMore] = useState(false);
  const scope = JSON.stringify([workspace,worker.id]);
  const [review,setReview] = useState(()=>reviewDemo(worker,roster.today));
  const [backup,showBackup] = useState(false);
  const openBackup = ()=>showBackup(true);
  const [staff,saveStaff] = useState(() => demoStaff(worker));
  const [sheets,saveSheets] = useState({});
  useEffect(() => {
    if (hours) return;
    let current = true;
    const vault = hourVault(scope);
    Promise.all([vault.read('device',{}),vault.read('agency',{})]).then(([device,agency]) => {
      if (!current) return;
      saveSheets(Object.fromEntries(Object.entries(agency.sheets || {}).filter(([id]) => !device.entries?.[id])));
      service.attendance(device.events || {},device.finished);
    }).catch(() => {
      if (current) {saveSheets({}); service.lockTravel();}
    });
    return () => {current=false;};
  },[scope,service,hours]);
  async function afterBrowser() {
    const verified = await checkDemoReturn({demo,worker,service,vault:hourVault(scope)});
    saveSheets(verified);
    confirm(null);
    expand(null);
  }
  const anchor = useRef(null);
  const body = useRef(null);
  const scroll = useRef(null);
  const viewport = useRef(0);
  const offset = useRef(0);
  const position = useRef(0);
  const {width, height, fontScale} = useWindowDimensions();
  const dayWidth = Math.max(44, Math.floor((Math.min(width, 620) - 74) / 7), Math.ceil(37 * fontScale));
  const list = data ? jobs(data, selected) : [];
  const offers = data ? upcoming(data, 'offered') : [];
  const confirmed = data ? upcoming(data, 'confirmed') : [];
  const changes = data?.inbox.filter(n => ['shift','current-offer','cover'].includes(n.group)) || [];
  const tabs = ['My week', 'Upcoming', 'Offers', 'Open work', 'Swaps', 'Changes'];
  const counts = {'Offers':offers.length, 'Open work':data?.openWork.filter(i => i.canRequest).length,
    'Swaps':data?.swaps.length};
  const events = ['Fill next offer elsewhere', 'Cancel next offer', 'Change next shift','Require vest for offer','Overnight travel'];

  const tour = useTour(workspace, worker.id, tourSteps(list));
  const active = tour.current?.id;
  const spot = {active, anchor};

  function center() {
    if (active === 'more' || !active || !anchor.current || !body.current) return;
    anchor.current.measureLayout?.(body.current, (x,y,w,h) => {
      scroll.current?.scrollTo({y: Math.max(0, y - (viewport.current - h)/2), animated: false});
    });
  }
  useEffect(() => {
    if (!active) {
      scroll.current?.scrollTo({y: position.current, animated: false});
      return;
    }
    const timer = setTimeout(center, 75);
    return () => clearTimeout(timer);
  }, [active, width, height, fontScale]);

  function start() {
    position.current = help ? 0 : offset.current;
    store.dismiss();
    setMode('Roster');
    navigate('My week');
    home();
    tour.start();
  }
  function openStep() {
    // Only explicit, read-only destinations. No offer or submission callbacks.
    if (active === 'shifts') position.current = offset.current;
    tour.open();
    if (active === 'shifts') expand(list[0].id);
    if (active === 'profile') openProfile();
    if (active === 'more') setMore(true);
    if (active === 'help') go('How to use the app');
  }

  function select(day) {
    setDay(day);
    store.dismiss();
    expand(null);
  }
  function navigate(next) {
    setTab(next);
    expand(null);
    store.dismiss();
    scroll.current?.scrollTo({y: 0, animated:false});
  }
  function reset(next) {
    scroll.current?.scrollTo({y:0,animated:false});
    const person = demo.workers.find(w => w.name === next);
    if (person) { switchWorker(person.id); return; }
    if (events.includes(next)) {
      if (next === 'Overnight travel') {select(addDays(roster.today,1)); navigate('My week');}
      else navigate(next === events[2] ? 'Upcoming' : 'Offers');
      service.simulate(next);
      return;
    }
    if (next === 'Roster') setService(rosterDemo(worker,staff.received));
    navigate('My week');
    select(roster.today);
    setFirst(roster.today);
    setMode(next);
  }
  function refresh(silent = false) {
    confirm(null);
    expand(null);
    store.refresh(silent === true ? '' : 'Roster refreshed');
  }
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && !backup && !active && mode === 'Roster' && !help) refresh(true);
    });
    return () => subscription.remove();
  }, [store, active, mode, help, backup]);

  function submit(item, action, text) {
    if (active || busy) return;
    confirm(null);
    expand(null);
    store.submit(item, action, text);
    scroll.current?.scrollTo({y:0, animated:false});
  }
  function respond(item, action) {
    if (active || busy) return;
    if (action === 'accept') submit(item, action);
    else confirm({item, action});
  }

  function cards(items) {
    return items.map((item,index) => {
      const id = item.publicationId || item.id;
      const conflict = trainingConflict(item.work || item,review.sessions);
      return <ShiftCard conflict={conflict} showTraining={()=>go('Training')} retry={retry?.id === id ? retry.state : null} submit={submit} key={id} item={item} data={data} busy={busy || !!active}
        singleDay={tab === 'My week'} expanded={expanded === id} toggle={() => expand(expanded === id ? null : id)}
        showSwap={tab === 'Swaps'} onAction={respond} highlight={tab === 'My week' && index === 0 ?
          details => <Spot id="shifts" {...spot}>{details}</Spot> : null} />;
    });
  }
  function section(title, items, empty) {
    if (!items.length && !empty) return null;
    return <>
      <Text style={s.title} accessibilityRole="header">{title}</Text>
      {items.length ? cards(items) : <Text style={s.note}>{empty}</Text>}
    </>;
  }
  function destination() {
    if (route === 'Profile') return <Profile openBackup={openBackup} worker={worker.id} demo={demo} setWorker={changeAccount} exit={home}/>;
    if (route === 'Inbox') return <Inbox store={mail} demo={demo} worker={worker}
      switchWorker={changeAccount} close={home} visit={view => {
        if (view === 'time-log') go('Hours');
        else {home(); navigate('Upcoming');}
      }}/>;
    if (hours && data) return <HoursScreen onBusy={setSavingHours} data={data} workspace={workspace} close={home}/>;
    if (help) return <Help tour={tour} start={start} close={home}
      offline={mode === 'Offline'} demo={demo} switchWorker={switchWorker}/>;
    if (route !== 'Shifts' && data) return <StaffTools key={route} page={route} close={home} scope={scope} data={data}
      review={review} saveReview={changes=>setReview(last=>({...last,...changes}))}
      staff={staff} update={changes => saveStaff(last => ({...last,...changes}))} sheets={sheets} receive={service.receive}/>;
    return <>
      {!!pending && data && <ConfirmAction pending={pending} data={data} submit={submit} cancel={() => confirm(null)} />}
      {menu && <Menu title="Demo states" choices={[...Object.keys(modes), ...(mode === 'Roster' && data ? events : []), ...demo.workers.map(w => w.name)]}
        choose={reset} close={() => showMenu(false)} />}
      <ScrollView ref={scroll} refreshControl={!active && mode === 'Roster' ?
        <RefreshControl refreshing={busy} onRefresh={refresh} /> : undefined} style={s.flex} onLayout={e => {viewport.current = e.nativeEvent.layout.height; center();}}
        onScroll={e => {offset.current = e.nativeEvent.contentOffset.y;}} scrollEventThrottle={100}
        onContentSizeChange={center}
        scrollEnabled={!active} pointerEvents={active ? 'none' : 'auto'}
        accessibilityElementsHidden={!!active} importantForAccessibility={active ? 'no-hide-descendants' : 'auto'}>
        <View ref={body} collapsable={false} style={[s.inset, {gap: 13, width: '100%', maxWidth: 620, alignSelf: 'center'}]}>
          <View style={[s.between, {paddingVertical:8}]}>
            <Text style={[s.big,s.flex]} accessibilityRole="header">My shifts</Text>
            <Button type="circle" title="Notifications" accessibilityHint={total + ' unread. Opens Inbox'} onPress={() => go('Inbox')}>
              <Icon name="Bell" color={s.chipLabel.color}/>
              {!!total && <Text style={{position:'absolute',right:-1,top:-1,borderRadius:10,minWidth:17,paddingHorizontal:3,paddingVertical:2,overflow:'hidden',
                backgroundColor:'#C94B31',color:'white',fontWeight:'800',fontSize:11,textAlign:'center'}}>{total}</Text>}
            </Button>
            <Spot id="profile" {...spot}>
              <Button title="My profile" onPress={openProfile} style={s.profileIcon}>
                <Text style={[s.label,s.light]}>{worker.name.split(' ').map(p => p[0]).join('')}</Text>
              </Button>
            </Spot>
          </View>
      {!data ? <Transition style={s.card}>
          <Text style={s.body} accessibilityRole="alert">{notice}</Text>
          <Button title="Refresh roster" type="primary" disabled={busy} onPress={refresh} />
        </Transition> : mode !== 'Roster' ?
        <View style={[s.inset, {paddingTop: 48}]}>
          <Text style={s.big}>Today</Text>
          <Transition style={s.card}>
            {mode === 'Loading' && <ActivityIndicator />}
            <Text style={s.title}>{modes[mode]}</Text>
            {mode === 'Offline' && <>
              <Text style={s.note}>Reconnect to check your latest shifts.</Text>
              <Button title="How to use the app" type="soft" onPress={() => go('How to use the app')} />
            </>}
            {mode === 'Error' && <Text style={s.note}>Your schedule is unavailable. Try again.</Text>}
            <Button title={mode === 'Empty' ? 'Show demo roster' : 'Try again'} type="primary" onPress={() => reset('Roster')} />
          </Transition>
        </View> :
        <>
          <ChoiceStrip
            style={{marginRight:-20}} contentContainerStyle={[s.row,{paddingRight:20}]}>
            {tabs.map(name => <Chip key={name} title={name} count={counts[name]} disabled={busy}
              selected={name === tab} onPress={() => navigate(name)} />)}
          </ChoiceStrip>
          <Scene style={{gap:12}} screen={tab + selected + mode}>
            {!!notice && <Transition style={[s.card,{padding:14,gap:4}]}>
              <Text style={s.label} accessibilityLiveRegion="polite">{notice}</Text>
              {!!detail && <Text style={s.note}>{detail}</Text>}
            </Transition>}
            {tab === 'My week' && <>
              <Transition style={[s.hero, {paddingTop:4,paddingBottom:16,paddingHorizontal:8,gap:0}]}>
                <View style={[s.between,{marginHorizontal:-8,gap:0}]}>
                  <Button title="Previous 7 days" onPress={() => {
                    setFirst(addDays(first,-7)); select(addDays(selected,-7));
                  }}><Text style={[s.title,s.selectedLabel]}>‹</Text></Button>
                  <View style={{flex:1,alignItems:'center'}}>
                    <Text style={[s.bold,{fontSize:14,color:s.body.color,textAlign:'center'}]}><Text>{dateText(selected)}</Text> · Worksite time</Text>
                  </View>
                  <Button title="Next 7 days" onPress={() => {
                    setFirst(addDays(first,7)); select(addDays(selected,7));
                  }}><Text style={[s.title,s.selectedLabel]}>›</Text></Button>
                </View>
                <Spot id="day" {...spot}>
                  <ChoiceStrip contentContainerStyle={{gap:3}}>
                    {week.map(day => {
                      const current = day === selected;
                      const rows = jobs(data, day);
                      const offered = rows.filter(j => j.status === 'offered').length;
                      const count = rows.length - offered;
                      const color = current ? s.light.color : s.body.color;
                      const label = [dateText(day), count && count + (count === 1 ? ' shift' : ' shifts'),
                        offered && offered + (offered === 1 ? ' offer' : ' offers'), !rows.length && 'No shifts'].filter(Boolean).join(', ');
                      return <Button key={day} title={label} accessibilityState={{selected: current}} onPress={() => select(day)}
                        style={{backgroundColor:current ? s.primary.backgroundColor : s.card.backgroundColor,width:dayWidth,
                          borderRadius:24,paddingHorizontal:0,paddingVertical:9,gap:3}}>
                        <TintedText style={[s.label,{fontSize:12,fontWeight:'400'}]} color={color}>{dateText(day,'short')}</TintedText>
                        <TintedText style={s.bold} color={color}>{Number(day.slice(-2))}</TintedText>
                        <View style={{flexDirection:'row',height:4,gap:3}}>
                          {!!count && <View style={{width:4,height:4,borderRadius:2,backgroundColor: current ? '#FFFFFF' : '#1F6B4A'}} />}
                          {!!offered && <View style={{width:4,height:4,borderRadius:2,backgroundColor:current ? '#FFF3D6' : '#7A5A12'}} />}
                        </View>
                      </Button>;
                    })}
                  </ChoiceStrip>
                </Spot>
              </Transition>
              <View style={[s.between,{marginTop:10}]}>
                <Text style={s.title}>{selected === data.today ? 'Today' : dateText(selected,'short')}</Text>
                {selected !== data.today && <Button title="Today" type="soft" onPress={() => {
                  setFirst(data.today); select(data.today);
                }} />}
                <Text style={s.note}>{list.length} {list.length === 1 ? 'shift' : 'shifts'}</Text>
              </View>
              {!list.length && <Text style={s.bold}>No shifts on this date</Text>}
              {cards(list)}
              <Button type="soft" title="Weekly earnings" onPress={() => go('Weekly earnings')}/>
              <View style={[s.wrap,{justifyContent:'space-between'}]}>
                <Button title={tour.label} onPress={start} />
                <Spot id="help" {...spot}><Button title="Videos & guides" onPress={() => go('How to use the app')} /></Spot>
              </View>
            </>}
            {tab === 'Upcoming' && section('Upcoming shifts', confirmed, 'No upcoming shifts')}
            {tab === 'Offers' && section('Shift offers', offers, 'No offers awaiting a reply')}
            {tab === 'Open work' && <OpenWork data={data} cards={cards} section={section}/>}
            {tab === 'Swaps' && <>
              {section('Swap invitations', data.swaps, 'No invitations right now')}
              {section('Your shifts', confirmed.filter(i => i.canRequestSwap), 'No shifts available to swap')}
            </>}
            {tab === 'Changes' && <>
              <Text style={s.title}>Roster changes</Text>
              {!changes.length && <Text style={s.note}>No changes yet</Text>}
              {changes.map(item => {
                const current = [...offers,...confirmed].find(job => job.id === item.entity);
                return <Transition style={s.card} key={item.id}>
                  <Text style={s.bold}>{item.title}</Text>
                  <Text style={s.note}>{item.detail}</Text>
                  {!!current && <Button title="View current shift" type="soft" onPress={() => {
                    navigate('My week'); setFirst(current.date); select(current.date);
                  }} />}
                </Transition>;
              })}
            </>}
          </Scene>
          <Button title="Refresh roster" onPress={refresh} disabled={busy} />
          <Text style={s.dim}>Fictional roster · Changes stay in this demo</Text>
        </>}
          <Button title="Demo" disabled={busy} onPress={() => showMenu(true)} />
        </View>
      </ScrollView>
      {!!active && <Transition screen={active}><TourCard key={active} tour={tour} open={openStep}/></Transition>}
    </>;
  }
  return <View style={s.flex}>
    {route === 'Shifts' && <View style={[s.between,{paddingHorizontal:18,backgroundColor:s.hero.backgroundColor}]}>
      <Text style={[s.dim,s.flex]}>True Shifts Demo</Text>
      <Button title="Open web backup" disabled={!!active} style={{maxWidth:'62%'}} onPress={openBackup}/>
    </View>}
    <Scene screen={route === 'Shifts' ? mode : route} style={s.flex}>{destination()}</Scene>
    <Navigation disabled={savingHours || (route === 'Inbox' && messages.busy)} route={route} active={active} visit={go} openMore={() => setMore(true)}
      highlight={button => <Spot id="more" {...spot}>{button}</Spot>}/>
    {backup && <WorkerBackup close={()=>showBackup(false)} signOut={()=>changeAccount(null)} refresh={afterBrowser}/>}
    {more && <Menu title="More" choices={[...reviewPages,'How to use the app','My profile','Weekly earnings','Availability',
      'Leave','Hours history',...(staff.payHistory ? ['Pay'] : []),'Site actions','Incident reports']}
      choose={item => item === 'My profile' ? openProfile() : go(item)} close={() => setMore(false)}/>}
  </View>;
}
