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
