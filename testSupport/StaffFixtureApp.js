// Jest only. Never import this fictional staff workspace from the app entry point.
import React, {useEffect, useMemo, useState} from 'react';
import {MotionProvider, Transition} from '../src/components/Motion';
import {device} from '../src/services/staffAlerts';
import {AppState, BackHandler, StatusBar, Text, useColorScheme} from 'react-native';
import {SafeAreaProvider, SafeAreaView, initialWindowMetrics} from 'react-native-safe-area-context';
import {Button, Theme, theme} from '../src/components/ui';
import {createDemo} from '../src/demo/demo';
import {Today} from '../src/pages/Shifts/Today';
import {WorkerBackup} from '../src/pages/WebBackup/BackupSheet';
import {Profile} from '../src/pages/Profile/Profile';

const workspace = 'test-company';

export default function App() {
  const dark = useColorScheme() === 'dark';
  const styles = useMemo(() => theme(dark), [dark]);
  const [demo] = useState(createDemo);
  const [backup,showBackup] = useState(false);
  const [tap, setTap] = useState(false);
  const [route, go] = useState('Shifts');
  const profile = route === 'Profile';
  const [worker, setWorker] = useState('w1');

  useEffect(() => {
    if (!profile || !worker) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      go('Shifts');
      return true;
    });
    return () => back.remove();
  }, [profile,worker]);

  useEffect(() => {
    if (!device) return;
    let active = true;
    async function check() {
      if (AppState.currentState !== 'active') return;
      try {
        if (await device.takeTap() && active) {
          go('Shifts');
          setTap(true);
        }
      } catch {}
    }
    check();
    const sub = AppState.addEventListener('change',check);
    const timer = setInterval(check,1500);
    return () => { active = false; sub.remove(); clearInterval(timer); };
  },[]);

  function changeAccount(id) {
    if (id !== worker) {
      showBackup(false);
      device?.disable();
      if (!id) go('Profile');
      setTap(false);
    }
    setWorker(id);
  }
  function switchWorker(id) {
    go(id ? 'Shifts' : 'Profile');
    changeAccount(id);
  }
  const active = demo.workers.find(person => person.id === worker);
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <MotionProvider>
        <Theme.Provider value={styles}>
          <SafeAreaView style={styles.page} edges={active && !tap ? ['top','left','right'] : undefined}>
            <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
            {(tap || !active || route !== 'Shifts') && <Text style={[styles.dim,{textAlign:'center',paddingVertical:5,backgroundColor:styles.hero.backgroundColor}]}>
              True Shifts Demo · Fictional records only
            </Text>}
            {backup && !active && <WorkerBackup signedOut close={()=>showBackup(false)}/>}
            {tap && <Transition style={styles.inset}>
              <Text style={styles.title}>Open your inbox</Text>
              <Text style={styles.body}>Live alerts require sign-in. This preview only opens fictional accounts.</Text>
              {demo.workers.map(person => <Button key={person.id} type="soft" title={'Open demo as ' + person.name}
                onPress={() => { changeAccount(person.id); setTap(false); go('Inbox'); }} />)}
              <Button title="Cancel" onPress={() => setTap(false)} />
            </Transition>}
            {!tap && (active ?
              <Today key={JSON.stringify([workspace,worker])} workspace={workspace}
                route={route} go={go} worker={active} demo={demo} switchWorker={switchWorker} changeAccount={changeAccount} /> :
              <Profile demo={demo} openBackup={()=>showBackup(true)} worker={null} setWorker={changeAccount} />)}
          </SafeAreaView>
        </Theme.Provider>
      </MotionProvider>
    </SafeAreaProvider>
  );
}
