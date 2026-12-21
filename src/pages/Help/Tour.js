import React, {useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, BackHandler, ScrollView, Text, View, useWindowDimensions} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Button, useTheme} from '../../components/ui';
import {progressKey, tourLabel} from './learning';

// Only step identifiers are stored. Scope this hook to a keyed worker/workspace session.
const memory = new Map();
export function useTour(workspace, worker, steps) {
  const key = progressKey(workspace, worker);
  const [saved, setSaved] = useState(memory.get(key));
  const [index, setIndex] = useState(null);
  useEffect(() => {
    let active = true;
    if (!memory.has(key)) {
      AsyncStorage.getItem(key).then(value => {
        if (active && value && !memory.has(key)) setSaved(value);
      }).catch(() => {});
    }
    return () => { active = false; };
  }, [key]);

  function save(id) {
    memory.set(key, id);
    setSaved(id);
    AsyncStorage.setItem(key, id).catch(() => {}); // Session memory still works without disk.
  }
  function go(i) {
    const step = steps[i];
    save(step?.id || 'done');
    setIndex(step ? i : null);
  }
  const resume = steps.findIndex(step => step.id === saved);
  return {
    label: tourLabel(resume >= 0 || saved === 'done' ? saved : null),
    index, count: steps.length, current: steps[index],
    start: () => {
      const value = memory.get(key) || saved;
      go(Math.max(0, steps.findIndex(step => step.id === value)));
    },
    back: () => go(index - 1), next: () => go(index + 1),
    exit: () => setIndex(null),
    open: () => { save(steps[index + 1]?.id || 'done'); setIndex(null); },
  };
}

export function TourCard({tour, open}) {
  const s = useTheme();
  const {height} = useWindowDimensions();
  const {index, current: step, count} = tour;
  const position = 'Step ' + (index + 1) + ' of ' + count;
  const announce = position + '. ' + step.control + '. ' + step.title + '. ' + step.body;
  const ref = useRef(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      ref.current?.scrollTo({y: 0, animated: false});
      AccessibilityInfo.announceForAccessibility(announce);
    }, 120);
    return () => clearTimeout(timer);
  }, [announce]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {tour.exit(); return true;});
    return () => back.remove();
  }, [tour]);

  return <View accessibilityViewIsModal onAccessibilityEscape={tour.exit}
    style={[s.card, {maxHeight: height * 0.52, padding: 0, borderWidth: 2, borderColor: '#4384ed', margin: 6}]}>
    <ScrollView ref={ref} contentContainerStyle={{padding: 14, gap: 10}}>
      <View style={[s.between, {flexWrap: 'wrap'}]}>
        <Text style={s.label}>{position}</Text>
        <Button title="Save & exit" onPress={tour.exit} />
      </View>
      <View style={s.row} accessible accessibilityRole="progressbar"
        accessibilityLabel="Tour progress" accessibilityValue={{min:1, max:count, now:index+1}}>
        {Array.from({length:count}, (_,i) => <View key={i} style={{flex: 1, height: 5,
          borderRadius: 3, backgroundColor: i <= index ? '#2472e4' : '#b4c9ed'}} />)}
      </View>
      <Text style={s.title} accessibilityRole="header" accessibilityLabel={step.control + '. ' + step.title}>{step.title}</Text>
      <Text style={s.body}>{step.body}</Text>
      {!!step.action && <Button title={step.action} type="soft" onPress={open} />}
      <View style={[s.wrap,{justifyContent:'space-between'}]}>
        <Button title="Back" disabled={index === 0} onPress={tour.back} />
        <Button title={index === count - 1 ? 'Finish' : 'Next'} type="primary"
          style={{paddingHorizontal: 28}} onPress={tour.next} />
      </View>
    </ScrollView>
  </View>;
}
