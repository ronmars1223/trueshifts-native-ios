import React from 'react';
import Svg, {Path} from 'react-native-svg';

const paths = {
  Mail: 'M5 5h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 7l9 6 9-6',
  Lock: 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V8a5 5 0 0 1 10 0v2M12 14v3',
  Eye: 'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  EyeOff: 'M3 3l18 18M9 5q7-2 13 7l-2 3M6 7l-4 5q6 10 15 6M10 10a3 3 0 0 0 4 4',
  Info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5m0-9v.5',
  Shifts: 'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM3 10h18M8 3v4m8-4v4',
  Hours: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  Inbox: 'M3 13l3-8h12l3 8v6H3ZM3 13h6a3 3 0 0 0 6 0h6',
  Profile: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21c1-6 15-6 16 0',
  More: 'M5 12a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0ZM13.4 12a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0ZM21.8 12a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0Z',
  Bell: 'M4 18h16l-2-3V10a6 6 0 0 0-12 0v5ZM10 20h4',
  Back: 'M15 5l-7 7 7 7',
  Next: 'M9 5l7 7-7 7',
  Filter: 'M3 5h18M6 12h12m-9 7h6',
  Down:'M6 9l6 6 6-6',
  Up:'M6 15l6-6 6 6',
  Check:'M4 12l5 5L20 6',
  Views:'M3 6h18M3 12h18M3 18h18M8 4v4m8 2v4m-8 2v4',
  Tag:'M3 3h9l9 9-9 9-9-9ZM8 7a1 1 0 1 0 0 2 1 1 0 1 0 0-2',
  Briefcase:'M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2ZM8 7V4h8v3M3 12q9 4 18 0m-9 1v3',
  Swap:'M3 8h17l-4-4M21 16H4l4 4',
  History:'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
  Pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  Gear:'M4 16v-3a8 8 0 0 1 5-7M15 6a8 8 0 0 1 5 7v3M9 11V4h6v7M2 16h20v4H2Z',
  External:'M14 4h6v6M20 4L10 14M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5',
  Search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
  QR: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h3v7m4-7v3m0 4h-1',
};
export function Icon({name, color, size=22}) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
    <Path d={paths[name]} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
  </Svg>;
}
