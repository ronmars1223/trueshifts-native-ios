import React,{useState} from 'react';
import {NativeModules,Text,View} from 'react-native';
import {Chip,Button,useTheme} from '../../components/ui';
import {receiptId} from '../../services/hourVault';
import {Field} from '../../components/RequestFields';
import {attachment} from '../../shared/siteActions';
import {optionsFor,prepareForm} from './requiredForms';

function Question({field,value,change}) {
  const s = useTheme();
  const [error,say] = useState('');
  const {label,type,required} = field;
  const title = label+(required ? ' · Required' : '');
  async function pick() {
    try {
      const selected = await NativeModules.EvidencePicker.pick();
      if (selected == null) return;
      const file = attachment([],selected);
      if (type === 'photo' && file.name.endsWith('.pdf')) throw Error();
      change(file);
      say('');
    } catch {say('Select a supported file up to 5 MB.');}
  }
  function checkbox(name,checked,toggle) {
    return <Button title={name} type={checked ? 'primary' : 'soft'} accessibilityRole="checkbox"
      accessibilityState={{checked}} onPress={toggle}/>;
  }
  if (type === 'heading' || type === 'info') return <Text style={type === 'heading' ? s.title : s.body}>{label}</Text>;
  if (type === 'checkbox') return checkbox(title,!!value,() => change(!value));
  if (type === 'signature') return <>
    <Text style={s.body}>{field.statement}</Text>
    <Field label={title} maxLength={120} value={value?.name || ''} onChangeText={name => change({...value,name})}/>
    {checkbox('I accept this declaration',!!value?.accepted,() => change({...value,accepted:!value?.accepted}))}
  </>;
  if (type === 'file' || type === 'photo') return <>
    <Text style={s.body}>{title}</Text>
    <Button type="soft" title={value ? 'Remove '+value.name : 'Attach '+type} onPress={value ? () => change(null) : pick}/>
    {!!error && <Text style={s.note}>{error}</Text>}
  </>;
  if (optionsFor(field)) return <>
    <Text style={s.note}>{title}</Text>
    <View style={s.wrap}>{optionsFor(field).map(name => {
      const multi = type === 'multi';
      const selected = multi ? !!value?.includes(name) : value === name;
      return <Chip key={name} title={name} selected={selected} style={{flexGrow:1,flexBasis:76,paddingHorizontal:6}} onPress={() => change(multi ?
          selected ? value.filter(item => item !== name) : [...(value || []),name] : name)}/>;
    })}</View>
  </>;
  return <Field label={title} value={String(value ?? '')} onChangeText={change}
    multiline={type === 'textarea'} maxLength={type === 'textarea' ? 2400 : 300}/>;
}

export function AssignedForm({record,submit}) {
  const s = useTheme();
  const [raw,set] = useState(record.answers || {});
  const {visible,valid,tooLarge} = prepareForm(record,raw);
  return <>
    {visible.map(field => <View key={field.id} style={{gap:8}}>
      <Question field={field} value={raw[field.id]} change={value => set(last => ({...last,[field.id]:value}))}/>
      {!!field.help && <Text style={s.note}>{field.help}</Text>}
    </View>)}
    {!valid && Object.keys(raw).length > 0 && <Text style={s.note}>{tooLarge ? 'Choose up to 5 files and 12 MB total.' : 'Check the required fields and answer formats.'}</Text>}
    <Button title="Submit form" type="primary" disabled={!valid}
      onPress={() => submit(prepareForm(record,raw,receiptId()).request)}/>
  </>;
}
