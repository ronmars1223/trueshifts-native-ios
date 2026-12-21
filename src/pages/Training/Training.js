import React from 'react';
import {Text, View} from 'react-native';
import {Button, useTheme} from '../../components/ui';
import {clientName, shiftTime} from '../Shifts/roster';
import {placements, overlaps} from '../../shared/placements';
import {Panel, Field, Choices} from '../../components/ReviewControls';
import {date, replace} from '../../shared/review';

export function Training({state,save,data}) {
  const s = useTheme();
  const sessions = state.sessions;
  const open = sessions.filter(item=>!item.outcome);
  return <>
    <Panel hero title="Training invitations" subtitle={open.filter(item=>!item.reply).length+' awaiting a reply · New Zealand time'}/>
    {open.map(item=>{
      const patch = changes=>save({sessions:replace(sessions,item,changes)});
      const clash = placements(data).find(job=>overlaps(item,job));
      return <Panel key={item.title} title={item.title} status={item.reply || 'Scheduled'}
        subtitle={date(item.date)+' · '+shiftTime(item)+' · '+item.site}>
        {!!clash && <Text style={s.bold}>Overlaps {clientName(data,clash)} · {shiftTime(clash)}. Check with your agency.</Text>}
        <Choices label="Your reply" items={['I can attend','I cannot attend']} value={item.choice} onChange={choice=>patch({choice})}/>
        <Field label="Note to the agency (optional)" value={item.note} maxLength={450} onChange={note=>patch({note})}/>
        <Button type="primary" title={item.reply?'Update reply':'Send reply'} disabled={!item.choice}
          onPress={()=>patch({reply:item.choice==='I can attend'?'Attending':'Unable to attend',sent:item.note})}/>
        {!!item.reply && <>
          <Text style={s.dim}>Simulate an agency outcome</Text>
          <View style={s.wrap}>{(item.reply==='Attending'?['Completed','Attended without credit','Did not attend']:['Excused']).map(outcome=>
            <Button key={outcome} title={outcome} onPress={()=>patch({outcome})}/>)}</View>
        </>}
      </Panel>;
    })}
    <Text style={s.title}>Training history</Text>
    {sessions.filter(item=>item.outcome).map(item=>
      <Panel key={item.title} title={item.title} status={item.outcome} subtitle={date(item.date)+' · '+item.reply}>
        {!!item.sent && <Text style={s.note}>{item.sent}</Text>}
      </Panel>)}
    <Panel title={state.skills[0]} status="Completed" subtitle="12 Dec 2026 · Test Company"/>
  </>;
}
