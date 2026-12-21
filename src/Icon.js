import React from 'react';
import Svg, {Path} from 'react-native-svg';

const paths = {
  Shifts: 'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM3 10h18M8 3v4m8-4v4',
  Hours: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  Inbox: 'M3 13l3-8h12l3 8v6H3ZM3 13h6a3 3 0 0 0 6 0h6',
  Profile: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21c1-6 15-6 16 0',
  More: 'M5 12a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0ZM13.4 12a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0ZM21.8 12a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0Z',
  Bell: 'M4 18h16l-2-3V10a6 6 0 0 0-12 0v5ZM10 20h4',
  Back: 'M15 5l-7 7 7 7',
  Next: 'M9 5l7 7-7 7',
  Filter: 'M3 5h18M6 12h12m-9 7h6',
  Search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
  QR: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h3v7m4-7v3m0 4h-1',
};
export function Icon({name, color, size=22}) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
    <Path d={paths[name]} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>;
}
