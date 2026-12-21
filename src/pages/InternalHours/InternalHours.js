import React from 'react';
import {Text, View} from 'react-native';
import {Button, useTheme} from '../../components/ui';
import {addDays, shiftTime} from '../Shifts/roster';
import {categories, zones, newEntry, checkEntry} from './internalTime';
import {pending, returned, date, replace} from '../../shared/review';
import {Panel, Field, Choices, ReviewActions} from '../../components/ReviewControls';

const duration = total=>Math.floor(total/60)+'h '+total%60+'m';

export function InternalHours({state,save,data}) {
  const s = useTheme();
  const {entry,entries,week} = state;
  const days = Array.from({length:7},(_,i)=>addDays(week,i));
  const rows = entries.filter(row=>days.includes(row.date));
  const check = checkEntry(entry,entries,data);
  const edit = patch=>save({entry:{...entry,...patch}});
  function changeWeek(delta) {
    const next = addDays(week,delta);
    save({week:next,entry:newEntry(next)});
  }
  function submit() {
    if (check.error) return;
    const row = {...entry,...check,id:entry.id || entries.length+1,status:pending};
    save({entry:newEntry(entry.date),entries:[row,...entries.filter(other=>other.id!==row.id)]});
  }
  return <>
    <Panel hero title={duration(rows.reduce((sum,item)=>sum+item.minutes,0))+' recorded'}
      subtitle={date(week)+' – '+date(days[6])+' · Agency work only'}>
      <View style={s.wrap}>
        <Button title="Previous week" disabled={!!entry.id} onPress={()=>changeWeek(-7)}/>
        <Button title="Next week" disabled={!!entry.id || addDays(week,7)>data.today} onPress={()=>changeWeek(7)}/>
      </View>
    </Panel>
    {rows.map(row=>{
      const decide = status=>save({entries:replace(entries,row,{status})});
      return <Panel key={row.id} title={row.category} status={row.status}
        subtitle={date(row.date)+' · '+shiftTime(row)+' · '+row.place}>
        <Text style={s.bold}>{duration(row.minutes)} · {row.pause} min unpaid</Text>
        {!!row.note && <Text style={s.body}>{row.note}</Text>}
        {row.status===pending && <ReviewActions correction approve={()=>decide('Approved')} decline={()=>decide(returned)}/>}
        {row.status===returned && <Button title="Correct hours" type="soft" disabled={!!entry.id}
          onPress={()=>save({entry:row})}/>}
      </Panel>;
    })}
    <Panel title={entry.id?'Correct hours for review':'Record internal hours'}>
      <Choices label="Work date" items={days.filter(day=>day<=data.today).map(date)}
        value={date(entry.date)} onChange={label=>edit({date:days.find(day=>date(day)===label)})}/>
      <Choices label="Work category" items={categories} value={entry.category} onChange={category=>edit({category})}/>
      <Choices label={'Site time · '+zones[entry.place]} items={Object.keys(zones)} value={entry.place}
        onChange={place=>edit({place})}/>
      <View style={s.row}>
        <View style={s.flex}><Field label="Start (HH:mm)" value={entry.start} maxLength={5} onChange={start=>edit({start})}/></View>
        <View style={s.flex}><Field label="Finish (HH:mm)" value={entry.end} maxLength={5} onChange={end=>edit({end})}/></View>
      </View>
      <Field label="Unpaid break (minutes)" keyboardType="number-pad" maxLength={4} value={entry.pause} onChange={pause=>edit({pause})}/>
      <Field label="Work notes (optional)" maxLength={800} value={entry.note} onChange={note=>edit({note})}/>
      <Text style={s.bold} accessibilityLiveRegion="polite">{check.error ||
        duration(check.minutes)+' paid'+(entry.end<entry.start?' · Overnight':'')}</Text>
      <Button type="primary" title={entry.id?'Resubmit hours':'Submit internal hours'} disabled={!!check.error} onPress={submit}/>
      {!!entry.id && <Button title="Cancel correction" onPress={()=>save({entry:newEntry(entry.date)})}/>}
    </Panel>
  </>;
}
