import React, {useState} from 'react';
import {ActivityIndicator, Text, View, ScrollView, useWindowDimensions} from 'react-native';
import {Button, Menu, useTheme} from './ui';
import {dateText, jobs, roster, shiftTime, respond, week} from './roster';

const modes = {Roster: '', Loading: 'Loading shifts…', Empty: 'No shifts on this date',
  Offline: 'You’re offline', Error: 'Couldn’t load shifts'};

export function Today({openProfile}) {
  const s = useTheme();
  const [data, setData] = useState(roster);
  const [selected, setDay] = useState(roster.today);
  const [expanded, expand] = useState(null);
  const [notice, notify] = useState('');
  const [mode, setMode] = useState('Roster');
  const [menu, showMenu] = useState(false);
  const {width, fontScale} = useWindowDimensions();
  const dayWidth = Math.max(Math.floor((Math.min(width, 620) - 92) / 7), Math.ceil(37 * fontScale));
  const list = jobs(data, selected);

  function select(day) {
    setDay(day);
    notify('');
    expand(null);
  }
  function reset(next) {
    setData(roster);
    select(roster.today);
    setMode(next);
  }
  function reply(shift, accept) {
    setData(old => respond(old, shift, accept));
    notify(accept ? 'Demo offer accepted' : 'Demo offer declined');
    expand(null);
  }

  return (
    <View style={s.flex}>
      <View style={s.toolbar}>
        <View style={{width: 23, height: 22, borderColor: '#2767ce', borderWidth: 2, borderTopWidth: 6,
          borderRadius: 5, alignItems: 'center', justifyContent: 'center'}}>
          <View style={{width: 11, height: 4, borderColor: '#2767ce', borderLeftWidth: 4, borderRightWidth: 4}} />
        </View>
        <Text style={[s.title, s.flex]}>True Shifts</Text>
        {mode === 'Roster' && <Button title="My profile" onPress={openProfile} style={{width: 44}}>
          <View style={s.profileIcon}>
            <View style={{height: 8, width: 8, borderRadius: 4, backgroundColor: 'white'}} />
            <View style={{height: 6, width: 15, borderTopLeftRadius: 9, borderTopRightRadius: 9, backgroundColor: 'white'}} />
          </View>
        </Button>}
        <Button title="Demo" onPress={() => showMenu(true)}><Text style={s.label}>Demo ▾</Text></Button>
      </View>
      {menu && <Menu title="Demo states" choices={Object.keys(modes)} choose={reset} close={() => showMenu(false)} />}
      {mode !== 'Roster' ?
        <View style={[s.inset, {paddingTop: 48}]}>
          <Text style={s.big}>Today</Text>
          <View style={s.card}>
            {mode === 'Loading' && <ActivityIndicator />}
            <Text style={s.title}>{modes[mode]}</Text>
            {mode === 'Offline' && <Text style={s.note}>Reconnect to check your latest shifts.</Text>}
            {mode === 'Error' && <Text style={s.note}>Your schedule is unavailable. Try again.</Text>}
            <Button title={mode === 'Empty' ? 'Show demo roster' : 'Try again'} type="primary" onPress={() => reset('Roster')} />
          </View>
        </View> :
        <ScrollView contentContainerStyle={[s.inset, {width: '100%', maxWidth: 620, alignSelf: 'center'}]}>
          <View style={s.hero}>
            <View pointerEvents="none" style={s.orbit} />
            <Text style={[s.big, s.light]}>Hi, {data.workers[0].name.split(' ')[0]}</Text>
            <Text style={[s.note, s.pale]}>{dateText(selected)} · Auckland</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 4, paddingTop: 6}}>
              {week.map(day => {
                const active = day === selected;
                const count = jobs(data, day).length;
                const color = active ? '#122953' : 'white';
                return <Button key={day} title={dateText(day) + ', ' + count + (count === 1 ? ' shift' : ' shifts')}
                  accessibilityState={{selected: active}} onPress={() => select(day)}
                  style={{backgroundColor: active ? 'white' : '#ffffff1a', width: dayWidth,
                    borderRadius: 13, paddingHorizontal: 0, paddingVertical: 10, gap: 5}}>
                  <Text style={{color, fontSize: 12, fontWeight: '600'}}>{dateText(day, 'short')}</Text>
                  <Text style={[s.bold, {color}]}>{Number(day.slice(-2))}</Text>
                  <View style={{width: 5, height: 5, borderRadius: 3, backgroundColor: count ? color : 'transparent'}} />
                </Button>;
              })}
            </ScrollView>
          </View>
          <View style={s.between}>
            <Text style={s.title}>{selected === data.today ? 'Today' : dateText(selected, 'short')}</Text>
            <Text style={s.note}>{list.length} {list.length === 1 ? 'shift' : 'shifts'}</Text>
          </View>
          {!!notice && <Text style={s.label} accessibilityLiveRegion="polite">{notice}</Text>}
          {!list.length && <Text style={s.bold}>No shifts on this date</Text>}
          {list.map(job => {
            const offered = job.status === 'offered';
            const open = expanded === job.id;
            return <View key={job.id} style={s.card}>
              <View style={[s.wrap, {justifyContent: 'space-between'}]}>
                <Text style={[s.label, {fontSize: 17, fontVariant: ['tabular-nums']}]}>{shiftTime(job)}</Text>
                <View style={{borderRadius: 15, paddingVertical: 5, paddingHorizontal: 12, backgroundColor: offered ? '#ffedb1' : '#d2f7e5'}}>
                  <Text style={{fontSize: 13, fontWeight: '700', color: offered ? '#703900' : '#00573d'}}>{offered ? 'Offer' : 'Confirmed'}</Text>
                </View>
              </View>
              <Text style={s.title}>{data.clients.find(c => c.id === job.clientId)?.name || 'Worksite'}</Text>
              <Text style={s.body}>{job.role}</Text>
              <Text style={s.note}>{job.location}</Text>
              <View style={s.line} />
              <Button title="Site instructions" accessibilityState={{expanded: open}} style={[s.between, {paddingHorizontal: 0}]}
                onPress={() => expand(open ? null : job.id)}>
                <Text style={s.label}>Site instructions</Text><Text style={s.title}>{open ? '−' : '+'}</Text>
              </Button>
              {open && <Text style={s.body}>{job.notes}</Text>}
              {offered && <>
                <Button title="Accept demo offer" type="primary" onPress={() => reply(job, true)} />
                <Button title="Decline demo offer" type="soft" onPress={() => reply(job, false)} />
              </>}
            </View>;
          })}
          <Text style={s.dim}>Fictional roster · Changes stay in this demo</Text>
        </ScrollView>}
    </View>
  );
}
