import {Transition} from '../../components/Motion';
import {AssignedForm} from './AssignedForm';
import {inspection} from './requiredForms';
import React, {useState} from 'react';
import {Text, View} from 'react-native';
import {Badge, Button, useTheme} from '../../components/ui';
import {Field} from '../../components/RequestFields';
import {siteRequest} from '../../shared/siteActions';

export function Site({staff,update,receive}) {
  const s = useTheme();
  const [gear,openGear] = useState(false);
  const [note,message] = useState('');
  const actions = [!staff.form && 'Pre-start form',!staff.ack && 'Induction',!staff.received && 'Equipment receipt'].filter(Boolean);
  return <>
    <Transition style={s.hero}>
      <Text style={s.summary}>OUTSTANDING</Text>
      <Text style={s.figure}>{actions.length ? actions.length + (actions.length === 1 ? ' action' : ' actions') : '0 outstanding'}</Text>
      <Text style={[s.summary,{fontSize:13}]}>{actions.join(' · ') || 'All assigned actions completed'}</Text>
    </Transition>
    <Transition style={s.card}>
      <Text style={s.title}>{inspection.schema.title}</Text>
      {staff.form ? <Text style={s.body}>Recorded in demo · PPE in good condition · {staff.form.safe}</Text> :
        <AssignedForm record={inspection} submit={request => update({form:request.body.answers})}/>}
    </Transition>
    <Transition screen={staff.read} style={s.card}>
      <View style={s.between}>
        <View style={s.flex}><Text style={s.bold}>Site induction</Text><Text style={s.note}>Version 1</Text></View>
        {!staff.read && <Button title="Open document" onPress={() => update({read:true})}>
          <Badge info text="Open"/>
        </Button>}
      </View>
      {staff.read && <>
        <Text style={s.body}>Use the marked walkway to dispatch. Sign in with the shift lead and report damaged PPE before starting work.</Text>
        {staff.ack ? <Text style={s.label}>Acknowledged</Text> :
          <Button title="I have read this version" type="soft" onPress={() => siteRequest(staff,'document') && update({ack:true})}/>}
      </>}
    </Transition>
    <Transition screen={gear + ':' + staff.received} style={s.card}>
      <View style={s.between}>
        <View style={s.flex}>
          <Text style={s.bold}>High-visibility vest</Text>
          {!staff.received && <Text style={s.note}>Confirm equipment receipt</Text>}
        </View>
        {!staff.received && !gear && <Button title="Open equipment" onPress={() => openGear(true)}>
          <Badge info text="Open"/>
        </Button>}
      </View>
      {!staff.received ? gear && <Button type="soft" title="Confirm equipment receipt"
        onPress={() => {if (siteRequest(staff,'gear')) {receive(); update({received:true});}}}/> :
        staff.gearRequest ? <Text style={s.body}>Replacement requested · Awaiting review</Text> : <>
          <Text style={s.label}>Receipt confirmed</Text>
          <Field label="Replacement note" value={note} onChangeText={message} maxLength={350}/>
          <Button title="Replace worn vest" onPress={() => update({gearRequest:siteRequest(staff,'replace',note).body})}/>
        </>}
    </Transition>
  </>;
}
