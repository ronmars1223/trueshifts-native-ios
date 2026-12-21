import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {BackHandler, ScrollView, Text, TextInput, View} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {Scene, Transition} from '../../components/Motion';
import {Icon} from '../../components/Icon';
import {Badge,Button,Header,Menu,useTheme} from '../../components/ui';
import {clientName,dateText,shiftTime} from '../Shifts/roster';
import {canLog,minutesLabel,review,suggested} from './hours';
import {hourDemo} from '../../demo/hourDemo';
import {hourVault,receiptId} from '../../services/hourVault';
import {BookingScanner} from './BookingScanner';

const statuses = {pending:'Waiting for receipt',draft:'Draft saved',conflict:'Shift changed · review required',
  correction:'Review your hours',returned:'Returned for correction',submitted:'In review',approved:'Approved'};
const options = ['Drop next reply','Go offline','Reconnect','Finish demo day','Agency review','Reset demo hours'];

function Editor({job,initial,now,save,busy,back}) {
  const s = useTheme();
  const [fields,set] = useState(initial);
  function field(key,label,max=5) {
    return <View style={{flex:1,gap:5}}>
      <Text style={s.note}>{label}</Text>
      <TextInput accessibilityLabel={label} value={fields[key]} maxLength={max}
        autoCapitalize="none" keyboardType={key === 'breakMinutes' ? 'number-pad' : 'default'}
        onChangeText={v => set({...fields,[key]:v})}
        style={[s.field,{minHeight:48,padding:10}]} />
    </View>;
  }
  const result = review(job,fields,now);
  return <>
    <View style={s.row}>{field('startDate','Start date',10)}{field('start','Start time')}</View>
    <View style={s.row}>{field('finishDate','Finish date',10)}{field('finish','Finish time')}</View>
    {field('breakMinutes','Unpaid break (minutes)',4)}
    <View style={s.wrap}>{['0','15','30','45','60'].map(n => <Button key={n} title={n + ' min'}
      type={fields.breakMinutes === n ? 'primary' : 'soft'} onPress={() => set({...fields,breakMinutes:n})} />)}</View>
    {field('notes','Notes for agency',500)}
    <Text accessibilityLiveRegion="polite" style={s.bold}>{result.error || 'Worked · ' + minutesLabel(result.minutes)}</Text>
    <Button type="primary" disabled={!!result.error || busy} title="Submit hours" onPress={() => save(fields,'pending')} />
    <Button type="soft" disabled={busy} title="Save draft" onPress={() => save(fields,'draft')} />
    <Button title="Cancel" disabled={busy} onPress={back} />
  </>;
}

export function HoursScreen({data,workspace,close,onBusy}) {
  const s = useTheme();
  const scope = JSON.stringify([workspace,data.workers[0].id]);
  const [service] = useState(() => hourDemo(data,scope,hourVault(scope),receiptId));
  const [view,setView] = useState(null);
  const [page,setPage] = useState('list');
  const [selected,select] = useState(null);
  const [gear,setGear] = useState([]);
  const [menu,setMenu] = useState(false);
  const [busy,setBusy] = useState(false);
  const [notice,say] = useState('');
  const [online,setOnline] = useState(false);
  const connected = useRef(false);
  const lock = useRef(false);
  const retry = useRef(false);
  const scroll = useRef(null);
  useLayoutEffect(() => {
    onBusy?.(busy);
    return () => onBusy?.(false);
  }, [busy,onBusy]);
  function go(next,id) {
    setPage(next); select(id); setGear([]); say('');
    scroll.current?.scrollTo({y:0,animated:false});
  }
  function back() { if (!lock.current) page === 'list' ? close() : go('list'); }
  async function run(fn,returnToList=true) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      await fn();
      setView(service.snapshot());
      if (returnToList) go('list');
    } catch {
      say('Couldn’t verify the saved hours. Reopen Hours before trying again.');
    } finally {
      lock.current = false; setBusy(false);
      if (retry.current && connected.current) {
        retry.current = false;
        await run(() => service.load(true),false);
      }
    }
  }
  useEffect(() => {
    let active = true;
    let chain = Promise.resolve();
    const unsubscribe = NetInfo.addEventListener(net => {
      const available = !!net.isConnected && net.isInternetReachable !== false;
      connected.current = available;
      setOnline(available);
      chain = chain.then(async () => {
        if (!active || !available) return;
        if (lock.current) retry.current = true;
        else await run(() => service.load(true),false);
      });
    });
    run(() => service.load(connected.current),false);
    return () => {active=false; unsubscribe();};
  },[service]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress',() => {back(); return true;});
    return () => sub.remove();
  });
  function option(name) {
    if (name === 'Agency review') return go('agency');
    if (name === 'Reset demo hours') return go('reset');
    if (name === 'Finish demo day') return run(() => service.finishDay());
    const mode = name === 'Drop next reply' ? 'drop' : name === 'Go offline' ? 'offline' : 'online';
    run(() => service.network(mode,connected.current));
  }
  const offline = !online || view?.offline;
  const agency = page === 'agency';
  const jobs = view?.jobs || [];
  const sheets = Object.values(view?.sheets || {}).filter(row => agency || !view.entries[row.shiftId]);
  const receipts = Object.values(view?.receipts || {}).filter(r => sheets.some(sh => sh.id === r.receipt.sheetId));
  const total = sheets.reduce((sum,row) => sum + (row.status === 'returned' ? 0 : row.workedMinutes),0);
  const working = jobs.find(j => j.canCheckOut);
  function card(job) {
    const id = job.id;
    const saved = view.entries[id];
    const sheet = view.sheets[id];
    const state = (!agency && saved?.status) || sheet?.status;
    const active = page === 'clock';
    const equipment = job.equipmentPolicy?.checkIn && job.canCheckIn ? job.equipmentPolicy.items : [];
    const canClock = job.canCheckOut || job.canCheckIn && !working;
    const clock = job.canCheckOut ? 'Check out' : 'Check in';
    const fields = saved?.fields || sheet?.fields || suggested(job);
    return <Transition key={id} style={s.card}>
      <View style={[s.between,{flexWrap:'wrap'}]}>
        <Text style={s.dim}>{dateText(job.date,'history')}</Text>
        {job.date === data.today && <Badge text="Today"/>}
      </View>
      <Text style={s.bold}>{clientName(data,job)}</Text>
      {(page !== 'list' || job.timeZone !== 'Pacific/Auckland') && <Text style={s.note}>Job {job.jobNumber} · {job.timeZone}</Text>}
      <Text style={[s.note,{marginTop:-6}]}>{job.role} · {shiftTime(job)}</Text>
      {!!job.checkedInAt && <Text style={s.note}>In {suggested(job).start}{job.checkedOutAt ? ' · Out ' + suggested(job).finish : ' · On shift'}</Text>}
      {!!state && <Text style={s.label}>{statuses[state]}</Text>}
      {!!sheet?.returnReason && <Text style={s.body}>{sheet.returnReason}</Text>}
      {page === 'edit' ? <Editor job={job} initial={fields} now={service.now} busy={busy} back={back}
        save={(values,status) => run(() => service.saveHours(id,values,status,connected.current))} /> :
        active ? <>
          <Text style={s.note}>This preview records the scheduled {job.canCheckOut ? 'finish' : 'start'} as the demo clock event.</Text>
          {equipment.map(item => <Button key={item.itemId} type={gear.includes(item.itemId) ? 'primary' : 'soft'} title={item.name}
            accessibilityRole="checkbox" accessibilityState={{checked:gear.includes(item.itemId)}}
            onPress={() => setGear(gear.includes(item.itemId) ? gear.filter(g => g !== item.itemId) : gear.concat(item.itemId))} />)}
          <Button type="primary" title={'Confirm ' + clock.toLowerCase()} disabled={!canClock || offline || busy || gear.length !== equipment.length}
            onPress={() => run(() => service.clock(id,job.canCheckOut ? 'check-out' : 'check-in',gear,connected.current))} />
          <Button title="Cancel" onPress={back} />
        </> : <>
          {!!sheet && (agency || !saved) && <>
            <Text style={s.bold}>{minutesLabel(sheet.workedMinutes)} · {sheet.fields.breakMinutes} min unpaid</Text>
            <Text style={s.note}>{sheet.fields.start} – {sheet.fields.finish} · Receipt {sheet.receiptId.slice(0,8)}</Text>
            {!!sheet.fields.notes && <Text style={s.body}>{sheet.fields.notes}</Text>}
          </>}
          {agency ? sheet?.status === 'submitted' && <Button type="soft" disabled={busy || !!saved}
            title="Return for correction" onPress={() => run(() => service.returnSheet(id))} /> : <>
            {canClock && <Button type="primary" title={clock} disabled={busy || offline} onPress={() => go('clock',id)} />}
            {!!working && job.canCheckIn && <Text style={s.note}>Check out of the previous job first.</Text>}
            {!job.ended && !job.canCheckIn && !job.canCheckOut && <Text style={s.note}>Check-in is unavailable for this shift.</Text>}
            {saved?.status === 'pending' ? <Button type="soft" title="Retry delivery" disabled={offline || busy}
              onPress={() => run(() => service.load(connected.current))} /> :
              canLog(job,sheet) && <Button type="primary" disabled={busy}
                title={saved ? 'Open saved hours' : sheet ? 'Correct hours' : 'Log hours'} onPress={() => go('edit',id)} />}
          </>}
        </>}
    </Transition>;
  }

  return <View style={s.flex}>
    <Header title={agency ? 'Agency review' : 'Hours'} back={back} disabled={busy}/>
    {menu && <Menu title="Hours demo" choices={options} choose={option} close={() => setMenu(false)} />}
    <Scene screen={page} style={s.flex}>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={[s.inset,{width:'100%',maxWidth:620,alignSelf:'center'}]}>
      {!!notice && <Text style={s.body} accessibilityRole="alert">{notice}</Text>}
      {!view ? <Text style={s.note}>Opening protected hours…</Text> :
        page === 'scan' ? <BookingScanner jobs={jobs} choose={job => go('clock',job.id)} cancel={back} /> :
        page === 'reset' ? <Transition style={s.card}>
          <Text style={s.bold}>Clear this worker’s fictional entries, drafts and receipts?</Text>
          <Button title="Clear demo hours" type="primary" onPress={() => run(service.reset)} />
          <Button title="Cancel" onPress={back} />
        </Transition> : <>
          {(agency || page === 'list') && <>
            <Transition style={s.hero}>
              <Text style={[s.note,s.summary]}>DEMO · {agency ? 'LOCAL REVIEW' : offline ? 'OFFLINE' : view.drop ? 'DROP NEXT REPLY' : 'CONNECTED'}</Text>
              <Text style={s.figure}>{minutesLabel(total)} in review</Text>
              <Text style={[s.note,s.summary]}>{sheets.length} timesheets · {receipts.length} receipts</Text>
            </Transition>
            {!agency && <View style={s.wrap}>
              <Button title="Scan QR" style={[s.row,{flexGrow:1}]} type="soft" onPress={() => go('scan')}>
                <Icon name="QR" color={s.label.color}/><Text style={[s.label,s.selectedLabel]}>Scan QR</Text>
              </Button>
              <Button title="Agency review" style={{flexGrow:1}} type="soft" onPress={() => go('agency')} />
              {view.offline && <Button title="Reconnect" type="primary" onPress={() => option('Reconnect')} />}
            </View>}
            {!jobs.length && <Text style={s.body}>No assigned jobs</Text>}
            {!!working && <Text style={s.note}>Finish this job before starting another.</Text>}
          </>}
          {jobs.filter(j => agency ? !!view.sheets[j.id] : selected ? j.id === selected : true).map(card)}
        </>}
      {page === 'list' && <Button title="Demo" disabled={!view || busy} onPress={() => setMenu(true)}/>}
    </ScrollView>
    </Scene>
  </View>;
}
