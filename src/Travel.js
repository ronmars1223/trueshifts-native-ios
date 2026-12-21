import React, {useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import {DateTime} from 'luxon';
import {Transition} from './Motion';
import {Button,useTheme} from './ui';
import {arrivalRequest,delays,estimate,statuses} from './operations';
import {clientName,dateText,shiftTime} from './roster';
import {minutesLabel} from './hours';

export function Travel({job,data,busy,submit,retry}) {
  const s = useTheme();
  const [state,choose] = useState('');
  const [minutes,set] = useState(null);
  if (!arrivalRequest(data,job,{state:'travelling'})) return null;
  const current = job.arrivalUpdate;
  const eta = current?.eta && DateTime.fromISO(current.eta,{zone:job.timeZone || 'Pacific/Auckland'});
  return <Transition changesOnly screen={state} style={{gap:8}}>
    <Text style={[s.bold,{fontSize:13}]}>{current ? statuses[current.state] : 'Travel status · Optional'}
      {eta?.isValid ? ' · ETA '+eta.toFormat('ccc HH:mm')+' at site' : ''}</Text>
    {!state && retry && <Button title="Retry travel update" type="primary" onPress={() => {set(null); choose(retry);}}/>}
    {!state ? <View style={s.wrap}>
      {Object.keys(statuses).filter(k => current || k !== 'clear').map(k =>
        <Button key={k} type="soft" disabled={busy} title={statuses[k]}
          onPress={() => {choose(k); set(null);}} />)}
    </View> : <>
      <Text accessibilityRole="header" style={s.title}>{statuses[state]}</Text>
      <Text style={s.body}>{[job.role,clientName(data,job),job.siteName,job.location,dateText(job.date,'history'),shiftTime(job)].filter(Boolean).join(' · ')}</Text>
      <Text style={s.note}>Your agency and authorised client contacts can see this status. No GPS is shared. Check in separately on arrival.</Text>
      {state === 'late' && <>
        <Text style={s.bold}>Time until arrival</Text>
        <View style={s.wrap}>{[null,...delays].map(n =>
          <Button key={String(n)} title={n ? n+' min' : 'Unsure'} type={minutes === n ? 'primary' : 'soft'}
            accessibilityState={{selected:minutes === n}} onPress={() => set(n)} />)}</View>
      </>}
      <Button type="primary" title={state === 'clear' ? 'Confirm clear' : 'Share status'}
        disabled={busy} onPress={() => {choose(''); submit(job,'arrival-update',{state,minutes});}} />
      <Button title="Cancel" onPress={() => choose('')} />
    </>}
  </Transition>;
}

export function Earnings({rows,data}) {
  const s = useTheme();
  const [split,mode] = useState(false);
  const [values,change] = useState({});
  const result = estimate(rows,values,split);
  const total = rows.reduce((sum,r) => sum+r.minutes,0);
  function field(id,key,label,context) {
    return <>
      <Text style={s.note}>{label}</Text>
      <TextInput accessibilityLabel={label + context} autoComplete="off" autoCorrect={false} autoCapitalize="none"
        importantForAutofill="no" spellCheck={false} maxLength={8}
        keyboardType={key === 'rate' ? 'decimal-pad' : 'number-pad'}
        style={[s.field,{minHeight:48}]} selectTextOnFocus
        value={values[id]?.[key] ?? (key === 'rate' ? '' : '0')}
        onChangeText={v => change(last => ({...last,[id]:{...last[id],[key]:v}}))} />
    </>;
  }
  const inputs = (id,context='') => <>
    {field(id,'rate','Hourly rate ($)',context)}
    {field(id,'unpaid','Unpaid break minutes',context)}
  </>;
  if (!rows.length) return <Text style={s.note}>No confirmed shifts in the next seven days.</Text>;
  return <>
    <Transition style={s.hero}>
      <Text style={s.summary}>Next 7 days · {rows.length} confirmed · {minutesLabel(total)} before breaks</Text>
      <Text style={s.title} accessibilityLiveRegion="polite">{result ?
        '$'+(result.cents/100).toFixed(2)+' gross · '+minutesLabel(result.paid) :
        split ? 'Complete each shift to see your total' : 'Enter your rate and check break minutes'}</Text>
      <Text style={s.summary}>Before deductions. Excludes overtime and allowances. Entries clear when you leave and never change payroll.</Text>
    </Transition>
    {rows.length > 1 && <Button title={split ? 'Use one rate' : 'Different rates or breaks by shift'}
      type="soft" onPress={() => {mode(!split); change({});}} />}
    {!split && <Transition style={s.card}>{inputs('all')}</Transition>}
    {rows.map(({job,minutes}) => <Transition style={s.card} key={job.id}>
      <Text style={s.bold}>{clientName(data,job)} · {minutesLabel(minutes)}</Text>
      <Text style={s.note}>{dateText(job.date,'history')} · {shiftTime(job)}</Text>
      {split && inputs(job.id,' · '+clientName(data,job)+' '+job.date+' '+job.start)}
    </Transition>)}
  </>;
}
