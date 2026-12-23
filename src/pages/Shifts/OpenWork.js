import React, {useState} from 'react';
import {Text, View} from 'react-native';
import {Button, Chip, ChoiceStrip, Menu, useTheme} from '../../components/ui';
import {Scene} from '../../components/Motion';
import {Icon} from '../../components/Icon';
import {addDays} from './roster';

const choices = ['All','Urgent cover','This week','Nearby'];

export function OpenWork({data, cards, section}) {
  const s = useTheme();
  const [filter,setFilter] = useState('All');
  const [open,show] = useState(false);
  const available = data.openWork.filter(post => post.canRequest);
  const end = addDays(data.today,7);
  const rows = available.filter(post => {
    if (filter === 'Urgent cover') return post.urgent;
    if (filter === 'This week') return post.work.date >= data.today && post.work.date < end;
    if (filter === 'Nearby') return post.nearby === true;
    return true;
  });
  return <>
    {section('Requests awaiting approval', data.openWork.filter(i => i.canWithdraw))}
    <View style={[s.between,{marginTop:3}]}>
      <Text style={[s.title,s.flex]} accessibilityRole="header">Available shifts</Text>
      <Button type="soft" title="Filter" style={s.row} onPress={() => show(true)}>
        <Icon name="Filter" color={s.label.color} size={19}/><Text style={s.label}>Filter</Text>
      </Button>
    </View>
    <ChoiceStrip contentContainerStyle={[s.row,{flexGrow:1,gap:6}]}>
      {choices.map(name => <Chip key={name} title={name} selected={name === filter}
        style={{flexGrow:1,paddingHorizontal:10,minHeight:44}} onPress={() => setFilter(name)}/>)}
    </ChoiceStrip>
    {open && <Menu title="Open work" choices={choices} value={filter} choose={setFilter} close={() => show(false)}/>}
    <Scene screen={filter} style={{gap:12}}>
      {filter === 'Nearby' && <Text style={s.note}>Uses the demo’s nearby tags. No device location is shared.</Text>}
      {rows.length ? cards(rows) : <Text style={s.note}>No available shifts right now</Text>}
    </Scene>
    {section('Recent requests', data.openWork.filter(i => !i.canRequest && !i.canWithdraw && i.request).reverse())}
  </>;
}
