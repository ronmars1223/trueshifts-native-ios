import React from 'react';
import {View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Button,TintedText,useTheme} from '../components/ui';
import {Icon} from '../components/Icon';

const tabs = ['Shifts','Hours','Inbox','Profile','More'];

export function Navigation({route,visit,openMore,highlight,active,disabled}) {
  const s = useTheme();
  const current = tabs.includes(route) ? route : 'More';
  return <SafeAreaView edges={['bottom']} style={{backgroundColor:s.nav.backgroundColor}}>
    <View style={s.nav} accessibilityElementsHidden={!!active}
    pointerEvents={active ? 'none' : 'auto'}>
    {tabs.map(name => {
      const selected = current === name;
      const color = selected ? s.active.color : s.dim.color;
      const button = <Button title={name} accessibilityRole="button" disabled={disabled} accessibilityState={{selected,disabled}}
        onPress={name === 'More' ? openMore : () => visit(name)} style={{paddingVertical:3,gap:3}}>
        <Icon name={name} size={21} color={selected ? color : s.inactiveIcon.color}/>
        <TintedText color={color} style={{fontSize:10,fontWeight:'600',textAlign:'center'}}>{name}</TintedText>
      </Button>;
      return <View key={name} style={s.flex}>{name === 'More' ? highlight(button) : button}</View>;
    })}
    </View>
  </SafeAreaView>;
}
