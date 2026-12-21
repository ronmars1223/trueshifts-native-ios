import React, {useState} from 'react';
import {Text, TextInput} from 'react-native';
import {Transition} from '../../components/Motion';
import {Button, useTheme} from '../../components/ui';
import {estimate} from '../../shared/operations';
import {clientName, dateText, shiftTime} from '../Shifts/roster';
import {minutesLabel} from '../Hours/hours';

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
