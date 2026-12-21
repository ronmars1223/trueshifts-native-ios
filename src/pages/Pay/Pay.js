import {Transition} from '../../components/Motion';
import React, {useState} from 'react';
import {Text} from 'react-native';
import {DateTime} from 'luxon';
import {Button, useTheme} from '../../components/ui';
import {receiptId} from '../../services/hourVault';
import {payRequest} from '../../shared/staffRequests';
import {Field} from '../../components/RequestFields';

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
