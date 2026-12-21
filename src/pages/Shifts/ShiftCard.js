import {Icon} from '../../components/Icon';
import {Travel} from './Travel';
import React, {useState} from 'react';
import {Linking, Platform, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {Sheet,Transition} from '../../components/Motion';
import {Badge,Button, useTheme} from '../../components/ui';
import {actions, addDays, clientName, dateText, directions, shiftTime} from './roster';

const outcomes = {assigned: 'Assigned to you', pending: 'Sent for review', closed: 'Posting closed',
  declined: 'Request declined', withdrawn: 'Request withdrawn'};
const descriptions = {
  decline: 'Your agency can offer this shift to someone else.',
  'swap-request': 'Keep this shift in your plans until the agency confirms a replacement.',
  'swap-withdraw': 'You’ll keep this shift.',
  'swap-accept': 'You’ll take over this shift.',
  'swap-decline': 'The agency can invite another worker.',
  'open-work/request': 'The shift will appear on your roster if your agency approves it.',
  'open-work/withdraw': 'Your agency will stop considering you for this shift.',
};
const supplies = {worker: 'Bring to site', client: 'Provided on site', agency: 'Issued by agency'};

function Arrival({job, client}) {
  const s = useTheme();
  const [error, setError] = useState('');
  const route = directions(job, client, Platform.OS);
  const contact = job.status === 'confirmed' && (!job.ended || job.canCheckOut) && job.arrivalContact;
  const phone = contact?.phone?.replace(/[^+0-9]/g, '');
  async function open(url) {
    setError('');
    try { await Linking.openURL(url); }
    catch { setError('Couldn’t open this link. Use the details above.'); }
  }
  return <>
    <Text style={s.body}>{job.notes || 'No additional site instructions.'}</Text>
    {!!job.entrance && <Text style={s.bold}>{job.entrance}</Text>}
    {route && <>
      <Text style={s.note}>{route.label}</Text>
      <Button type="soft" title="Get directions" onPress={() => open(route.url)} />
    </>}
    {!!contact && <>
      <Text style={s.bold}>On-site contact</Text>
      <Text style={s.body}>{[contact.name,contact.role,contact.phone].filter(Boolean).join(' · ')}</Text>
      {!!phone && /^\+?\d+$/.test(phone) &&
        <Button type="soft" title="Call site contact" onPress={() => open('tel:' + phone)} />}
    </>}
    {!!error && <Text accessibilityRole="alert" style={s.note}>{error}</Text>}
  </>;
}

export function ShiftCard({conflict,showTraining,item, data, busy, singleDay, expanded, toggle, onAction, highlight, showSwap, submit, retry}) {
  const s = useTheme();
  const job = item.work || item;
  const posting = !!item.work;
  const invited = !!item.swapId;
  const offered = job.status === 'offered' && !job.ended;
  const client = data.clients.find(c => c.id === job.clientId);
  const swap = job.status === 'confirmed' && job.canRequestSwap && !job.ended && !job.started && !job.checkedInAt;
  const badge = posting ? item.canRequest ? item.urgent ? 'Urgent cover' : 'Available' : outcomes[item.request?.status]
    : invited ? 'Swap invitation' : offered ? job.started ? 'Late cover' : 'Offer'
    : job.status === 'completed' ? 'Completed' : 'Confirmed';
  const warm = offered || invited || item.urgent && item.canRequest;
  function action(key, primary, label) {
    const title = label || actions[key][0];
    return <Button title={title} disabled={busy} type={primary ? 'primary' : 'soft'}
      accessibilityHint={clientName(data, job) + ', ' + dateText(job.date) + ', ' + job.role}
      onPress={() => onAction(item, key)} />;
  }
  const equipment = job.equipment || job.equipmentPolicy?.items || [];
  const details = <>
    <View style={[s.between,{flexWrap:'wrap',marginBottom:posting ? 3 : 5}]}>
      <Text style={s.dim}>{!singleDay && dateText(job.date,'history')}{job.jobNumber ? (singleDay ? '#' : ' · #') + job.jobNumber : ''}</Text>
      <Badge text={badge} warm={warm}/>
    </View>
    <View style={s.row}>
      <Text style={[s.title,s.flex]}>{clientName(data,job)}</Text>
      {!posting && !invited && <Button title="Site instructions" accessibilityState={{expanded}}
        accessibilityHint={clientName(data, job) + ', ' + job.role + ', ' + shiftTime(job)}
        style={{minHeight:26,minWidth:44,marginRight:-12}} hitSlop={{top:9,bottom:9}} onPress={toggle}>
        <View style={{transform:[{rotate:expanded ? '-90deg' : '90deg'}]}}><Icon name="Next" size={16} color={s.dim.color}/></View>
      </Button>}
    </View>
    <Text style={s.body}>{job.role}</Text>
    <Text style={[s.active,{fontSize:23,fontWeight:'800',marginTop:posting ? 3 : 5,fontVariant:['tabular-nums']}]}>{shiftTime(job)}</Text>
    {(expanded || job.end < job.start || (job.timeZone && job.timeZone !== 'Pacific/Auckland')) &&
      <Text style={s.note}>{job.end < job.start ? 'Ends ' + dateText(addDays(job.date,1)) + ' · ' : ''}
        {job.timeZone?.replace(/_/g,' ') || 'Worksite local time'}</Text>}
    <Text style={s.note}>{[job.siteName,job.location !== job.siteName && job.location,posting && !equipment.length && job.summary].filter(Boolean).join(' · ')}{posting && equipment.map(e => ' · '+e.name+', '+supplies[e.supply]).join('')}</Text>
    {(!posting || equipment.length > 0) && !!job.summary && <Text style={s.note}>{job.summary}</Text>}
    {!posting && equipment.map((e,i) => <Text style={s.note} key={i}>{e.quantity > 1 ? e.quantity + ' × ' : ''}{e.name} · {supplies[e.supply]}</Text>)}
  </>;
  const summary = posting || invited ? <View style={{gap:1}}>{details}</View> :
    <Pressable accessible={false} style={{gap:2}} onPress={toggle}>{details}</Pressable>;
  return <Transition style={[s.card,posting && {gap:8,paddingVertical:14}]}>
    {highlight ? highlight(summary) : summary}
    {!!conflict && <View style={{gap:4}}>
      <Text style={s.bold}>Training overlap · {conflict.title}</Text>
      <Text style={s.note}>Check with your agency about which booking to attend.</Text>
      <Button title="View training" type="soft" onPress={showTraining}/>
    </View>}
    {!posting && !invited && <>
      {submit && <Travel key={[job.id,job.revision,job.arrivalUpdate?.at].join('/')} job={job} data={data} busy={busy} submit={submit} retry={retry} />}
      {expanded && <Transition style={{gap:8}}><Arrival job={job} client={client}/></Transition>}
    </>}
    {offered && !!job.offerId && <>
      {job.started && <Text style={s.note}>This shift has started. Check the arrival instructions before accepting the remaining hours.</Text>}
      {job.equipmentBlocked ? <Text style={s.bold}>Confirm your equipment in More → Site actions before accepting.</Text> : action('accept', true, job.started ? 'Accept late cover' : 'Accept shift')}
      {action('decline', false)}
    </>}
    {swap && job.swap && <Text style={s.note}>{job.swap.status === 'awaiting' ?
      'Waiting for a replacement to accept' : 'Swap awaiting agency review'}</Text>}
    {swap && (expanded || job.swap || showSwap) && action(job.swap ? 'swap-withdraw' : 'swap-request', false)}
    {posting && item.canRequest && action('open-work/request', true, item.urgent ? 'Accept cover' : 'Request shift')}
    {posting && item.canWithdraw && action('open-work/withdraw', false)}
    {invited && action('swap-accept', true)}
    {invited && action('swap-decline', false)}
  </Transition>;
}

export function ConfirmAction({pending, data, cancel, submit}) {
  const s = useTheme();
  const [text, setText] = useState('');
  const {item, action} = pending;
  const job = item.work || item;
  const reason = action === 'swap-request';
  const note = action === 'open-work/request';
  const cover = note && item.urgent;
  const label = cover ? 'Accept cover' : actions[action][0];
  const prompt = reason ? 'Reason for the agency' : 'Note for the agency (optional)';
  return <Sheet close={cancel} style={s.menu}>{dismiss =>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:14}}>
          <Text style={s.title} accessibilityRole="header">{label}?</Text>
          <Text style={s.bold}>{clientName(data, job)} · {job.role}</Text>
          <Text style={s.body}>{dateText(job.date)} · {shiftTime(job)} · {job.timeZone || 'Worksite local time'}</Text>
          <Text style={s.body}>{cover ? 'Accepting confirms this shift immediately if still available.' : descriptions[action]}</Text>
          {(reason || note) && <>
            <Text style={s.bold}>{prompt}</Text>
            <TextInput accessibilityLabel={prompt} style={s.field} multiline maxLength={reason ? 500 : 300}
              value={text} onChangeText={setText} />
          </>}
          <Button type="primary" title={'Confirm ' + label.toLowerCase()} disabled={reason && !text.trim()}
            onPress={() => dismiss(() => submit(item, action, text))} />
          <Button title="Cancel" onPress={() => dismiss()} />
        </ScrollView>
  }</Sheet>;
}
