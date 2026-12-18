import React, {createContext, useContext} from 'react';
import {Modal, Pressable, StyleSheet, Text, View, ScrollView} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

export const Theme = createContext(null);
export const useTheme = () => useContext(Theme);

export function theme(dark) {
  const ink = dark ? '#f3f7ff' : '#0b1b38';
  const muted = dark ? '#b5c5de' : '#50627c';
  const line = dark ? '#30415e' : '#dde6f3';
  const link = dark ? '#91beff' : '#1254c4';
  const paper = dark ? '#13233c' : '#ffffff';
  return StyleSheet.create({
    page: {flex: 1, backgroundColor: dark ? '#081325' : '#f1f6fe'},
    flex: {flex: 1},
    row: {flexDirection: 'row', alignItems: 'center', gap: 8},
    wrap: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10},
    between: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
    toolbar: {minHeight: 60, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8},
    inset: {paddingHorizontal: 16, paddingTop: 6, paddingBottom: 28, gap: 16},
    card: {backgroundColor: paper, padding: 18, borderRadius: 21, gap: 10},
    hero: {backgroundColor: '#103b87', borderRadius: 24, padding: 18, overflow: 'hidden', gap: 10},
    orbit: {position: 'absolute', right: -94, top: -158, height: 340, width: 340,
      borderRadius: 170, borderWidth: 52, borderColor: '#ffffff0c', backgroundColor: '#ffffff08'},
    big: {fontSize: 28, fontWeight: '800', color: ink, letterSpacing: -0.8},
    title: {fontSize: 21, fontWeight: '700', color: ink, letterSpacing: -0.4},
    bold: {fontSize: 16, fontWeight: '700', color: ink},
    body: {fontSize: 16, lineHeight: 23, color: ink},
    note: {fontSize: 14, lineHeight: 20, color: muted},
    dim: {fontSize: 13, color: muted},
    label: {fontSize: 15, fontWeight: '700', color: link},
    light: {color: '#ffffff'},
    pale: {color: '#e0ebff'},
    line: {height: StyleSheet.hairlineWidth, backgroundColor: line, marginVertical: 4},
    touch: {minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4},
    primary: {borderRadius: 14, minHeight: 48, padding: 12, backgroundColor: '#1459cc'},
    soft: {borderRadius: 14, minHeight: 44, padding: 12, backgroundColor: dark ? '#203b65' : '#eaf2ff'},
    field: {color: ink, fontSize: 16, minHeight: 116, borderRadius: 14, borderWidth: 1,
      borderColor: muted, padding: 14, textAlignVertical: 'top'},
    menu: {backgroundColor: paper, padding: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%'},
    profileIcon: {width: 29, height: 29, borderRadius: 15, backgroundColor: '#1659ce',
      alignItems: 'center', justifyContent: 'center', gap: 2},
  });
}

export function Button({title, onPress, type, disabled, children, style, ...props}) {
  const s = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled}
      accessibilityState={{disabled: !!disabled}} onPress={onPress} {...props}
      style={({pressed}) => [s.touch, s[type], style, {opacity: disabled ? 0.45 : pressed ? 0.64 : 1}]}>
      {children || <Text style={[s.label, type === 'primary' && s.light]}>{title}</Text>}
    </Pressable>
  );
}

export function Menu({title, choices, close, choose}) {
  const s = useTheme();
  return (
    <Modal transparent visible onRequestClose={close} animationType="fade">
      <View style={{flex: 1, justifyContent: 'flex-end', backgroundColor: '#08142973'}}>
        <Pressable style={s.flex} accessible={false} onPress={close} />
        <SafeAreaView edges={['bottom']} style={s.menu}>
          <View style={s.between}>
            <Text style={s.title}>{title}</Text>
            <Button title="Cancel" onPress={close} />
          </View>
          <ScrollView>
            {choices.map(name => (
              <View key={name}>
                <View style={s.line} />
                <Button title={name} style={{alignItems: 'flex-start'}} onPress={() => {close(); choose(name);}}>
                  <Text style={s.body}>{name}</Text>
                </Button>
              </View>
            ))}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
