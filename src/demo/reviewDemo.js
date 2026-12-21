import {DateTime} from 'luxon';
import {addDays} from '../pages/Shifts/roster';
import {newEntry} from '../pages/InternalHours/internalTime';
import {newExpense} from '../pages/Expenses/expenseClaim';

// Only the current fictional account owns this in-memory state. No file paths or real share URLs.
export function reviewDemo(worker, today) {
  const first = worker.id === 'w1';
  const week = DateTime.fromISO(today,{zone:'utc'}).startOf('week').toISODate();
  return {
    details:{name:worker.name,city:first?'Auckland':'Hamilton',phone:first?'020 000 0101':'020 000 0102',saved:false},
    tasks:[
      {title:'Safety briefing',kind:'read',text:'Report hazards to the supervisor before starting work. Use the marked assembly point during an evacuation.'},
      {title:'Identity check',kind:'proof',text:'Review both sides of the sample ID before submitting.'},
      {title:'Preferred work area',kind:'response',text:'Which suburbs can you travel to?'},
      {title:'Renew first aid certificate',kind:'renewal',text:'Renewal due on 28 December 2026.'},
    ].map(task=>({...task,status:'To do',note:'',files:[],checked:false})),
    week,entry:newEntry(week),entries:[],
    sessions:first ? [
      {title:'Loading bay induction',date:addDays(today,3),start:'12:00',end:'13:00',site:'Harbour training room',note:''},
      {title:'Forklift refresher',date:addDays(today,4),start:'09:00',end:'11:00',site:'Depot 2',note:''},
    ] : [{title:'Site orientation',date:addDays(today,2),start:'10:00',end:'11:00',site:'Hamilton depot',note:''}],
    skills:first?['Manual handling','Forklift operations','Site induction']:['Site induction'],
    share:{label:'',days:7,records:[],consent:false},shares:[],
    expense:newExpense(),claims:[],
  };
}
