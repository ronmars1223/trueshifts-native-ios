import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Image, Linking, Platform, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Button, useTheme} from '../../components/ui';
import {readSchedule, answerOffer} from './localWorker';

// Only the native test build can mount this screen. Never pass an invitation or session.
const backup = 'https://ts-test-worker-170444147377.australia-southeast1.run.app/browser';

function WebBackup() {
  const s = useTheme();
  const [failed, setFailed] = useState(false);
  const [opening, setOpening] = useState(false);
  async function open() {
    setOpening(true);
    setFailed(false);
    try { await Linking.openURL(backup); }
    catch { setFailed(true); }
    finally { setOpening(false); }
  }
  return <View style={s.card}>
    <Text style={s.title}>Test Company</Text>
    <Text style={s.body}>Sign in to your invited worker account in your browser. Internet required.</Text>
    <Button title="Open web backup" type="primary" disabled={opening} onPress={open} />
    {failed && <Text selectable accessibilityRole="alert" style={s.note}>Copy this address into your browser: {backup}</Text>}
    <Text style={s.note}>Sign out in the browser separately, especially on a shared phone.</Text>
  </View>;
}

export function Preview({dark}) {
  const s = useTheme();
  const [local, setLocal] = useState(false);
  return <ScrollView contentContainerStyle={styles.content}>
    <View style={styles.panel}>
      <Image source={dark ? require('./logo-dark.png') : require('./logo-light.png')}
        accessibilityLabel="True Shifts" accessible resizeMode="contain" style={styles.logo} />
      {local ? <Schedule leave={() => setLocal(false)} /> : <>
        <Text accessibilityRole="header" style={s.big}>Staff sign in</Text>
        <WebBackup />
        <View style={s.hero}>
          <Text style={s.title}>Local practice</Text>
          <Text style={s.body}>View fictional shifts from your Mac. Changes stay in the Atlas Staffing demo.</Text>
          <Button title="Open local shifts" type="chip" onPress={() => setLocal(true)} />
        </View>
      </>}
    </View>
  </ScrollView>;
}

function Schedule({leave}) {
  const s = useTheme();
  const [schedule, setSchedule] = useState(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  const active = useRef(true);
  const sync = useCallback(async (current, shift, action) => {
    if (lock.current || !active.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    let uncertain = false;
    if (shift) {
      try { await answerOffer(current, shift, action); }
      catch { uncertain = true; }
    }
    try {
      const updated = await readSchedule();
      setSchedule(updated);
      if (shift) setMessage(uncertain ? 'Could not confirm your reply. Check the refreshed roster before trying again.' :
        'Reply sent. The schedule has been refreshed.');
    } catch {
      setSchedule(null);
      setMessage(shift ? 'Refresh and check the roster before trying again. Your reply may have been received.' :
        'Cannot load the local demo. Start True Shifts on your Mac.' + (Platform.OS === 'android' ?
        ' Connect this device using adb reverse tcp:4179 tcp:4179.' : ' Use the iPhone Simulator on the same Mac.'));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }, []);
  useEffect(() => {
    sync();
    const subscription = AppState.addEventListener('change', state => {
      active.current = state === 'active';
      if (active.current) sync();
    });
    return () => subscription.remove();
  }, [sync]);
  return <>
    <View style={s.between}>
      <Text style={[s.big,s.flex]} accessibilityRole="header">My shifts</Text>
      <Button title="Refresh" type="chip" disabled={busy} onPress={() => sync()} />
    </View>
    <Text style={s.label}>Atlas Staffing · Local practice</Text>
    {schedule && <Text style={s.body}>{schedule.name} · Worksite times</Text>}
    {(busy || !!message) && <Text accessibilityLiveRegion="polite" style={s.note}>{busy ? 'Updating shifts…' : message}</Text>}
    {schedule?.shifts.length === 0 && <Text style={s.body}>No upcoming shifts or offers.</Text>}
    {schedule?.shifts.map(shift => <View key={shift.id} style={s.card}>
      <Text style={s.label}>{shift.status === 'offered' ? 'Awaiting reply' : 'Confirmed'} · Job {shift.jobNumber}</Text>
      <Text style={s.title}>{shift.role}</Text>
      <Text style={s.body}>{shift.date} · {shift.start}–{shift.end}</Text>
      <Text style={s.note}>{shift.location}</Text>
      {shift.status === 'offered' && <View style={s.row}>
        <Button title="Accept shift" style={s.flex} type="primary" disabled={busy} onPress={() => sync(schedule, shift, 'accept')} />
        <Button title="Decline" type="soft" disabled={busy} onPress={() => sync(schedule, shift, 'decline')} />
      </View>}
    </View>)}
    <Button title="Back to sign in" disabled={busy} onPress={leave} />
    {!schedule && <WebBackup />}
  </>;
}

const styles = StyleSheet.create({
  content: {flexGrow:1, justifyContent:'center', padding:20},
  panel: {width:'100%', maxWidth:500, alignSelf:'center', gap:16},
  logo: {width:'58%', maxWidth:218, aspectRatio:720/176, alignSelf:'center', marginBottom:6},
});
