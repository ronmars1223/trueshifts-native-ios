import React, {useEffect, useMemo} from 'react';
import {NativeModules, StatusBar, useColorScheme} from 'react-native';
import {SafeAreaProvider, SafeAreaView, initialWindowMetrics} from 'react-native-safe-area-context';
import {MotionProvider} from './src/components/Motion';
import {Theme, theme} from './src/components/ui';
import {Login} from './src/pages/Login/Login';

export default function App() {
  const dark = useColorScheme() === 'dark';
  const styles = useMemo(() => theme(dark), [dark]);

  useEffect(() => {
    // Discard alerts from older installs. A notification is never a session.
    NativeModules.StaffAlerts?.disable();
  }, []);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <MotionProvider>
        <Theme.Provider value={styles}>
          <SafeAreaView style={styles.page}>
            <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
            <Login dark={dark} />
          </SafeAreaView>
        </Theme.Provider>
      </MotionProvider>
    </SafeAreaProvider>
  );
}
