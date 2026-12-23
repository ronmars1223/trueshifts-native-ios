import React, {useEffect, useRef, useState} from 'react';
import {
  AppState, Image, Keyboard, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import {Icon} from '../../components/Icon';
import {Sheet, Transition} from '../../components/Motion';
import {Button, useTheme} from '../../components/ui';

const help = {
  unavailable: {
    title: 'Mobile sign-in unavailable',
    body: 'Your details were not sent. Open the staff link in your agency’s email to sign in through your browser.',
  },
  password: {
    title: 'Reset your password',
    body: 'Open the staff link in your agency’s email. Select “Forgot password?” on the web sign-in page and use the email address that received your invitation.',
  },
  web: {
    title: 'Sign in on the web',
    body: 'Open your agency’s invitation email and follow the staff link in your browser. Use the email address that received the invitation.',
  },
};

function Field({label, icon, inputRef, children, error, ...props}) {
  const s = useTheme();
  const [focused, setFocused] = useState(false);
  const errorColor = s.inputError.color;
  const color = error ? errorColor : focused ? s.active.color : s.field.borderColor;
  return (
    <View style={styles.fieldGroup}>
      <Text style={[s.label, {color:s.body.color}]}>{label}</Text>
      <View style={[s.row, styles.field, {borderColor:color}]}>
        <Icon name={icon} color={focused ? s.active.color : s.note.color} size={20} />
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
          textContentType="none"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[s.body, styles.input]}
          placeholderTextColor={s.note.color}
          {...props}
        />
        {children}
      </View>
      {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
        style={[s.note, {color:errorColor}]}>{error}</Text>}
    </View>
  );
}

export function Login({dark}) {
  const s = useTheme();
  const passwordField = useRef(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(null);
  const [sheet, setSheet] = useState(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      setPassword('');
      setVisible(false);
      setEmail('');
      setError(null);
    });
    return () => subscription.remove();
  }, []);

  function showHelp(topic) {
    Keyboard.dismiss();
    setPassword('');
    setVisible(false);
    setError(null);
    setSheet(help[topic]);
  }

  function submit() {
    Keyboard.dismiss();
    setVisible(false);
    setPassword('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('email');
      return;
    }
    if (!password) {
      setError('password');
      return;
    }
    // Only the approved worker session exchange can unlock the staff routes.
    setEmail('');
    showHelp('unavailable');
  }

  return (
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        <Transition style={styles.panel}>
          <View style={styles.logo}>
            <Image source={dark ? require('./logo-dark.png') : require('./logo-light.png')}
              accessible accessibilityLabel="True Shifts" resizeMode="contain" style={styles.wordmark} />
          </View>
          <View style={[s.card, styles.card]}>
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={s.big}>Staff sign in</Text>
              <Text style={s.note}>Use the email address your agency invited.</Text>
            </View>
            <View style={[s.row, styles.notice, {backgroundColor:s.hero.backgroundColor}]}>
              <Icon name="Info" size={19} color={s.selectedLabel.color} />
              <Text style={[s.note, s.flex, s.selectedLabel]}>
                Mobile sign-in isn’t connected yet. Please don’t enter a real password.
              </Text>
            </View>
            <Field label="Email address" icon="Mail" value={email} keyboardType="email-address"
              onChangeText={value => { setEmail(value); setError(null); }}
              returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordField.current?.focus()}
              error={error === 'email' && 'Enter a valid email address.'} />
            <View>
              <Field label="Password" icon="Lock" inputRef={passwordField} value={password}
                onChangeText={value => { setPassword(value); setError(null); }}
                returnKeyType="done" onSubmitEditing={submit} secureTextEntry={!visible}
                error={error === 'password' && 'Enter a password.'}>
                <Button title={visible ? 'Hide password' : 'Show password'} onPress={() => setVisible(!visible)}>
                  <Icon name={visible ? 'EyeOff' : 'Eye'} size={21} color={s.note.color} />
                </Button>
              </Field>
              <Button title="Forgot password?" style={styles.forgot} onPress={() => showHelp('password')} />
            </View>
            <Button title="Sign in" type="primary" onPress={submit} />
          </View>
          <Button title="How to sign in on the web" onPress={() => showHelp('web')} />
        </Transition>
      </ScrollView>
      {sheet && <Sheet close={() => setSheet(null)} style={s.menu}>
        {dismiss => <ScrollView contentContainerStyle={styles.help}>
          <Text accessibilityRole="header" style={s.title}>{sheet.title}</Text>
          <Text style={s.body}>{sheet.body}</Text>
          <Text style={s.note}>If your invitation has expired or is missing, ask your agency for a new one.</Text>
          <Button title="Done" type="primary" onPress={() => dismiss()} />
        </ScrollView>}
      </Sheet>}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: {flexGrow:1, justifyContent:'center', paddingVertical:28, paddingHorizontal:18},
  panel: {width:'100%', maxWidth:456, alignSelf:'center', gap:16},
  logo: {width:'66%', maxWidth:232, aspectRatio:720 / 176, alignSelf:'center', marginBottom:12},
  wordmark: {width:'100%', height:'100%'},
  card: {gap:18, padding:22, borderRadius:24},
  heading: {gap:6},
  notice: {alignItems:'flex-start', padding:12, borderRadius:14, gap:10},
  fieldGroup: {gap:7},
  field: {borderWidth:1, borderRadius:14, paddingLeft:14, paddingRight:4, minHeight:52, gap:10},
  input: {flex:1, minHeight:50, fontSize:16, paddingHorizontal:0, paddingVertical:12},
  forgot: {alignSelf:'flex-end', marginBottom:-8},
  help: {gap:16, paddingBottom:10},
});
