import React, {createContext, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Animated, Easing, Keyboard, KeyboardAvoidingView, Modal,
  Pressable, StyleSheet, View, useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

const Reduced = createContext(true);
export const useReducedMotion = () => useContext(Reduced);
const SceneKey = createContext('');

export function MotionProvider({children}) {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let current = true;
    AccessibilityInfo.isReduceMotionEnabled()?.then(value => {
      if (current) setReduced(value);
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      current = false;
      setReduced(value);
    });
    return () => { current = false; subscription.remove(); };
  }, []);
  return <Reduced.Provider value={reduced}>{children}</Reduced.Provider>;
}

const animate = (value, toValue, duration) => Animated.timing(value, {
  toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true,
});

// Pass navigation changes through to cards without remounting forms or moving the controls.
export function Scene({screen, style, children}) {
  const parent = useContext(SceneKey);
  return <SceneKey.Provider value={parent + '/' + screen}>
    <View style={style}>{children}</View>
  </SceneKey.Provider>;
}

export function Transition({screen, children, style, changesOnly = false, ...props}) {
  const reduced = useReducedMotion();
  const scene = useContext(SceneKey);
  const previous = useRef(screen);
  const [progress] = useState(() => new Animated.Value(reduced || changesOnly ? 1 : 0));
  const route = changesOnly ? null : scene;
  useLayoutEffect(() => {
    const changed = previous.current !== screen;
    previous.current = screen;
    if (reduced || (changesOnly && !changed)) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const enter = animate(progress, 1, 280);
    enter.start();
    return () => enter.stop();
  }, [route, screen, progress, reduced, changesOnly]);
  return <Animated.View {...props} style={[style, !reduced && {
    opacity:progress,
    transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[8,0]})}],
  }]}>{children}</Animated.View>;
}

export function usePressScale(pressed) {
  const reduced = useReducedMotion();
  const previous = useRef(false);
  const [scale] = useState(() => new Animated.Value(1));
  useLayoutEffect(() => {
    if (reduced) {previous.current = false; scale.setValue(1); return;}
    if (!pressed && !previous.current) return;
    previous.current = pressed;
    const motion = animate(scale, pressed ? 0.97 : 1, pressed ? 90 : 140);
    motion.start();
    return () => motion.stop();
  }, [scale,pressed,reduced]);
  return reduced ? null : {transform:[{scale}]};
}

// React Native's native color driver expects separate channels for Animated.timing.
function channels(hex) {
  if (hex === 'transparent') return {r:0,g:0,b:0,a:0};
  const rgb = parseInt(hex.slice(1),16);
  return {r:rgb >> 16,g:(rgb >> 8) & 255,b:rgb & 255,a:1};
}

export function useTint(color) {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Color(color));
  const last = useRef(color);
  useLayoutEffect(() => {
    if (reduced) value.setValue(color);
    else if (color !== last.current) {
      value.stopAnimation();
      animate(value, channels(color), 180).start();
    }
    last.current = color;
  }, [color,value,reduced]);
  return reduced ? color : value;
}

export function Sheet({close, children, style, locked=false}) {
  const reduced = useReducedMotion();
  const {height} = useWindowDimensions();
  const [travel,setTravel] = useState(height);
  const [position] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [shade] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const pending = useRef(null);
  function complete() {
    const action = pending.current;
    if (action) {
      pending.current = null;
      action();
    }
  }
  useLayoutEffect(() => {
    if (reduced) {
      position.setValue(1);
      shade.setValue(1);
      complete();
    } else {
      animate(position,1,280).start();
      animate(shade,1,200).start();
    }
    return () => {position.stopAnimation(); shade.stopAnimation();};
  }, [position,shade,reduced]);

  function dismiss(after = close) {
    if (locked || pending.current) return;
    pending.current = after;
    Keyboard.dismiss();
    if (reduced) return complete();
    animate(shade,0,200).start();
    animate(position,0,280).start(({finished}) => { if (finished) complete(); });
  }
  return <Modal visible transparent animationType="none" onRequestClose={() => dismiss()}
    supportedOrientations={['portrait','landscape']}>
    <KeyboardAvoidingView behavior="padding" style={{flex:1,justifyContent:'flex-end'}} accessibilityViewIsModal onAccessibilityEscape={() => dismiss()}>
      <Animated.View style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(11,18,32,0.60)',opacity:reduced ? 1 : shade}]}>
        <Pressable style={{flex:1}} accessible={false} onPress={() => dismiss()}/>
      </Animated.View>
      <Animated.View onLayout={e => setTravel(e.nativeEvent.layout.height)} style={[style,!reduced && {
        transform:[{translateY:position.interpolate({inputRange:[0,1], outputRange:[travel,0]})}],
      }]}>
        <View style={{width:40,height:4,borderRadius:2,backgroundColor:'#c8d3e8',alignSelf:'center',marginBottom:14}}/>
        <SafeAreaView edges={['bottom']} style={{flexShrink:1}}>{children(dismiss)}</SafeAreaView>
      </Animated.View>
    </KeyboardAvoidingView>
  </Modal>;
}
