import React, {createContext, useContext, useLayoutEffect, useRef, useState} from 'react';
import {Animated, Pressable, StyleSheet, Text, View, ScrollView} from 'react-native';
import {Sheet, Transition, usePressScale, useReducedMotion, useTint} from './Motion';
import {Icon} from './Icon';

export const Theme = createContext(null);
export const useTheme = () => useContext(Theme);

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);


export function theme(dark) {
  const ink = dark ? '#F3F7FF' : '#0B1220';
  const muted = dark ? '#B5C5DE' : '#526386';
  const line = dark ? '#33466B' : '#D5DEF3';
  const paper = dark ? '#13233C' : '#FFFFFF';
  const blue = '#3D63DD';
  const link = dark ? '#ABC4FF' : '#254BD2';
  const detail = dark ? '#E1EBFF' : '#304063';
  const deepBlue = dark ? '#E1EBFF' : '#1B389F';
  const shadow = dark ? 'none' : '0 1px 3px rgba(11,18,32,0.11)';
  return StyleSheet.create({
    page:{flex:1,backgroundColor:dark ? '#081325' : '#F7F8FC'},
    flex:{flex:1},
    row:{flexDirection:'row',alignItems:'center',gap:8},
    wrap:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8},
    between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
    toolbar:{paddingHorizontal:20,paddingBottom:14,gap:3},
    inset:{paddingHorizontal:20,paddingTop:2,paddingBottom:28,gap:12},
    card:{backgroundColor:paper,padding:18,borderRadius:19,gap:10,boxShadow:shadow},
    hero:{backgroundColor:dark ? '#21375D' : '#E9EFFF',borderRadius:19,padding:18,gap:7},
    big:{fontSize:34,fontWeight:'800',color:ink,letterSpacing:-1},
    figure:{fontSize:34,fontWeight:'700',letterSpacing:-1,color:dark ? ink : '#15274C',fontVariant:['tabular-nums']},
    title:{fontSize:19,fontWeight:'800',color:ink,letterSpacing:-0.35},
    bold:{fontSize:17,fontWeight:'700',color:ink,letterSpacing:-0.2},
    body:{fontSize:15,lineHeight:20,color:detail},
    note:{fontSize:14,lineHeight:19,color:muted},
    dim:{fontSize:13,fontWeight:'500',color:muted},
    label:{fontSize:15,fontWeight:'600',color:link},
    light:{color:'#FFFFFF'}, summary:{color:muted,fontSize:13,fontWeight:'500'},
    line:{height:1,backgroundColor:line,marginVertical:4},
    touch:{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center',paddingHorizontal:4,borderRadius:12},
    primary:{borderRadius:14,minHeight:50,paddingHorizontal:16,paddingVertical:11,backgroundColor:blue},
    disabled:{backgroundColor:dark ? '#31466B' : '#CBD4E8'},
    disabledLabel:{color:dark ? ink : '#405170'},
    soft:{borderRadius:12,minHeight:41,paddingHorizontal:17,paddingVertical:9,backgroundColor:dark ? '#223761' : '#EDF1FC'},
    chip:{borderWidth:1,borderColor:line,borderRadius:30,backgroundColor:paper,paddingHorizontal:14,paddingVertical:7,minHeight:34},
    selected:{backgroundColor:dark ? '#314C80' : '#DCE6FF',borderColor:dark ? '#7795CB' : '#B4CAFF'},
    chipLabel:{fontWeight:'500',fontSize:14,color:detail,textAlign:'center'},
    selectedLabel:{color:deepBlue},
    circle:{width:44,height:44,borderRadius:22,backgroundColor:paper,boxShadow:shadow},
    inputError:{color:dark ? '#FFB8B8' : '#B42318'},
    field:{color:ink,fontSize:16,minHeight:116,borderRadius:12,borderWidth:1,
      borderColor:line,padding:14,textAlignVertical:'top',backgroundColor:paper},
    menu:{backgroundColor:paper,paddingHorizontal:24,paddingBottom:12,paddingTop:12,
      borderTopLeftRadius:25,borderTopRightRadius:25,maxHeight:'85%'},
    profileIcon:{minWidth:44,minHeight:44,borderRadius:24,backgroundColor:blue,alignItems:'center',justifyContent:'center'},
    nav:{flexDirection:'row',minHeight:50,alignItems:'center',backgroundColor:paper,
      borderTopWidth:StyleSheet.hairlineWidth,borderColor:dark ? line : '#BBC8E3',paddingVertical:2},
    inactiveIcon:{color:dark ? muted : '#6B7794'},
    active:{color:link},
    pressed:{backgroundColor:dark ? '#314C80' : '#DCE6FF'},
    pressedChip:{backgroundColor:dark ? '#3A5689' : '#CAD9FF'},
    pressedPrimary:{backgroundColor:'#2541B6'},
    info:{backgroundColor:dark ? '#233B67' : '#E6ECFF',color:deepBlue},
    star:{color:dark ? '#FFCD69' : '#F59D16'},
    segments:{backgroundColor:dark ? '#22365C' : '#E9ECF4',borderRadius:10,padding:2,gap:0},
    segment:{flex:1,borderRadius:8,minHeight:32,paddingVertical:5},
    segmentActive:{backgroundColor:paper,boxShadow:shadow},
    toolbarButton:{paddingHorizontal:0,flexShrink:1},
    toolbarLabel:{color:link,fontSize:17,fontWeight:'400'},
  });
}

export function Button({title,onPress,type,disabled,children,style,card,...props}) {
  const s = useTheme();
  const [pressed,setPressed] = useState(false);
  const base = [s.touch,s[type],style,disabled && type === 'primary' && s.disabled];
  const fill = StyleSheet.flatten(base).backgroundColor || 'transparent';
  const strong = fill === s.primary.backgroundColor;
  const selectedChip = type === 'chip' && fill === s.selected.backgroundColor;
  const highlight = strong ? s.pressedPrimary : selectedChip ? s.pressedChip : s.pressed;
  const color = pressed && !disabled ? highlight.backgroundColor : fill;
  const scale = usePressScale(pressed && !disabled);
  const backgroundColor = useTint(color);
  const label = disabled && type === 'primary' ? s.disabledLabel.color : disabled ? s.dim.color : type === 'primary' ? s.light.color :
    pressed ? s.selectedLabel.color : s.label.color;
  const button = <AnimatedPressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled}
    accessibilityState={{disabled:!!disabled}} onPress={onPress}
    hitSlop={type === 'chip' ? {top:5,bottom:5} : type === 'soft' ? {top:2,bottom:2} : undefined} {...props}
    onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)}
    style={[base,{backgroundColor},scale]}>
    {children || <TintedText style={[s.label,type === 'primary' && {fontSize:17},{textAlign:'center'}]} color={label}>{title}</TintedText>}
  </AnimatedPressable>;
  return card ? <Transition>{button}</Transition> : button;
}

export function TintedText({color,style,children}) {
  const tint = useTint(color);
  return <Animated.Text style={[style,{color:tint}]}>{children}</Animated.Text>;
}

export function Header({title,back,backLabel='Back',disabled,children}) {
  const s = useTheme();
  return <View style={s.toolbar}>
    <View style={[s.between,{minHeight:44}]}>
      {!!back && <Button title={backLabel} onPress={back} disabled={disabled} style={[s.row,s.toolbarButton,{marginLeft:-7,gap:0}]}>
        <Icon name="Back" color={s.label.color} size={19}/>
        <Text style={[s.toolbarLabel,{flexShrink:1}]}>{backLabel}</Text>
      </Button>}
      {children}
    </View>
    <Text accessibilityRole="header" style={s.big}>{title}</Text>
  </View>;
}

export function Badge({text,warm,info,accessibilityLabel}) {
  const s = useTheme();
  const tone = info ? s.info : warm ? {backgroundColor:'#FFF3D6',color:'#7A5A12'} :
    {backgroundColor:'#E3F4EB',color:'#1F6B4A'};
  return <Text accessibilityLabel={accessibilityLabel} style={[tone,{fontSize:12,fontWeight:'700',overflow:'hidden',
    borderRadius:8,paddingVertical:5,paddingHorizontal:11}]}>{text}</Text>;
}

// Keep a selected chip visible even when the choice came from a sheet or the text size changed.
export function ChoiceStrip({children,style,contentContainerStyle}) {
  const ref = useRef(null);
  const viewport = useRef(0);
  const layouts = useRef(new Map());
  const reduced = useReducedMotion();
  const choices = React.Children.toArray(children);
  const selected = choices.find(item => item.props.selected || item.props.accessibilityState?.selected)?.key;
  const previous = useRef(selected);
  function reveal(animated) {
    const layout = layouts.current.get(selected);
    if (!layout || !viewport.current) return;
    ref.current?.scrollTo({x:Math.max(0,layout.x + (layout.width - viewport.current)/2),animated});
  }
  useLayoutEffect(() => {
    reveal(previous.current !== selected && !reduced);
    previous.current = selected;
  },[selected,reduced]);
  return <ScrollView horizontal ref={ref} showsHorizontalScrollIndicator={false} style={style}
    contentContainerStyle={contentContainerStyle} onLayout={event => {
      viewport.current = event.nativeEvent.layout.width;
      reveal(false);
    }}>
    {choices.map(item => React.cloneElement(item,{onLayout:event => {
      layouts.current.set(item.key,event.nativeEvent.layout);
      if (item.key === selected) reveal(false);
    }}))}
  </ScrollView>;
}

export function Chip({title,label=title,selected,count,style,...props}) {
  const s = useTheme();
  const borderColor = useTint(selected ? s.selected.borderColor : s.chip.borderColor);
  return <Button title={title} type="chip" accessibilityState={{selected:!!selected,disabled:!!props.disabled}}
    accessibilityHint={count ? String(count) : undefined} style={[s.row,selected && s.selected,{borderColor},style]} {...props}>
    <TintedText style={s.chipLabel} color={selected ? s.selectedLabel.color : s.chipLabel.color}>{label}</TintedText>
    {!!count && <Text style={[s.label,s.info,{fontSize:12,borderRadius:10,overflow:'hidden',paddingHorizontal:7}]}>{count}</Text>}
  </Button>;
}

export function Menu({title,choices,close,choose,value}) {
  const s = useTheme();
  const [pending,select] = useState(value);
  const filter = value != null;
  return <Sheet close={close} style={s.menu}>{dismiss => {
    const apply = name => dismiss(() => {close(); choose(name);});
    return <>
      <View style={s.between}>
        <Text accessibilityRole="header" style={s.title}>{title}</Text>
        {!filter && <Button title="Cancel" onPress={() => dismiss()}/>}
      </View>
      <ScrollView style={{marginVertical:10}} keyboardShouldPersistTaps="handled">
        {choices.map(name => {
          const checked = pending === name;
          return <Button key={name} title={name} style={[s.between,{minHeight:53,paddingHorizontal:0}]}
            accessibilityRole={filter ? 'radio' : 'button'} accessibilityState={filter ? {checked} : {}}
            onPress={() => filter ? select(name) : apply(name)}>
            <Text style={[s.body,s.flex,{fontSize:16,color:checked ? s.selectedLabel.color : s.bold.color,fontWeight:checked ? '700' : '500'}]}>{name}</Text>
            {filter && <View style={{borderRadius:12,width:24,height:24,padding:4,borderWidth:2,borderColor:checked ? s.active.color : '#97a7c6'}}>
              {checked && <View style={{flex:1,borderRadius:10,backgroundColor:s.active.color}}/>}
            </View>}
          </Button>;
        })}
      </ScrollView>
      {filter && <Button title="Apply filter" type="primary" onPress={() => apply(pending)}/>}
    </>;
  }}</Sheet>;
}
