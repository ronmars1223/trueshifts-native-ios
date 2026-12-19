import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Text, View, ScrollView, useWindowDimensions} from 'react-native';
import {Button, Menu, useTheme} from './ui';
import {dateText, jobs, roster, shiftTime, respond, week} from './roster';

import {tourSteps} from './learning';
import {useTour, TourCard} from './Tour';
import {Help} from './Help';

const modes = {Roster: '', Loading: 'Loading shifts…', Empty: 'No shifts on this date',
  Offline: 'You’re offline', Error: 'Couldn’t load shifts'};

function Spot({id, active, anchor, children}) {
  const focus = id === active;
  return <View ref={focus ? anchor : null} collapsable={false} testID={focus ? 'highlight-' + id : undefined}>
    {children}
    {focus && <View pointerEvents="none" style={{position:'absolute', top:-4, bottom:-4, left:-4, right:-4,
      borderRadius: 14, borderWidth: 3, borderColor: '#f3a51e', backgroundColor: '#f3a51e15'}} />}
  </View>;
}

export function Today({openProfile, worker, workspace, switchWorker, demo}) {
  const s = useTheme();
  const initial = {...roster, workers: [worker]};
  const [data, setData] = useState(initial);
  const [selected, setDay] = useState(roster.today);
  const [expanded, expand] = useState(null);
  const [notice, notify] = useState('');
  const [mode, setMode] = useState('Roster');
  const [menu, showMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const [more, setMore] = useState(false);
  const anchor = useRef(null);
  const body = useRef(null);
  const scroll = useRef(null);
  const viewport = useRef(0);
  const offset = useRef(0);
  const position = useRef(0);
  const {width, height, fontScale} = useWindowDimensions();
  const dayWidth = Math.max(Math.floor((Math.min(width, 620) - 92) / 7), Math.ceil(37 * fontScale));
  const list = jobs(data, selected);

  const tour = useTour(workspace, worker.id, tourSteps(list));
  const active = tour.current?.id;
  const spot = {active, anchor};

  function center() {
    if (!active || !anchor.current || !body.current) return;
    anchor.current.measureLayout?.(body.current, (x,y,w,h) => {
      scroll.current?.scrollTo({y: Math.max(0, y - (viewport.current - h)/2), animated: false});
    });
  }
  useEffect(() => {
    if (!active) {
      scroll.current?.scrollTo({y: position.current, animated: false});
      return;
    }
    const timer = setTimeout(center, 75);
    return () => clearTimeout(timer);
  }, [active, width, height, fontScale]);

  function start() {
    position.current = help ? 0 : offset.current;
    setMode('Roster');
    setHelp(false);
    tour.start();
  }
  function openStep() {
    // Only explicit, read-only destinations. No offer or submission callbacks.
    if (active === 'shifts') position.current = offset.current;
    tour.open();
    if (active === 'shifts') expand(list[0].id);
    if (active === 'profile') openProfile();
    if (active === 'more') setMore(true);
    if (active === 'help') setHelp(true);
  }

  function select(day) {
    setDay(day);
    notify('');
    expand(null);
  }
  function reset(next) {
    const person = demo.workers.find(w => w.name === next);
    if (person) { switchWorker(person.id); return; }
    setData(initial);
    select(roster.today);
    setMode(next);
  }
  function reply(shift, accept) {
    if (active) return;
    setData(old => respond(old, shift, accept));
    notify(accept ? 'Demo offer accepted' : 'Demo offer declined');
    expand(null);
  }

  if (help) return <Help tour={tour} start={start} close={() => setHelp(false)}
    offline={mode === 'Offline'} demo={demo} switchWorker={switchWorker} />;

  return (
    <View style={s.flex}>
      {menu && <Menu title="Demo states" choices={[...Object.keys(modes), ...demo.workers.map(w => w.name)]}
        choose={reset} close={() => showMenu(false)} />}
      {more && <Menu title="More" choices={['How to use the app', 'My profile']}
        choose={item => item === 'My profile' ? openProfile() : setHelp(true)} close={() => setMore(false)} />}
      <ScrollView ref={scroll} style={s.flex} onLayout={e => {viewport.current = e.nativeEvent.layout.height; center();}}
        onScroll={e => {offset.current = e.nativeEvent.contentOffset.y;}} scrollEventThrottle={100}
        onContentSizeChange={center}
        scrollEnabled={!active} pointerEvents={active ? 'none' : 'auto'}
        accessibilityElementsHidden={!!active} importantForAccessibility={active ? 'no-hide-descendants' : 'auto'}>
        <View ref={body} collapsable={false} style={[s.inset, {width: '100%', maxWidth: 620, alignSelf: 'center'}]}>
          <View style={[s.between, {flexWrap: 'wrap'}]}>
            <Text style={s.title} accessibilityRole="header">My shifts</Text>
            <View style={[s.wrap, {gap: 14}]}>
              {mode === 'Roster' && <>
                <Spot id="profile" {...spot}>
                  <Button title="My profile" onPress={openProfile} style={{minWidth: 44}}>
                    <View style={[s.profileIcon, {minWidth: 34, minHeight: 34, width: 'auto', height: 'auto', padding: 4}]}>
                      <Text style={[s.label, s.light]}>{worker.name.split(' ').map(p => p[0]).join('')}</Text>
                    </View>
                  </Button>
                </Spot>
                <Spot id="more" {...spot}><Button title="More" onPress={() => setMore(true)} /></Spot>
              </>}
              <Button title="Demo" onPress={() => showMenu(true)}><Text style={s.label}>Demo ▾</Text></Button>
            </View>
          </View>
      {mode !== 'Roster' ?
        <View style={[s.inset, {paddingTop: 48}]}>
          <Text style={s.big}>Today</Text>
          <View style={s.card}>
            {mode === 'Loading' && <ActivityIndicator />}
            <Text style={s.title}>{modes[mode]}</Text>
            {mode === 'Offline' && <>
              <Text style={s.note}>Reconnect to check your latest shifts.</Text>
              <Button title="How to use the app" type="soft" onPress={() => setHelp(true)} />
            </>}
            {mode === 'Error' && <Text style={s.note}>Your schedule is unavailable. Try again.</Text>}
            <Button title={mode === 'Empty' ? 'Show demo roster' : 'Try again'} type="primary" onPress={() => reset('Roster')} />
          </View>
        </View> :
        <>
          <View style={s.hero}>
            <View pointerEvents="none" style={s.orbit} />
            <Text style={[s.big, s.light]}>Hi, {data.workers[0].name.split(' ')[0]}</Text>
            <Text style={[s.note, s.pale]}>{dateText(selected)} · Auckland</Text>
            <Spot id="day" {...spot}>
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
            </Spot>
          </View>
          <View style={[s.wrap, {justifyContent: 'space-between'}]}>
            <Button title={tour.label} type="soft" onPress={start} />
            <Spot id="help" {...spot}>
              <Button title="Videos & guides" type="soft" onPress={() => setHelp(true)} />
            </Spot>
          </View>
          <View style={s.between}>
            <Text style={s.title}>{selected === data.today ? 'Today' : dateText(selected, 'short')}</Text>
            <Text style={s.note}>{list.length} {list.length === 1 ? 'shift' : 'shifts'}</Text>
          </View>
          {!!notice && <Text style={s.label} accessibilityLiveRegion="polite">{notice}</Text>}
          {!list.length && <Text style={s.bold}>No shifts on this date</Text>}
          {list.map((job, index) => {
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
              <Spot id={index === 0 ? 'shifts' : 'other'} {...spot}>
              <Button title="Site instructions" accessibilityState={{expanded: open}} style={[s.between, {paddingHorizontal: 0}]}
                onPress={() => expand(open ? null : job.id)}>
                <Text style={s.label}>Site instructions</Text><Text style={s.title}>{open ? '−' : '+'}</Text>
              </Button>
              </Spot>
              {open && <Text style={s.body}>{job.notes}</Text>}
              {offered && <>
                <Button title="Accept demo offer" type="primary" onPress={() => reply(job, true)} />
                <Button title="Decline demo offer" type="soft" onPress={() => reply(job, false)} />
              </>}
            </View>;
          })}
          <Text style={s.dim}>Fictional roster · Changes stay in this demo</Text>
        </>}
        </View>
      </ScrollView>
      {!!active && <TourCard key={active} tour={tour} open={openStep} />}
    </View>
  );
}
