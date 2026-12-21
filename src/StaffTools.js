import React,{useEffect,useRef} from 'react';
import {BackHandler,ScrollView,Text,View} from 'react-native';
import {Header,useTheme} from './ui';
import {History,Pay,Periods} from './Requests';
import {Site,Incident} from './Site';
import {Earnings} from './Travel';
import {personalWeek} from './operations';

export function StaffTools({page,close,scope,data,staff,update,sheets,receive}) {
  const s = useTheme();
  const scroll = useRef(null);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress',() => {close();return true;});
    return () => sub.remove();
  },[close]);
  const rows = page === 'Weekly earnings' ? personalWeek(data) : [];
  const version = JSON.stringify(rows.map(({job:j}) => [j.id,j.workerId,j.clientId,j.revision,j.date,j.start,j.end,j.timeZone]));
  return <View style={s.flex}>
    <Header title={page} back={close}/>
    <ScrollView ref={scroll} contentContainerStyle={s.inset} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      {page === 'Weekly earnings' && <Earnings key={version} rows={rows} data={data}/>}
      {['Availability','Leave'].includes(page) && <Periods showHistory={() => scroll.current?.scrollTo({y:0,animated:false})} leave={page === 'Leave'} data={data} staff={staff} update={update}/>}
      {page === 'Hours history' && <History data={data} sheets={sheets}/>}
      {page === 'Pay' && staff.payHistory && <Pay staff={staff} update={update}/>}
      {page === 'Incident reports' && <Incident data={data} scope={scope}/>}
      {page === 'Site actions' && <Site staff={staff} update={update} receive={receive}/>}
      <Text style={s.dim}>Test Company · Fictional demo only</Text>
    </ScrollView>
  </View>;
}
