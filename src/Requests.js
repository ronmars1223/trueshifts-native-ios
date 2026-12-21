import {Transition} from './Motion';
import React,{useState} from 'react';
import {Text, TextInput, View} from 'react-native';
import {DateTime} from 'luxon';
import {Chip,Button,Menu,useTheme} from './ui';
import {receiptId} from './hourVault';
import {minutesLabel} from './hours';
import {clientName,shiftTime,dateText} from './roster';
import {schedule} from './operations';
import {types,leaveTypes,zones,validDate,periodRequest,withdrawal,payRequest} from './staffRequests';

export function Field({label,value,onChangeText,maxLength=500,...props}) {
  const s = useTheme();
  return <View style={{gap:6}}>
    <Text style={s.dim}>{label}</Text>
    <TextInput style={[s.field,{minHeight:48}]} accessibilityLabel={label} autoCorrect={false}
      autoComplete="off" importantForAutofill="no" value={value} onChangeText={onChangeText} maxLength={maxLength} {...props}/>
  </View>;
}

export function Choice({label,items,value,choose}) {
  const s = useTheme();
  const [open,set] = useState(false);
  return <>
    <Text style={s.dim}>{label}</Text>
    <Button style={[s.field,s.between,{minHeight:52,paddingHorizontal:14}]} title={(items[value] || 'Choose')+' ▾'} onPress={() => set(true)}>
      <Text style={[s.flex,s.body]}>{items[value] || 'Choose'}</Text><Text style={s.body}>▾</Text>
    </Button>
    {open && <Menu title={label} choices={Object.values(items)} close={() => set(false)}
      choose={name => choose(Object.keys(items).find(k => items[k] === name))} />}
  </>;
}

function DateField({label,value,change}) {
  const s = useTheme();
  const [editing,setEditing] = useState(false);
  return <View style={{flexGrow:1,flexBasis:135,gap:5}}>
    <Text style={s.dim}>{label}</Text>
    <TextInput accessibilityLabel={label+' (YYYY-MM-DD)'} selectTextOnFocus placeholder="YYYY-MM-DD"
      onFocus={() => setEditing(true)} onBlur={() => setEditing(false)} maxLength={editing ? 10 : 12}
      style={[s.field,{minHeight:52}]} autoCorrect={false}
      value={!editing && validDate(value) ? dateText(value,'history') : value} onChangeText={change}/>
  </View>;
}

export function Periods({data,staff,update,leave,showHistory}) {
  const s = useTheme();
  const [period,set] = useState({leave,kind:leave ? 'annual' : 'unavailable',from:data.today,to:data.today,
    partial:false,start:'08:00',end:'12:00',note:'',zone:zones[0]});
  const options = leave ? leaveTypes : types;
  const [sent,mark] = useState(false);
  function patch(changes) {mark(false); set({...period,...changes});}
  function field(key,label,length) {
    return <Field label={label} value={period[key]} maxLength={length} onChangeText={v => patch({[key]:v})}/>;
  }
  const draft = leave && period.partial ? {...period,to:period.from} : period;
  const {error,conflicts=[]} = periodRequest(draft,data,staff.requests);
  function submit() {
    const id = receiptId();
    const request = periodRequest(draft,data,staff.requests,id);
    if (request.error) return;
    update({requests:[{...draft,id,status:!leave && draft.kind === 'available' ? 'approved' : 'pending',revision:0},...staff.requests]});
    mark(true);
    showHistory();
  }
  function decide(record,status) {
    update({requests:staff.requests.map(r => r !== record ? r : {...r,status,revision:r.revision+1})});
  }
  return <>
    {staff.requests.filter(r => r.leave === leave).map(r => <Transition key={r.id} style={s.card}>
      <Text style={s.title} accessibilityLiveRegion="polite">{options[r.kind]} · {r.status === 'pending' ? 'Awaiting review' : r.status}</Text>
      <Text style={s.body}>{r.from} – {r.to}{r.partial ? ' · '+r.start+' – '+r.end : ''} · {r.zone}</Text>
      {!!r.note && <Text style={s.note}>{r.note}</Text>}
      {!!withdrawal(r,data.today) && <Button title="Withdraw request" type="soft" onPress={() => decide(r,leave ? 'withdrawn' : 'cancelled')} />}
      {r.status === 'pending' && <View style={s.wrap}>
        <Button title="Demo approve" onPress={() => decide(r,'approved')} />
        <Button title="Demo decline" onPress={() => decide(r,'declined')} />
      </View>}
    </Transition>)}
    <Transition style={s.card}>
      <Text style={s.title}>{leave ? 'Request leave' : 'Send an update'}</Text>
      {leave ? <Choice label="Leave type" items={options} value={period.kind} choose={kind => patch({kind})}/> : <>
        <Text style={s.dim}>Availability</Text>
        <View style={s.wrap}>{['available','unavailable'].map(kind =>
          <Chip key={kind} title={types[kind]} selected={period.kind === kind}
            style={{flexGrow:1,flexBasis:120,paddingHorizontal:8}} onPress={() => patch({kind})}/>)}</View>
      </>}
      <Choice label="Worksite time" items={Object.fromEntries(zones.map(z => [z,z]))} value={period.zone} choose={zone => patch({zone})}/>
      <View style={s.wrap}>
        <DateField label="From" value={period.from} change={from => patch({from})}/>
        {!(period.partial && leave) && <DateField label="To" value={period.to} change={to => patch({to})}/>}
      </View>
      <Button title={period.partial ? 'Use full days' : 'Use specific hours'} type="soft" onPress={() => patch({partial:!period.partial})}/>
      {period.partial && <>{field('start','From time (HH:mm)',5)}{field('end','To time (HH:mm)',5)}</>}
      <Field label="Agency note (optional)" placeholder="Add a note" placeholderTextColor={s.dim.color}
        value={period.note} onChangeText={note => patch({note})}/>
      {!!conflicts.length && <Text style={s.bold}>Keep these assignments until your coordinator confirms changes.</Text>}
      {conflicts.map(j => {
        const {start,end} = schedule(j);
        const from = start.setZone(period.zone);
        const to = end.setZone(period.zone);
        const finish = to.toFormat(from.hasSame(to,'day') ? 'HH:mm' : 'dd MMM HH:mm');
        return <Text key={j.id} style={s.note}>{clientName(data,j)} · {from.toFormat('dd MMM HH:mm')} – {finish}</Text>;
      })}
      {!!error && !sent && <Text style={s.note} accessibilityLiveRegion="polite">{error}</Text>}
      {sent && <Button title="View latest request" onPress={showHistory}/>}
      <Button type="primary" disabled={!!error || sent} title={leave ? 'Submit request' : 'Submit availability'} onPress={submit}/>
    </Transition>
    {!leave && <Text style={s.note}>Usual days · Monday to Friday</Text>}
  </>;
}

function Question({pay,source,send}) {
  const [note,set] = useState('');
  const command = payRequest(pay,source,note);
  return <>
    <Field label={source.messages ? 'Follow-up' : 'Your question'} maxLength={800} value={note} onChangeText={set}/>
    <Button type="primary" disabled={!command} title={source.messages ? 'Send follow-up' : 'Send to payroll'}
      onPress={() => {send(command.body.note); set('');}}/>
  </>;
}

export function Pay({staff,update}) {
  const s = useTheme();
  const pay = staff.payHistory;
  if (!pay) return null;
  function save(q,by,note) {
    const next = {...q,messages:[...q.messages,{by,note,at:DateTime.local().toFormat('dd MMM HH:mm')}],
      revision:q.revision+1,state:by === 'worker' ? 'waiting' : 'answered'};
    update({payHistory:{...pay,queries:[next,...pay.queries.filter(v => v.id !== q.id)]}});
  }
  return <>
    {pay.queries.map(q => <Transition key={q.id} style={s.card}>
      <Text style={s.bold}>{q.label}</Text>
      {q.messages.map((m,i) => <Text key={i} style={s.body}>{m.by === 'worker' ? 'You' : 'Agency payroll'} · {m.at}{'\n'}{m.note}</Text>)}
      {q.messages.length >= 30 ? <Text style={s.note}>Contact your agency to continue this query.</Text> : q.state === 'answered' ? <Question pay={pay} source={q} send={v => save(q,'worker',v)}/> :
        <><Text style={s.note}>Waiting for agency payroll</Text>
          <Button title="Demo payroll reply" onPress={() => save(q,'agency','We recorded the approved hours. Which entry should we check?')}/></>}
    </Transition>)}
    {pay.runs.flatMap(run => run.items.flatMap(item => item.lines.map(line =>
      <Transition key={run.id+item.sheetId+line.index} style={s.card}>
        <Text style={s.note}>{run.number} · {item.date}</Text>
        <Text style={s.bold}>{line.label}</Text>
        <Text style={s.title}>{line.description}</Text>
        {pay.queries.some(q => q.batchId === run.id && q.sheetId === item.sheetId && q.line === line.index)
          ? <Text style={s.note}>See your query above.</Text> : <Question pay={pay} source={line} send={v => save({id:receiptId(),label:item.date+' · '+line.label,
          batchId:run.id,sheetId:item.sheetId,line:line.index,messages:[],revision:-1},'worker',v)}/> }
      </Transition>)))}
  </>;
}

export function History({data,sheets}) {
  const s = useTheme();
  const jobs = data.shifts.filter(j => j.workerId === data.workers[0].id && (sheets[j.id] || j.ended || j.checkedOutAt));
  return <>
    {!jobs.length && <Text style={s.note}>No finished shifts yet. Submitted hours will appear here.</Text>}
    {jobs.map(j => <Transition style={s.card} key={j.id}>
      <Text style={s.bold}>{clientName(data,j)} · {j.role}</Text>
      <Text style={s.note}>{j.date} · {shiftTime(j)} · {j.timeZone}</Text>
      <Text style={s.body}>{sheets[j.id] ? minutesLabel(sheets[j.id].workedMinutes)+' · '+sheets[j.id].status : 'No timesheet'}</Text>
    </Transition>)}
  </>;
}
