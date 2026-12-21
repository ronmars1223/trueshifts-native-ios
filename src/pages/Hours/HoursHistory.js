import {Transition} from '../../components/Motion';
import React from 'react';
import {Text} from 'react-native';
import {useTheme} from '../../components/ui';
import {minutesLabel} from './hours';
import {clientName, shiftTime} from '../Shifts/roster';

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
