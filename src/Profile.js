import React, {useState, useEffect, useSyncExternalStore} from 'react';
import {ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, ScrollView, Text,
  TextInput, View, useWindowDimensions, useColorScheme} from 'react-native';
import {Button, Menu, useTheme} from './ui';
import {createProfile, outcome, ratingLabel, validConcern} from './performance';
import {dateText} from './roster';

function Metric({label, stat}) {
  const s = useTheme();
  const count = stat.count + (stat.count === 1 ? ' rated shift' : ' rated shifts');
  return <View style={{gap: 6, flexGrow: 1}} accessible
    accessibilityLabel={label + ', ' + (stat.mean ? stat.mean + ' out of 5' : 'No ratings') + ', ' + count}>
    <Text style={[s.bold, s.pale]}>{label}</Text>
    {stat.mean ?
      <Text style={[s.big, s.light, {fontSize: 34, fontVariant: ['tabular-nums']}]}>
        {stat.mean}<Text style={[s.bold, s.pale]}> / 5</Text>
      </Text> : <Text style={[s.bold, s.light]}>No ratings</Text>}
    <Text style={[s.dim, s.pale]}>{count}</Text>
  </View>;
}

function Rating({row}) {
  const s = useTheme();
  return <>
    <Text style={s.dim}>{dateText(row.date, 'history')}</Text>
    <Text style={s.title}>{row.client}</Text>
    <Text style={s.note}>{row.site} · {row.role}</Text>
    <Text accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{color: '#ed9605', fontSize: 21, letterSpacing: 2}}>
      {'★'.repeat(row.score) + '☆'.repeat(5 - row.score)}
    </Text>
    <Text accessibilityLabel={ratingLabel(row.score)} style={s.bold}>{ratingLabel(row.score)}</Text>
    {!!row.comment && <Text style={s.body}>{row.comment}</Text>}
  </>;
}

function History({state, store}) {
  const s = useTheme();
  const {width, fontScale} = useWindowDimensions();
  const {overall, recent, history} = state.snapshot;
  const small = (width - 68) / fontScale < 252;
  return <ScrollView contentContainerStyle={s.inset}>
    <Text accessibilityRole="header" style={s.big}>Shift performance</Text>
    <View style={[s.hero, {flexDirection: small ? 'column' : 'row', gap: 16}]}>
      <View pointerEvents="none" style={s.orbit} />
      <Metric label="Overall" stat={overall} />
      <View style={{backgroundColor: '#ffffff55', ...(small ? {height: 1} : {width: 1})}} />
      <Metric label="Last 30 days" stat={recent} />
    </View>
    <Text style={s.note}>Only assessed shifts count. A rating stays in your average until the agency excludes it.</Text>
    {!!state.notice && <Text accessibilityLiveRegion="polite" style={s.label}>{state.notice}</Text>}
    {history.length ? <Text accessibilityRole="header" style={s.title}>Rating history and feedback</Text> :
      <View style={s.card}>
        <Text style={s.title}>No ratings yet</Text>
        <Text style={s.note}>Feedback will appear here after a shift is rated.</Text>
      </View>}
    {history.map(row => (
      <View key={row.id} style={s.card}>
        <Rating row={row} />
        {outcome(row) ? <>
          <View style={s.line} />
          <Text style={s.label}>{outcome(row)}</Text>
          {!!row.concern && <Text style={s.body}>{row.concern}</Text>}
          {!!row.response && <>
            <Text style={s.bold}>Agency response</Text>
            <Text style={s.body}>{row.response}</Text>
          </>}
        </> : <Button title="Raise a concern" type="soft" disabled={state.busy}
          accessibilityHint={row.client + ', ' + dateText(row.date, 'history')} onPress={() => store.review(row.id)} />}
      </View>
    ))}
  </ScrollView>;
}

function Review({store, state}) {
  const s = useTheme();
  const dark = useColorScheme() === 'dark';
  return (
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.inset} automaticallyAdjustKeyboardInsets>
        <View style={s.card}><Rating row={state.selection} /></View>
        <Text style={s.bold}>What should your agency review?</Text>
        <TextInput testID="review-input" accessibilityLabel="Describe your concern" multiline
          placeholder="Describe your concern" placeholderTextColor={dark ? '#b5c5de' : '#50627c'}
          value={state.draft} editable={!state.busy} onChangeText={store.edit} style={s.field} />
        <Text style={s.note}>{state.draft.length} / 600 · One concern per rating</Text>
        {state.draft.length > 600 && <Text accessibilityRole="alert" style={s.bold}>Shorten your concern to 600 characters.</Text>}
        <Text style={s.note}>Demo only. Nothing will be sent to the agency.</Text>
        <Button title="Submit demo concern" type="primary" onPress={store.submit}
          disabled={!validConcern(state.draft) || state.busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Profile({demo, worker, setWorker, exit}) {
  const s = useTheme();
  const [store] = useState(createProfile);
  const [menu, showMenu] = useState(false);
  const state = useSyncExternalStore(store.subscribe, store.get);
  const reviewing = !!state.selection;
  useEffect(() => {
    if (worker) store.connect(worker, demo.session(worker));
    return () => store.clear();
  }, [store, worker, demo]);
  useEffect(() => {
    if (!reviewing) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      store.closeReview();
      return true;
    });
    return () => back.remove();
  }, [store, reviewing]);

  function choose(name) {
    const id = demo.workers.find(w => w.name === name)?.id || null;
    if (id === worker) return;
    store.clear();
    setWorker(id);
  }

  return (
    <View style={[s.flex, {width: '100%', maxWidth: 620, alignSelf: 'center'}]}>
      <View style={s.toolbar}>
        <Button title={reviewing ? 'Cancel' : 'Back'} onPress={reviewing ? store.closeReview : exit} disabled={reviewing ? state.busy : !exit} />
        <Text style={[s.bold, s.flex, {textAlign: 'center'}]}>{reviewing ? 'Raise a concern' : 'My profile'}</Text>
        {!reviewing && worker ?
          <Button title="Refresh" disabled={state.busy} onPress={store.refresh} /> : <View style={{width: 54}} />}
      </View>
      {!reviewing && <Button title="Demo worker" onPress={() => showMenu(true)} style={{alignSelf: 'flex-start', marginLeft: 14}}>
        <Text style={s.label}>Demo · {state.snapshot?.name || 'Select worker'} ▾</Text>
      </Button>}
      {menu && <Menu title="Demo worker" close={() => showMenu(false)} choose={choose}
        choices={[...demo.workers.map(w => w.name), ...(worker ? ['Sign out of demo'] : [])]} />}
      {reviewing ? <Review store={store} state={state} /> :
        state.snapshot ? <History key={worker} state={state} store={store} /> :
          state.busy ? <ActivityIndicator /> :
            <View style={s.inset}>
              <Text style={s.title}>{worker ? state.notice : 'Signed out'}</Text>
              {worker && <Button title="Try again" type="soft" onPress={() => store.connect(worker, demo.session(worker))} />}
            </View>}
    </View>
  );
}
