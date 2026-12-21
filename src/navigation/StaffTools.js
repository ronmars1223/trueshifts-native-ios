import React,{useEffect,useRef} from 'react';
import {BackHandler,Keyboard,ScrollView,Text,View} from 'react-native';
import {Header,useTheme} from '../components/ui';
import {History} from '../pages/Hours/HoursHistory';
import {Pay} from '../pages/Pay/Pay';
import {Periods} from '../pages/AvailabilityLeave/Periods';
import {Site} from '../pages/SiteActions/Site';
import {Incident} from '../pages/IncidentReports/Incident';
import {Earnings} from '../pages/WeeklyEarnings/Earnings';
import {ReviewTools, reviewPages} from './ReviewPages';
import {personalWeek} from '../shared/operations';

export function StaffTools({review,saveReview,page,close,scope,data,staff,update,sheets,receive}) {
  const s = useTheme();
  const scroll = useRef(null);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress',() => {close();return true;});
    return () => sub.remove();
  },[close]);
  function saveChanges(changes) {
    saveReview(changes);
    if (changes.entry?.id && !review.entry.id) {
      Keyboard.dismiss();
      scroll.current?.scrollToEnd({animated:false});
    }
    if (changes.entries || changes.shares || changes.claims) {
      Keyboard.dismiss();
      scroll.current?.scrollTo({y:0,animated:false});
    }
  }
  const rows = page === 'Weekly earnings' ? personalWeek(data) : [];
  const version = JSON.stringify(rows.map(({job:j}) => [j.id,j.workerId,j.clientId,j.revision,j.date,j.start,j.end,j.timeZone]));
  return <View style={s.flex}>
    <Header title={page} back={close}/>
    <ScrollView ref={scroll} contentContainerStyle={s.inset} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      {reviewPages.includes(page) && <ReviewTools page={page} state={review} save={saveChanges} data={data}/>}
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
