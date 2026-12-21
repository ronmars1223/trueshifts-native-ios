import {Transition} from './Motion';
import {AssignedForm} from './AssignedForm';
import {inspection} from './requiredForms';
import React,{useEffect,useRef,useState} from 'react';
import {NativeModules,Text,View} from 'react-native';
import {Badge,Button,useTheme} from './ui';
import {hourVault,receiptId} from './hourVault';
import {Field,Choice} from './Requests';
import {zones} from './staffRequests';
import {incidentKinds,incidentRequest,attachment,deliverIncident,siteRequest} from './siteActions';

export function Incident({data,scope}) {
  const s = useTheme();
  const [vault] = useState(() => hourVault(scope));
  const [draft,set] = useState(null);
  const [notice,say] = useState('Opening protected draft…');
  const [busy,wait] = useState(false);
  const [interrupt,drop] = useState(false);
  const lock = useRef(false);
  const blank = () => ({kind:'hazard',date:data.today,time:'05:30',timeZone:zones[0],location:'',
    shiftId:'',title:'',description:'',immediate:'',witnesses:'',controls:'unknown',impact:'unknown',
    urgent:false,files:[],submissionKey:receiptId()});
  useEffect(() => {
    vault.read('incident',null).then(d => {set(d || blank()); say(d?.awaitingReceipt ? 'No confirmation. Retry the original report.' : d ? 'Recovered draft · Not sent' : '');})
      .catch(() => say('Could not open the protected draft. Reopen after unlocking.'));
  },[vault]);
  function patch(change) {set({...draft,...change}); say('');}
  async function run(action) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    try {
      if (action === 'discard') {
        await vault.write('incident',null);
        set(blank());
        say('Draft removed');
      } else if (action === 'attach') {
        const file = await NativeModules.EvidencePicker.pick();
        if (file != null) patch({files:[...draft.files,attachment(draft.files,file)]});
      } else if (action === 'save') {
        await vault.write('incident',draft);
        say('Protected draft saved · Not sent');
      } else {
        await deliverIncident(vault,draft,data,async (path,body) => {
          // Fictional receipt ledger. No attachment or incident text goes to a remote service.
          const key = body.submissionKey;
          const reports = await vault.read('demoReports',[]);
          let report = reports.find(r => r.key === key);
          if (!report) {
            report = {id:receiptId(),key,workerId:data.workers[0].id};
            await vault.write('demoReports',[report,...reports].slice(0,20));
          }
          if (interrupt) {drop(false); throw Error('Dropped reply');}
          return {...report,status:200};
        });
        set(blank());
        say('Demo receipt confirmed · No live report sent');
      }
    } catch {
      if (action === 'send') set({...draft,awaitingReceipt:true});
      say(action === 'attach' ? 'Choose a JPEG, PNG or PDF within the 5 MB total.' :
        'No confirmation. Keep this draft and retry. Check protected storage before leaving.');
    } finally {wait(false); lock.current=false;}
  }
  if (!draft) return <Text style={s.note}>{notice}</Text>;
  const jobs = data.shifts.filter(j => ['confirmed','completed'].includes(j.status) && j.workerId === data.workers[0].id);
  function field(key,label,maxLength) {
    return <Field label={label} editable={!busy} maxLength={maxLength} multiline={maxLength>200}
      value={draft[key]} onChangeText={value => patch({[key]:value})}/>;
  }
  function choice(key,label,items) {
    return <Choice label={label} items={items} value={draft[key]} choose={v => patch({[key]:v})}/>;
  }
  return <Transition style={s.card}>
    <Text style={s.bold}>{draft.awaitingReceipt ? 'Delivery unconfirmed' : 'Draft · Not submitted'}</Text>
    <Text style={s.note}>Use fictional details only. Save this draft before leaving. For urgent help use your site’s emergency process.</Text>
    {draft.awaitingReceipt ? <>
      <Text style={s.bold}>{draft.title}</Text>
      <Text style={s.body}>{draft.description}</Text>
      <Text style={s.note}>Retry sends the same report and {draft.files.length} attachments with the original reference.</Text>
    </> : <View pointerEvents={busy ? 'none' : 'auto'} style={{gap:10}}>
      {choice('kind','Report type',incidentKinds)}
      {field('date','Date (YYYY-MM-DD)',10)}
      {field('time','Local time (HH:mm)',5)}
      <Choice label="Related shift" value={draft.shiftId} items={{'':'No shift selected',
        ...Object.fromEntries(jobs.map(j => [j.id,j.date+' '+j.start+' · '+j.role]))}} choose={id => {
          const job = jobs.find(j => j.id === id);
          patch({shiftId:id,...(job && {location:job.location,timeZone:job.timeZone || zones[0]})});
        }}/>
      {!draft.shiftId && choice('timeZone','Time zone',Object.fromEntries(zones.map(z => [z,z])))}
      {field('location','Site or location',160)}
      {field('title','Brief title',120)}
      {field('description','What happened?',2500)}
      {choice('impact','Impact',{none:'None',possible:'Narrowly avoided',actual:'Injury, illness or damage',unknown:'Checking'})}
      {choice('controls','Remaining risk',{safe:'Site made safe',ongoing:'Risk still present',unknown:'Unsure'})}
      {field('immediate','Action taken (optional)',1400)}
      {field('witnesses','Witnesses (optional)',650)}
      <Button type="soft" title={draft.urgent ? 'Urgent follow-up requested' : 'Request urgent follow-up'}
        accessibilityRole="checkbox" accessibilityState={{checked:draft.urgent}} onPress={() => patch({urgent:!draft.urgent})}/>
      {draft.files.map(f => <Button key={f.name} title={'Remove '+f.name}
        onPress={() => patch({files:draft.files.filter(v => v !== f)})}/>)}
      <Button title="Attach photo or PDF" type="soft" disabled={draft.files.length>=3} onPress={() => run('attach')}/>
      <Text style={s.note}>Up to 3 JPEG, PNG or PDF files · 5 MB total</Text>
      <Button title={interrupt ? 'Demo interruption enabled' : 'Demo interrupt next reply'} onPress={() => drop(!interrupt)}/>
    </View>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={s.bold}>{notice}</Text>}
    {!draft.awaitingReceipt && <Button type="soft" title="Save incident draft" disabled={busy} onPress={() => run('save')}/>}
    {!draft.awaitingReceipt && <Button title="Discard draft" disabled={busy} onPress={() => say('Discard this unsent draft?')}/>}
    {notice === 'Discard this unsent draft?' && <Button title="Confirm discard" disabled={busy} onPress={() => run('discard')}/>}
    <Button type="primary" title={draft.awaitingReceipt ? 'Retry report' : 'Send demo report'}
      disabled={busy || !incidentRequest(draft,data)} onPress={() => run('send')}/>
  </Transition>;
}

export function Site({staff,update,receive}) {
  const s = useTheme();
  const [gear,openGear] = useState(false);
  const [note,message] = useState('');
  const actions = [!staff.form && 'Pre-start form',!staff.ack && 'Induction',!staff.received && 'Equipment receipt'].filter(Boolean);
  return <>
    <Transition style={s.hero}>
      <Text style={s.summary}>OUTSTANDING</Text>
      <Text style={s.figure}>{actions.length ? actions.length + (actions.length === 1 ? ' action' : ' actions') : '0 outstanding'}</Text>
      <Text style={[s.summary,{fontSize:13}]}>{actions.join(' · ') || 'All assigned actions completed'}</Text>
    </Transition>
    <Transition style={s.card}>
      <Text style={s.title}>{inspection.schema.title}</Text>
      {staff.form ? <Text style={s.body}>Recorded in demo · PPE in good condition · {staff.form.safe}</Text> :
        <AssignedForm record={inspection} submit={request => update({form:request.body.answers})}/>}
    </Transition>
    <Transition screen={staff.read} style={s.card}>
      <View style={s.between}>
        <View style={s.flex}><Text style={s.bold}>Site induction</Text><Text style={s.note}>Version 1</Text></View>
        {!staff.read && <Button title="Open document" onPress={() => update({read:true})}>
          <Badge info text="Open"/>
        </Button>}
      </View>
      {staff.read && <>
        <Text style={s.body}>Use the marked walkway to dispatch. Sign in with the shift lead and report damaged PPE before starting work.</Text>
        {staff.ack ? <Text style={s.label}>Acknowledged</Text> :
          <Button title="I have read this version" type="soft" onPress={() => siteRequest(staff,'document') && update({ack:true})}/>}
      </>}
    </Transition>
    <Transition screen={gear + ':' + staff.received} style={s.card}>
      <View style={s.between}>
        <View style={s.flex}>
          <Text style={s.bold}>High-visibility vest</Text>
          {!staff.received && <Text style={s.note}>Confirm equipment receipt</Text>}
        </View>
        {!staff.received && !gear && <Button title="Open equipment" onPress={() => openGear(true)}>
          <Badge info text="Open"/>
        </Button>}
      </View>
      {!staff.received ? gear && <Button type="soft" title="Confirm equipment receipt"
        onPress={() => {if (siteRequest(staff,'gear')) {receive(); update({received:true});}}}/> :
        staff.gearRequest ? <Text style={s.body}>Replacement requested · Awaiting review</Text> : <>
          <Text style={s.label}>Receipt confirmed</Text>
          <Field label="Replacement note" value={note} onChangeText={message} maxLength={350}/>
          <Button title="Replace worn vest" onPress={() => update({gearRequest:siteRequest(staff,'replace',note).body})}/>
        </>}
    </Transition>
  </>;
}
