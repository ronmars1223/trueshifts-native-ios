import React, {useState} from 'react';
import {Text, TextInput, View} from 'react-native';
import {Button, Menu, useTheme} from './ui';

export function Field({label,value,onChangeText,maxLength=500,...props}) {
  const s = useTheme();
  return <View style={{gap:6}}>
    <Text style={s.dim}>{label}</Text>
    <TextInput style={[s.field,{minHeight:48}]} accessibilityLabel={label} autoCorrect={false}
      autoComplete="off" importantForAutofill="no" value={value} onChangeText={onChangeText} maxLength={maxLength} {...props}/>
  </View>;
}

export function Choice({label,items,value,choose}) {
  const s = useTheme();
  const [open,set] = useState(false);
  return <>
    <Text style={s.dim}>{label}</Text>
    <Button style={[s.field,s.between,{minHeight:52,paddingHorizontal:14}]} title={(items[value] || 'Choose')+' ▾'} onPress={() => set(true)}>
      <Text style={[s.flex,s.body]}>{items[value] || 'Choose'}</Text><Text style={s.body}>▾</Text>
    </Button>
    {open && <Menu title={label} choices={Object.values(items)} close={() => set(false)}
      choose={name => choose(Object.keys(items).find(k => items[k] === name))} />}
  </>;
}
