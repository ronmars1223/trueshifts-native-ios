import React, {useState} from 'react';
import {Text} from 'react-native';
import {Camera, useCameraDevice, useCameraPermission, useCodeScanner} from 'react-native-vision-camera';
import {Transition} from '../../components/Motion';
import {Button, useTheme} from '../../components/ui';
import {bookingJobs, workerOrigin} from './hours';

export function BookingScanner({jobs, choose, cancel}) {
  const s = useTheme();
  const [message, setMessage] = useState('');
  const [matches, setMatches] = useState([]);
  const [scanning, scan] = useState(false);
  const {hasPermission, requestPermission} = useCameraPermission();
  const device = useCameraDevice('back');
  function read(value) {
    scan(false);
    const assigned = bookingJobs(value,jobs);
    setMatches(assigned);
    setMessage(assigned.length ? 'Review your assignment before checking in.' : 'No confirmed job matches this booking and date.');
  }
  const scanner = useCodeScanner({codeTypes:['qr'], onCodeScanned:codes => {
    if (codes[0]?.value && scanning) read(codes[0].value);
  }});
  async function start() {
    setMatches([]);
    setMessage('');
    try {
      if (device && (hasPermission || await requestPermission())) { scan(true); return; }
    } catch {}
    setMessage('Camera unavailable. Choose your assigned job from Hours.');
  }
  const sample = jobs.find(job => job.attendanceBooking && job.canCheckIn);
  return <Transition screen={scanning || message} style={s.card}>
    <Text style={s.title}>Booking check-in</Text>
    <Text style={s.body}>Scan the site QR to find your job. No location access is needed.</Text>
    {scanning && device && hasPermission ?
      <Camera style={{height:260}} device={device} isActive codeScanner={scanner}
        onError={() => { scan(false); setMessage('Camera unavailable. Use Hours instead.'); }} /> :
      <Button title="Open camera" type="primary" onPress={start} />}
    {!!sample && !matches.length && <Button title="Use demo QR" type="soft"
      onPress={() => read(workerOrigin + '/?bookingCheckIn=' + sample.attendanceBooking + '&date=' + sample.date)} />}
    {!!message && <Text style={s.body} accessibilityLiveRegion="polite">{message}</Text>}
    {matches.map(j => <Button key={j.id} title={'Review job ' + j.jobNumber + ' · ' + j.role}
      type="primary" onPress={() => choose(j)} />)}
    <Button title="Cancel" onPress={cancel} />
  </Transition>;
}
