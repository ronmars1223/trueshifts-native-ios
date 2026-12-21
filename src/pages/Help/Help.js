import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AccessibilityInfo, AppState, BackHandler, ScrollView, Text, TextInput, View, useColorScheme} from 'react-native';
import Video from 'react-native-video';
import {Scene, Transition} from '../../components/Motion';
import {Icon} from '../../components/Icon';
import {Button, Header, Menu, useTheme} from '../../components/ui';
import {searchGuides, time, videoSource} from './learning';

function Guide({topic, offline, scroll, choosing}) {
  const s = useTheme();
  const {lesson} = topic;
  const source = useMemo(() => lesson && videoSource(topic.id), [topic.id, lesson]);
  const player = useRef(null);
  const queued = useRef(null);
  const ready = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [failed, setFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const canPlay = !!lesson && !offline && !failed;

  useLayoutEffect(() => {
    const instance = player.current;
    const events = AppState.addEventListener('change', state => {
      if (state !== 'active') setPlaying(false);
    });
    return () => {
      events.remove();
      // Release native playback on unmount, including account changes.
      if (instance && player.current === instance) instance.pause();
    };
  }, [canPlay]);
  useEffect(() => { if (choosing) setPlaying(false); }, [choosing]);

  function jump(at) {
    if (!canPlay) return;
    if (ready.current) player.current?.seek(at, 0);
    else queued.current = at;
    setEnded(false);
    setPlaying(true);
    scroll.current?.scrollTo({y: 0, animated: false});
  }

  return <>
    <Text style={s.big} accessibilityRole="header">{lesson?.title || topic.title}</Text>
    {canPlay && <>
      <View style={{backgroundColor: '#091d3d', borderRadius: 16, overflow: 'hidden'}}>
        <Video ref={player} testID="lesson-video" source={source}
          style={{width: '100%', aspectRatio: 16/9}} resizeMode="contain"
          paused={!playing || choosing} playInBackground={false} playWhenInactive={false}
          allowsExternalPlayback={false} ignoreSilentSwitch="ignore"
          onLoad={() => {
            ready.current = true;
            if (queued.current != null) player.current?.seek(queued.current, 0);
            queued.current = null;
          }}
          onError={() => { setPlaying(false); setFailed(true); }}
          onSeek={({currentTime}) => setSeconds(Math.floor(currentTime))}
          onProgress={({currentTime}) => setSeconds(Math.floor(currentTime))}
          onEnd={() => { setPlaying(false); setEnded(true); }} />
      </View>
      <View style={[s.between, {flexWrap: 'wrap'}]}>
        <Button title={playing ? 'Pause video' : ended ? 'Replay video' : 'Play video'}
          type="primary" onPress={() => ended ? jump(0) : setPlaying(!playing)} />
        <Text style={s.bold} testID="lesson-time" accessibilityLabel={seconds + ' of ' + lesson.seconds + ' seconds'}>
          {time(seconds)} / {time(lesson.seconds)}
        </Text>
      </View>
    </>}
    {!!lesson && !canPlay && <Text style={s.bold} accessibilityRole="alert">
      {offline ? 'Offline. Follow the written steps below.' : 'Video unavailable. Follow the written steps below.'}
    </Text>}
    <Text style={s.body}>{topic.body}</Text>
    {!!lesson && <>
      <Text style={s.title} accessibilityRole="header">Transcript</Text>
      {canPlay && <Text style={s.note}>Choose a chapter to play from that point.</Text>}
      {lesson.chapters.map(([at, line], i) => {
        const active = seconds >= at && seconds < (lesson.chapters[i+1]?.[0] ?? Infinity);
        if (!canPlay) return <Text key={at} style={s.body}>{i + 1}. {line}</Text>;
        return <Button key={at} title={'Play from ' + at + ' seconds. ' + line}
          testID={'chapter-' + at} accessibilityState={{selected: active}}
          type={active ? 'soft' : undefined} onPress={() => jump(at)}
          style={{padding: 12, alignItems: 'flex-start', gap: 5}}>
          <Text style={s.label}>▶  {time(at)}</Text>
          <Text style={s.body}>{line}</Text>
        </Button>;
      })}
    </>}
  </>;
}

export function Help({tour, start, close, offline, demo, switchWorker}) {
  const s = useTheme();
  const dark = useColorScheme() === 'dark';
  const search = useRef(null);
  // Keep the native text stable while the results change. Restore it only on returning to the list.
  const previousSearch = useRef('');
  const [query, setQuery] = useState('');
  const [topic, select] = useState(null);
  const [menu, show] = useState(false);
  const scroll = useRef(null);
  const matches = searchGuides(query);
  const back = () => topic ? select(null) : close();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {back(); return true;});
    return () => sub.remove();
  });
  useEffect(() => {
    scroll.current?.scrollTo({y: 0, animated: false});
    AccessibilityInfo.announceForAccessibility(topic?.lesson?.title || topic?.title || 'How to use the app');
  }, [topic]);

  return <View style={[s.flex, {width: '100%', maxWidth: 620, alignSelf: 'center'}]}
    onAccessibilityEscape={back}>
    <Header title="How to use the app" back={back} backLabel={topic ? 'All topics' : 'Back'}>
      <Button title="Close" style={s.toolbarButton} onPress={close}><Text style={s.toolbarLabel}>Close</Text></Button>
    </Header>
    {menu && <Menu title="Demo worker" choices={[...demo.workers.map(w => w.name), 'Sign out of demo']}
      close={() => show(false)} choose={name => switchWorker(demo.workers.find(w => w.name === name)?.id || null)} />}
    <Scene screen={topic?.id} style={s.flex}>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      ref={scroll} contentContainerStyle={s.inset}>
      {topic ? <Transition><Guide key={topic.id} topic={topic} offline={offline} scroll={scroll} choosing={menu} /></Transition> :
        <>
          <Button title={tour.label} type="primary" onPress={start} />
          <View style={[s.row,s.field,{minHeight:52,paddingVertical:0}]}>
            <Icon name="Search" color={s.note.color} size={20}/>
          <TextInput style={[s.flex,s.body,{color:s.bold.color,fontSize:16,minHeight:50}]} accessibilityLabel="Search help" placeholder="Search by task"
            ref={search} defaultValue={previousSearch.current} autoCapitalize="none" onChangeText={setQuery} maxLength={100} returnKeyType="search" autoCorrect={false}
            placeholderTextColor={dark ? '#b5c5de' : '#50627c'} />
          </View>
          {!!query && <View style={[s.between,{flexWrap:'wrap'}]}>
            <Text accessibilityLiveRegion="polite" style={s.note}>{matches.length ? matches.length + ' found' : 'No matches. Try a shorter search.'}</Text>
            <Button title="Clear search" onPress={() => {search.current?.clear(); setQuery('');}} />
          </View>}
          {matches.map(item => {
            const detail = item.lesson && !offline ? 'Video · ' + time(item.lesson.seconds) : 'Written guide';
            return <Button card title={item.title} key={item.id} accessibilityHint={detail}
              style={[s.card,s.row,{paddingHorizontal:16,paddingVertical:16}]} onPress={() => {previousSearch.current = query; select(item);}}>
              <View style={[s.flex,{gap:3}]}>
                <Text style={[s.bold,{fontSize:16}]}>{item.title}</Text>
                <Text style={s.note}>{detail}</Text>
              </View>
              <Icon name="Next" size={18} color={s.active.color}/>
            </Button>;
          })}
          <Text style={s.note}>For help with a booking, a timesheet or a password reset, contact your agency.</Text>
        </>}
      <Button title="Demo worker" onPress={() => show(true)}/>
    </ScrollView>
    </Scene>
  </View>;
}
