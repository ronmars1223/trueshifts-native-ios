jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-video', () => {
  const React = require('react');
  const {View} = require('react-native');
  const player = {seek: jest.fn(), pause: jest.fn()};
  return {__esModule: true, player, default: React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => player);
    return React.createElement(View, props);
  })};
});

jest.mock('react-native-keychain', () => ({
  ACCESSIBLE:{}, STORAGE_TYPE:{}, getGenericPassword:jest.fn(async () => false),
  setGenericPassword:jest.fn(async () => true),
}));
jest.mock('react-native-get-random-values', () => ({}));
jest.mock('@react-native-community/netinfo', () => ({addEventListener:() => () => {}}));
jest.mock('react-native-vision-camera', () => ({
  useCameraDevice:() => null, useCameraPermission:() => ({hasPermission:false}), useCodeScanner:() => null,
}));

// RN's default Jest mock exposes a function where devices report a state string.
require('react-native').AppState.currentState = 'active';

// Use the system reduced-motion path so presses settle synchronously in component tests.
jest.spyOn(require('react-native').AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
