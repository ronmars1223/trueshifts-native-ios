import React, {useState} from 'react';
import {Text, View} from 'react-native';
import {DateTime} from 'luxon';
import {Transition} from '../../components/Motion';
import {Button, useTheme} from '../../components/ui';
import {arrivalRequest, delays, statuses} from '../../shared/operations';
import {clientName, dateText, shiftTime} from './roster';

export function Travel({job,data,busy,submit,retry}) {
  const s = useTheme();
  const [state,choose] = useState('');
  const [minutes,set] = useState(null);
  if (!arrivalRequest(data,job,{state:'travelling'})) return null;
  const current = job.arrivalUpdate;
  const eta = current?.eta && DateTime.fromISO(current.eta,{zone:job.timeZone || 'Pacific/Auckland'});
  return <Transition changesOnly screen={state} style={{gap:9}}>
    <Text style={[s.bold,{fontSize:13,color:s.dim.color}]}>{current ? statuses[current.state] : 'Travel status · Optional'}
      {eta?.isValid ? ' · ETA '+eta.toFormat('ccc HH:mm')+' at site' : ''}</Text>
    {!state && retry && <Button title="Retry travel update" type="primary" onPress={() => {set(null); choose(retry);}}/>}
    {!state ? <View style={s.wrap}>
      {Object.keys(statuses).filter(k => current || k !== 'clear').map(k =>
        <Button key={k} type="soft" disabled={busy} title={statuses[k]}
          style={{flexBasis:128,flexGrow:1,minHeight:46,paddingHorizontal:10}}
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
