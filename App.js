import React, {useEffect, useMemo, useState} from 'react';
import {BackHandler, StatusBar, useColorScheme, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView, initialWindowMetrics} from 'react-native-safe-area-context';
import {Theme, theme} from './src/ui';
import {createDemo} from './src/demo';
import {Today} from './src/Today';
import {Profile} from './src/Profile';

const workspace = 'test-company';

export default function App() {
  const dark = useColorScheme() === 'dark';
  const styles = useMemo(() => theme(dark), [dark]);
  const [demo] = useState(createDemo);
  const [profile, setProfile] = useState(false);
  const [worker, setWorker] = useState('w1');

  useEffect(() => {
    if (!profile || !worker) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setProfile(false);
      return true;
    });
    return () => back.remove();
  }, [profile,worker]);

  function switchWorker(id) {
    setProfile(!id);
    setWorker(id);
  }
  const active = demo.workers.find(person => person.id === worker);
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Theme.Provider value={styles}>
        <SafeAreaView style={styles.page}>
          <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
          <View style={profile ? {display: 'none'} : styles.flex}
            accessibilityElementsHidden={profile}
            importantForAccessibility={profile ? 'no-hide-descendants' : 'auto'}>
            {active && <Today key={JSON.stringify([workspace,worker])} workspace={workspace}
              worker={active} demo={demo} switchWorker={switchWorker} openProfile={() => setProfile(true)} />}
          </View>
          {profile && <Profile demo={demo} worker={worker} setWorker={setWorker}
            exit={worker ? () => setProfile(false) : undefined} />}
        </SafeAreaView>
      </Theme.Provider>
    </SafeAreaProvider>
  );
}
