import {NativeModules,PermissionsAndroid,Platform} from 'react-native';

export const device = NativeModules.StaffAlerts;
export async function askPermission() {
  if (!device) return false;
  if (Platform.OS === 'ios') return device.request();
  if (Platform.Version >= 33) {
    const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
    if (await PermissionsAndroid.request(permission) !== PermissionsAndroid.RESULTS.GRANTED) return false;
  }
  return device.permission();
}

// For a future approved Native 02 transport. No production route is assumed.
// replace() must atomically supersede this installation under the verified session.
export function alertRegistration(native, server, session, provider) {
  let generation = 0;
  let registration;
  async function stop() {
    generation++;
    const previous = registration;
    registration = null;
    native.disable();
    if (previous) await server.revoke(previous);
  }
  async function refresh() {
    const ticket = ++generation;
    const valid = await session.verifyWorker() && await native.permission();
    if (ticket !== generation) return false;
    if (!valid) { await stop(); return false; }
    const token = await native.token();
    if (!token || ticket !== generation) return false;
    const next = await server.replace({provider,token,previous:registration});
    if (ticket !== generation) {
      await server.revoke(next);
      return false;
    }
    registration = next;
    native.bind?.(next);
    return true;
  }
  async function open() {
    const ticket = generation;
    if (!await session.verifyWorker() || generation !== ticket) return null;
    const workspace = await session.currentWorkspace();
    return generation === ticket ? workspace : null;
  }
  return {refresh,stop,open};
}
