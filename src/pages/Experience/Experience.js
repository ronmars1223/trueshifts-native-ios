import React from 'react';
import {Text, View} from 'react-native';
import {Button, useTheme} from '../../components/ui';
import {addDays} from '../Shifts/roster';
import {sharePreview} from './sharePreview';
import {Panel, Field, Choices, Check} from '../../components/ReviewControls';
import {toggle, date, replace} from '../../shared/review';

export function Experience({state,save,data}) {
  const s = useTheme();
  const {share,shares} = state;
  const renewals = state.tasks.filter(task=>task.kind==='renewal' && task.status==='Approved');
  const skills = [...state.skills,...renewals.map(()=> 'First aid certificate'),...state.sessions.filter(item=>item.outcome==='Completed').map(item=>item.title)];
  const edit = patch=>save({share:{...share,consent:false,...patch}});
  function create() {
    const row = {...share,id:shares.length+1,expires:addDays(data.today,share.days)};
    save({shares:[row,...shares],share:{label:'',records:[],days:7,consent:false}});
  }
  return <>
    <Panel hero title="Skills and feedback" subtitle={data.workers[0].name+' · Test Company'}>
      <Text style={s.bold}>{skills.length} verified records</Text>
      {skills.map(skill=><Text key={skill} style={s.body}>{skill}</Text>)}
      <View style={s.line}/>
      <Text style={s.bold}>Recent experience</Text>
      <Text style={s.body}>{data.workers[0].id==='w1'?'Warehouse assistant · 3 shifts · 21h 30m':'No completed placements yet.'}</Text>
      <Text style={s.bold}>Placement feedback</Text>
      <Text style={s.body}>{data.workers[0].id==='w1'?'Accurate dispatch checks and clear handovers.':'No placement feedback yet.'}</Text>
    </Panel>
    {shares.map(row=>{
      const records = sharePreview(row,data.today);
      const patch = changes=>save({shares:replace(shares,row,changes)});
      return <Panel key={row.id} title={row.label} status={row.revoked?'Revoked':records.length?'Active':'Expired'}
        subtitle={'Demo link '+row.id+' · Expires '+date(row.expires)}>
        {!!records.length && <>
          <Button type="soft" title={row.preview?'Hide preview':'Preview shared records'} onPress={()=>patch({preview:!row.preview})}/>
          {row.preview && <Text style={s.body}>{data.workers[0].name+' · '+records.join(', ')}</Text>}
          <Button title="Revoke link" onPress={()=>patch({revoked:true,preview:false})}/>
        </>}
      </Panel>;
    })}
    <Panel title="Skills passport" subtitle="Preview what a recipient would see. Demo links work only inside this screen.">
      <Field label="Who is this for?" value={share.label} onChange={label=>edit({label})}/>
      <Choices label="Link expires" items={['7 days','30 days']} value={share.days+' days'}
        onChange={value=>edit({days:parseInt(value,10)})}/>
      <Text style={s.dim}>Records to share</Text>
      {skills.map(name=><Check key={name} title={name} checked={share.records.includes(name)}
        onChange={()=>edit({records:toggle(share.records,name)})}/>)}
      <Check title="I agree to share my name and selected records with anyone who has this link."
        checked={share.consent} onChange={consent=>edit({consent})}/>
      <Button type="primary" title="Create demo link" disabled={!share.label.trim() || !share.records.length || !share.consent} onPress={create}/>
    </Panel>
  </>;
}
