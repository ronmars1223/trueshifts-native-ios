import {Transition} from '../../components/Motion';
import React, {useState} from 'react';
import {Text, TextInput, View} from 'react-native';
import {Chip, Button, useTheme} from '../../components/ui';
import {receiptId} from '../../services/hourVault';
import {clientName, dateText} from '../Shifts/roster';
import {schedule} from '../../shared/operations';
import {types, leaveTypes, zones, validDate, periodRequest, withdrawal} from '../../shared/staffRequests';
import {Field, Choice} from '../../components/RequestFields';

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
