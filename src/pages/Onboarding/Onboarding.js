import React from 'react';
import {Text} from 'react-native';
import {Button, useTheme} from '../../components/ui';
import {pending, returned, toggle, replace} from '../../shared/review';
import {taskReady} from './taskReady';
import {Panel, Field, Check, ReviewActions} from '../../components/ReviewControls';

export function Onboarding({state,save}) {
  const s = useTheme();
  const {details,tasks} = state;
  const edit = patch=>save({details:{...details,saved:false,...patch}});
  const approved = tasks.filter(t=>t.status==='Approved').length;
  return <>
    <Panel hero title="My details" subtitle="Use fictional details only. All evidence below is simulated."
      status={details.saved?'Saved in demo':undefined}>
      <Field label="Preferred name" value={details.name} onChange={name=>edit({name})}/>
      <Field label="Home city" value={details.city} onChange={city=>edit({city})}/>
      <Field label="Contact number" value={details.phone} keyboardType="phone-pad" maxLength={22} onChange={phone=>edit({phone})}/>
      <Button type="primary" title="Save details" disabled={!details.name.trim() || !details.city.trim() ||
        !/^\+?[\d ()-]+$/.test(details.phone) || details.phone.replace(/\D/g,'').length<7 || details.saved}
        onPress={()=>edit({saved:true})}/>
    </Panel>
    <Text style={s.title}>Tasks and renewals · {approved}/{tasks.length} approved</Text>
    {tasks.map(task=>{
      const patch = changes=>save({tasks:replace(tasks,task,changes)});
      const evidence = task.kind==='proof'?['Sample ID front.jpg','Sample ID back.jpg']:
        task.kind==='renewal'?['Sample first aid.pdf']:[];
      return <Panel key={task.kind} title={task.title} subtitle={task.text} status={task.status}>
        {task.status===pending || task.status==='Approved'?<>
          {!!task.note && <Text style={s.body}>{task.note}</Text>}
          {task.files.map(f=><Text key={f} style={s.label}>{f}</Text>)}
          {task.status===pending && <ReviewActions correction approve={()=>patch({status:'Approved'})}
            decline={()=>patch({status:returned,checked:false,files:[]})}/>}
        </>:<>
          {task.status===returned && <Text style={s.note}>Please check the details and submit again.</Text>}
          {evidence.map(f=><Check key={f} title={'Attach '+f} checked={task.files.includes(f)}
            onChange={()=>patch({files:toggle(task.files,f),checked:false})}/>)}
          {task.kind!=='response' && <Check title={evidence.length?'I reviewed the sample evidence':'I understand the briefing'}
            checked={task.checked} onChange={checked=>patch({checked})}/>}
          <Field label={task.kind==='response'?'Response':'Note (optional)'} value={task.note} maxLength={1000}
            onChange={note=>patch({note})}/>
          <Button type="primary" title={task.kind==='renewal'?'Submit renewal':'Submit '+task.title.toLowerCase()} disabled={!taskReady(task)}
            onPress={()=>patch({status:pending})}/>
        </>}
      </Panel>;
    })}
  </>;
}
