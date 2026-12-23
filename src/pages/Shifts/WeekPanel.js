import React from 'react';
import {StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {Icon} from '../../components/Icon';
import {Transition} from '../../components/Motion';
import {Button, ChoiceStrip, TintedText, useTheme} from '../../components/ui';
import {addDays, dateText, jobs} from './roster';

export function WeekPanel({first, selected, data, select, setFirst, children}) {
  const s = useTheme();
  const {fontScale} = useWindowDimensions();
  const week = Array.from({length:7}, (_,index)=>addDays(first,index));
  // Share the row equally. Keep the same touch targets and allow scrolling at large text sizes.
  const cellWidth = Math.max(44, Math.ceil(36 * fontScale));
  function page(delta) {
    setFirst(addDays(first,delta));
    select(addDays(selected,delta));
  }
  const days = <ChoiceStrip contentContainerStyle={styles.days}>
    {week.map(day=>{
      const current = day===selected;
      const rows = jobs(data,day);
      const offered = rows.filter(job=>job.status==='offered').length;
      const count = rows.length - offered;
      const label = [dateText(day), count && count + (count === 1 ? ' shift' : ' shifts'),
        offered && offered + (offered === 1 ? ' offer' : ' offers'), !rows.length && 'No shifts'].filter(Boolean).join(', ');
      return <Button key={day} title={label} accessibilityState={{selected:current}} onPress={()=>select(day)}
        style={[styles.day,{flexBasis:cellWidth,backgroundColor:current?s.primary.backgroundColor:'transparent'}]}>
        <TintedText style={[s.dim,styles.weekday]} color={current?s.light.color:s.body.color}>{dateText(day,'short')}</TintedText>
        <TintedText style={[s.bold,styles.number]} color={current?s.light.color:s.bold.color}>{Number(day.slice(-2))}</TintedText>
        <View style={styles.dots}>
          {!!count && <View style={[styles.dot,{backgroundColor:current?'#FFFFFF':'#22815C'}]}/>}
          {!!offered && <View style={[styles.dot,{backgroundColor:current?'#FFE09F':'#BB7215'}]}/>}
        </View>
      </Button>;
    })}
  </ChoiceStrip>;
  return <Transition style={[s.hero,styles.panel]}>
    <View style={s.between}>
      <Button title="Previous 7 days" onPress={()=>page(-7)}>
        <Icon name="Back" color={s.selectedLabel.color} size={18}/>
      </Button>
      <Text style={[s.bold,s.flex,styles.date]}>{dateText(selected)}</Text>
      <Button title="Next 7 days" onPress={()=>page(7)}>
        <Icon name="Next" color={s.selectedLabel.color} size={18}/>
      </Button>
    </View>
    {children(days)}
  </Transition>;
}

const styles = StyleSheet.create({
  panel:{paddingTop:4,paddingHorizontal:9,paddingBottom:10,gap:2},
  date:{fontSize:16,textAlign:'center'},
  days:{flexGrow:1},
  day:{flexGrow:1,paddingVertical:8,paddingHorizontal:0,borderRadius:17,gap:4},
  weekday:{fontSize:12,fontWeight:'600'},
  number:{fontSize:18,fontWeight:'700',fontVariant:['tabular-nums']},
  dots:{height:5,flexDirection:'row',gap:3},
  dot:{width:5,height:5,borderRadius:3},
});
