import React,{useEffect,useRef,useState} from 'react';
import {AppState,Linking,ScrollView,Text} from 'react-native';
import {Sheet} from '../../components/Motion';
import {Button,useTheme} from '../../components/ui';
import {workerBackupUrl} from './workerBackup';

// Fixed demo configuration only. Never derive this from an invite, browser URL or notification.
const testOrigin = 'https://ts-test-worker-170444147377.australia-southeast1.run.app';
export const backupAddress = workerBackupUrl(testOrigin,'test');

// The demo can only reconcile local records. Never call Hours.load(true) or replay a write.
export async function checkDemoReturn({demo,worker,service,vault}) {
  const verify = await demo.session(worker.id)('GET','/api/workspace');
  if (verify.status!==200 || verify.data?.workers?.length!==1 || verify.data.workers[0].id!==worker.id)
    throw Error('Worker changed');
  await service.store.refresh('');
  const current = service.store.get();
  if (current.busy || current.data?.workers[0]?.id!==worker.id) throw Error('Roster unavailable');
  const [device,agency] = await Promise.all([vault.read('device',{}),vault.read('agency',{})]);
  service.attendance(device.events || {},device.finished);
  return Object.fromEntries(Object.entries(agency.sheets || {}).filter(([id])=>!device.entries?.[id]));
}

export function WorkerBackup({signedOut=false,refresh,close,signOut}) {
  const s = useTheme();
  const [selected,select] = useState(!signedOut);
  const [status,setStatus] = useState('ready');
  const waiting = useRef(false);
  const checking = useRef(false);
  const needsCheck = ['away','checking','error'].includes(status);
  async function reconcile() {
    if (checking.current || !waiting.current) return;
    checking.current = true;
    setStatus('checking');
    try {
      await refresh?.();
      waiting.current = false;
      setStatus('done');
    } catch {
      setStatus('error');
    } finally {
      checking.current = false;
    }
  }
  useEffect(()=>{
    const sub = AppState.addEventListener('change',state=>{
      if (state==='active' && waiting.current) reconcile();
    });
    return ()=>sub.remove();
  },[refresh]);
  async function launch() {
    if (!selected || !backupAddress || waiting.current) return;
    waiting.current = true;
    setStatus('away');
    try {
      await Linking.openURL(backupAddress);
    } catch {
      waiting.current = false;
      setStatus('failed');
    }
  }
  return <Sheet locked={needsCheck} close={()=>{if (!waiting.current) close();}} style={s.menu}>{dismiss=>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:14,paddingBottom:12}}>
      <Text accessibilityRole="header" style={s.title}>Web backup</Text>
      {!selected ? <>
        <Text style={s.body}>Choose your agency to open its worker website.</Text>
        <Button title="Test Company" type="soft" onPress={()=>select(true)}/>
      </>:<>
        <Text style={s.bold}>Test Company · External browser</Text>
        <Text style={s.body}>Internet required. The website may already be signed in. Check the account and use fictional records only. Sign out of the browser separately.</Text>
        <Text style={s.note}>Your demo drafts stay here. Browser actions change the test website and won’t sync into this demo.</Text>
        {status==='failed' && <Text accessibilityRole="alert" style={s.bold}>Couldn’t open the browser. Hold the address to copy it into Safari or Chrome.</Text>}
        <Text selectable style={s.label}>{backupAddress}</Text>
        {status==='error' && <Text accessibilityRole="alert" style={s.bold}>Couldn’t verify the demo records. Check again before continuing.</Text>}
        {status==='done' && <Text accessibilityLiveRegion="polite" style={s.bold}>{signedOut?'Still signed out of the demo.':'Local demo records refreshed. No drafts were sent.'}</Text>}
        {needsCheck ? <Button title={status==='checking'?'Checking demo…':'Check demo and return'} type="primary"
          disabled={status==='checking'} onPress={reconcile}/> :
          <Button type="primary" title="Open Test Company in browser" onPress={launch}/>}
        {status==='error' && !!signOut && <Button title="Sign out of demo" onPress={signOut}/>}
      </>}
      {!needsCheck && <Button title="Back to demo" onPress={()=>dismiss(close)}/>}
    </ScrollView>
  }</Sheet>;
}
