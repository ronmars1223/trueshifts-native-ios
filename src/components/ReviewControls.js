import React from 'react';
import {Text, TextInput, View} from 'react-native';
import {Badge, Button, Chip, useTheme} from './ui';
import {Transition} from './Motion';
import {pending, returned} from '../shared/review';

export function Panel({title,subtitle,status,hero,children}) {
  const s = useTheme();
  return <Transition style={hero?s.hero:s.card}>
    <View style={s.wrap}>
      <Text accessibilityRole="header" style={[hero?s.title:s.bold,{flexGrow:1,flexShrink:1}]}>{title}</Text>
      {!!status && <Badge text={status} info={status===pending || status==='Scheduled'}
        warm={[returned,'Declined','To do','Unable to attend','Revoked'].includes(status)}/>}
    </View>
    {!!subtitle && <Text style={s.note}>{subtitle}</Text>}
    {children}
  </Transition>;
}

export function Field({label,value,onChange,maxLength=80,...props}) {
  const s = useTheme();
  return <View style={{gap:5}}>
    <Text style={s.dim}>{label}</Text>
    <TextInput style={[s.field,{minHeight:48,paddingVertical:11}]} accessibilityLabel={label}
      value={value} onChangeText={onChange} maxLength={maxLength} autoCorrect={false} {...props}/>
  </View>;
}

export function Choices({label,items,value,onChange}) {
  const s = useTheme();
  return <>
    <Text style={s.dim}>{label}</Text>
    <View style={s.wrap}>{items.map(name=><Chip key={name} title={name} selected={name===value}
      onPress={()=>onChange(name)}/>)}</View>
  </>;
}

export function Check({title,checked,onChange}) {
  const s = useTheme();
  return <Button title={title} accessibilityRole="checkbox" accessibilityState={{checked:!!checked}}
    style={s.row} onPress={()=>onChange(!checked)}>
    <View style={{width:24,height:24,borderWidth:1,borderRadius:7,borderColor:s.label.color,
      backgroundColor:checked?s.primary.backgroundColor:'transparent',alignItems:'center',justifyContent:'center'}}>
      {checked && <Text style={[s.light,{fontWeight:'800',fontSize:15}]} maxFontSizeMultiplier={1.15}>✓</Text>}
    </View>
    <Text style={[s.body,s.flex]}>{title}</Text>
  </Button>;
}

export function ReviewActions({approve,decline,correction}) {
  const s = useTheme();
  return <>
    <View style={s.line}/>
    <Text style={s.dim}>Simulate an agency decision</Text>
    <View style={s.wrap}>
      <Button type="soft" title="Demo approve" onPress={approve}/>
      <Button title={correction?'Demo request changes':'Demo decline'} onPress={decline}/>
    </View>
  </>;
}
