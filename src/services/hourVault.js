import 'react-native-get-random-values';
import * as Keychain from 'react-native-keychain';

export function receiptId() {
  const bytes = global.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = 64 | (bytes[6] & 15);
  bytes[8] = 128 | (bytes[8] & 63);
  const hex = Array.from(bytes,b => b.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}

// One encrypted record per demo workspace, worker and purpose. Never fall
// back to an unprotected store, including when the device is locked.
export function hourVault(scope) {
  const options = name => ({service:'trueshifts.demo.hours.v1.' + encodeURIComponent(scope) + '.' + name,
    accessible:Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    storage:Keychain.STORAGE_TYPE.AES_GCM_NO_AUTH});
  return {
    async read(name, fallback) {
      const row = await Keychain.getGenericPassword(options(name));
      if (!row) return fallback;
      const saved = JSON.parse(row.password);
      if (saved.scope !== scope) throw Error('Wrong account');
      return saved.value;
    },
    async write(name, value) {
      const ok = await Keychain.setGenericPassword('hours', JSON.stringify({scope,value}), options(name));
      if (!ok) throw Error('Storage unavailable');
    },
  };
}
