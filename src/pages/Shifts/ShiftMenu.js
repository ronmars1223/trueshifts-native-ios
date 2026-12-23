import React, {useEffect, useRef, useState} from 'react';
import {Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {Button, useTheme} from '../../components/ui';
import {Transition} from '../../components/Motion';
import {Icon} from '../../components/Icon';

const views = [
  ['My week','Shifts'], ['Upcoming','Hours'], ['Offers','Tag'],
  ['Open work','Briefcase'], ['Swaps','Swap'], ['Changes','History'],
];

export function ShiftMenu({value, counts, disabled, onChange, compact}) {
  const s = useTheme();
  const {width,height,fontScale} = useWindowDimensions();
  const trigger = useRef(null);
  const [anchor,setAnchor] = useState(null);
  const open = !!anchor && !disabled;
  const close = () => setAnchor(null);

  useEffect(() => {
    if (disabled) setAnchor(null);
  },[disabled]);

  function show() {
    if (disabled) return;
    const place = (x,y,w,h) => {
      if (w && h) setAnchor(current => current && {center:x+w/2,top:y+h+8});
    };
    setAnchor({center:width/2,top:(StatusBar.currentHeight || 0)+112});
    // The translucent Android modal includes the status bar. measureInWindow subtracts it.
    if (Platform.OS === 'android') {
      trigger.current?.measure((_,__,w,h,x,y)=>place(x,y,w,h));
    } else {
      trigger.current?.measureInWindow(place);
    }
  }

  const menuWidth = Math.min(width-32, 264*Math.max(1,fontScale));
  const top = Math.min(anchor?.top || 0,Math.max(12,height-180));
  const left = Math.max(16, Math.min(width-menuWidth-16, (anchor?.center || 0)-menuWidth/2));
  return <View ref={trigger} collapsable={false}>
    <Button title="Shift views" disabled={disabled} onPress={show}
      accessibilityHint={'Current view, '+value+'. Choose a different shift view.'}
      accessibilityState={{expanded:open,disabled:!!disabled}}
      style={[s.row,styles.trigger,{backgroundColor:s.hero.backgroundColor},compact && styles.compact]}>
      {compact ? <Icon name="Views" size={21} color={s.selectedLabel.color}/> : <>
        <Text style={[s.label,s.selectedLabel,{fontSize:14}]}>{value}</Text>
        <Icon name={open ? 'Up' : 'Down'} size={16} color={s.selectedLabel.color}/>
      </>}
    </Button>
    {open && <Modal visible transparent animationType="none" statusBarTranslucent
      onRequestClose={close}>
      <View style={s.flex} accessibilityViewIsModal onAccessibilityEscape={close}>
        <Pressable style={styles.backdrop} accessibilityRole="button"
          accessibilityLabel="Close shift views" onPress={close}/>
        <Transition style={[s.card,styles.popup,{left,top,width:menuWidth,
          maxHeight:Math.max(64,height-top-32)}]}>
          <ScrollView bounces={false}>
            {views.map(([name,icon]) => {
              const selected = name === value;
              const count = counts[name] || 0;
              const color = selected ? s.selectedLabel.color : s.body.color;
              return <Button key={name} title={name} accessibilityState={{selected}}
                accessibilityHint={count ? String(count) : undefined}
                style={[s.row,styles.item,selected && {backgroundColor:s.hero.backgroundColor}]}
                onPress={() => {
                  close();
                  if (!selected) onChange(name);
                }}>
                <Icon name={icon} size={20} color={selected ? s.active.color : s.dim.color}/>
                <Text style={[s.body,s.flex,{color,fontWeight:selected ? '700' : '500'}]}>{name}</Text>
                {count > 0 && <Text style={[s.label,s.info,styles.count]}>{count}</Text>}
                {selected && <Icon name="Check" size={20} color={s.active.color}/>}
              </Button>;
            })}
          </ScrollView>
        </Transition>
      </View>
    </Modal>}
  </View>;
}

const styles = StyleSheet.create({
  trigger:{gap:4,paddingHorizontal:12,borderRadius:22},
  compact:{width:44,paddingHorizontal:0},
  backdrop:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(11,18,32,0.22)'},
  popup:{position:'absolute',padding:7,borderRadius:22,boxShadow:'0 8px 26px rgba(11,18,32,0.14)'},
  item:{minHeight:50,paddingHorizontal:13,paddingVertical:10,gap:12,borderRadius:15},
  count:{fontSize:12,fontWeight:'700',textAlign:'center',minWidth:23,lineHeight:23,
    borderRadius:12,paddingHorizontal:6,overflow:'hidden',fontVariant:['tabular-nums']},
});
