import React, {useState, useEffect, useSyncExternalStore} from 'react';
import {ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, ScrollView, Text,
  TextInput, View, useWindowDimensions, useColorScheme} from 'react-native';
import {Scene, Transition} from '../../components/Motion';
import {Badge,Button,Header, Menu, useTheme} from '../../components/ui';
import {createProfile, outcome, ratingLabel, validConcern} from './performance';
import {dateText} from '../Shifts/roster';

function Metric({label, stat}) {
  const s = useTheme();
  const count = stat.count + (stat.count === 1 ? ' rated shift' : ' rated shifts');
  return <View style={{gap: 6, flexGrow: 1}} accessible
    accessibilityLabel={label + ', ' + (stat.mean ? stat.mean + ' out of 5' : 'No ratings') + ', ' + count}>
    <Text style={s.summary}>{label}</Text>
    {stat.mean ?
      <Text style={s.figure}>{stat.mean} / 5</Text> : <Text style={s.bold}>No ratings</Text>}
    <Text style={[s.dim, s.summary]}>{count}</Text>
  </View>;
}

function Rating({row}) {
  const s = useTheme();
  return <>
    <View style={[s.between,{flexWrap:'wrap'}]}>
      <Text style={s.dim}>{dateText(row.date, 'history')}</Text>
      <Badge text={ratingLabel(row.score).split(' · ')[1]} warm={row.score < 3} accessibilityLabel={ratingLabel(row.score)}/>
    </View>
    <Text style={s.bold}>{row.client}</Text>
    <Text style={s.note}>{row.site} · {row.role}</Text>
    <Text accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{color:s.star.color, fontSize: 20, letterSpacing: 2}}>
      {'★'.repeat(row.score) + '☆'.repeat(5 - row.score)}
    </Text>
    {!!row.comment && <Text style={s.note}>{row.comment}</Text>}
  </>;
}

function History({state, store, account}) {
  const s = useTheme();
  const {width, fontScale} = useWindowDimensions();
  const {overall, recent, history} = state.snapshot;
  const small = (width - 80) / fontScale < 265;
  return <ScrollView contentContainerStyle={s.inset}>
    <Transition style={[s.hero, {flexDirection: small ? 'column' : 'row', gap: 16}]}>
      <Metric label="Overall" stat={overall} />
      <View style={{backgroundColor:s.field.borderColor, ...(small ? {height: 1} : {width: 1})}} />
      <Metric label="Last 30 days" stat={recent} />
    </Transition>
    {!!state.notice && <Text accessibilityLiveRegion="polite" style={s.label}>{state.notice}</Text>}
    {history.length ? <Text accessibilityRole="header" style={[s.title,{marginTop:10}]}>Rating history</Text> :
      <Transition style={s.card}>
        <Text style={s.title}>No ratings yet</Text>
        <Text style={s.note}>Feedback will appear here after a shift is rated.</Text>
      </Transition>}
    {history.map(row => (
      <Transition key={row.id} style={s.card}>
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
      </Transition>
    ))}
    <Text style={s.bold}>Shift performance</Text>
    <Text style={s.note}>Only assessed shifts count. A rating stays in your average until the agency excludes it.</Text>
    {account}
  </ScrollView>;
}

function Review({store, state}) {
  const s = useTheme();
  const dark = useColorScheme() === 'dark';
  return (
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.inset} automaticallyAdjustKeyboardInsets>
        <Transition style={s.card}><Rating row={state.selection} /></Transition>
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

export function Profile({demo, worker, setWorker, exit, openBackup}) {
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
    if (name === 'Open web backup') return openBackup();
    const id = demo.workers.find(w => w.name === name)?.id || null;
    if (id === worker) return;
    store.clear();
    setWorker(id);
  }

  const account = <Button title="Demo worker" onPress={() => showMenu(true)}>
    <Text style={s.label}>Demo · {state.snapshot?.name || 'Select worker'} ▾</Text>
  </Button>;
  return (
    <View style={[s.flex, {width: '100%', maxWidth: 620, alignSelf: 'center'}]}>
      <Header title={reviewing ? 'Raise a concern' : 'My profile'} backLabel={reviewing ? 'Cancel' : 'Back'}
        back={reviewing ? store.closeReview : exit} disabled={reviewing && state.busy}>
        {!reviewing && !!worker && <Button style={s.toolbarButton} title="Refresh" disabled={state.busy} onPress={store.refresh}><Text style={s.toolbarLabel}>Refresh</Text></Button>}
      </Header>
      {menu && <Menu title="Demo worker" close={() => showMenu(false)} choose={choose}
        choices={[...demo.workers.map(w => w.name), ...(worker ? ['Open web backup','Sign out of demo'] : [])]} />}
      <Scene screen={reviewing} style={s.flex}>
      {reviewing ? <Review store={store} state={state} /> :
        state.snapshot ? <History account={account} key={worker} state={state} store={store} /> :
          state.busy ? <ActivityIndicator /> :
            <View style={s.inset}>
              <Text style={s.title}>{worker ? state.notice : 'Signed out'}</Text>
              {worker && <Button title="Try again" type="soft" onPress={() => store.connect(worker, demo.session(worker))} />}
              {account}
              <Button title="Open web backup" type="soft" onPress={openBackup}/>
            </View>}
      </Scene>
    </View>
  );
}
