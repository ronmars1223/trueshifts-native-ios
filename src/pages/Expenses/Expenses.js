import React from 'react';
import {Text} from 'react-native';
import {Button, useTheme} from '../../components/ui';
import {clientName} from '../Shifts/roster';
import {expenseTypes, newExpense, expenseCents} from './expenseClaim';
import {pending, date, replace} from '../../shared/review';
import {placements} from '../../shared/placements';
import {Panel, Field, Choices, Check, ReviewActions} from '../../components/ReviewControls';

export function Expenses({state,save,data}) {
  const s = useTheme();
  const {expense,claims} = state;
  const jobs = placements(data);
  const selected = jobs.find(job=>job.id===expense.job);
  const cents = expenseCents(expense.amount);
  const edit = patch=>save({expense:{...expense,...patch}});
  const label = job=>[date(job.date),clientName(data,job),job.role,job.jobNumber || job.id].join(' · ');
  const ready = selected && cents && expense.description.trim() && expense.receipt;
  function submit() {
    if (!ready) return;
    const claim = {...expense,id:claims.length+1,placement:label(selected),cents,status:pending};
    save({claims:[claim,...claims],expense:newExpense()});
  }
  return <>
    <Panel hero title="Placement expenses" subtitle={claims.filter(row=>row.status===pending).length+' awaiting review · NZD'}/>
    {claims.map(row=>{
      const decide = status=>save({claims:replace(claims,row,{status})});
      return <Panel key={row.id} title={row.type+' · $'+(row.cents/100).toFixed(2)} status={row.status} subtitle={row.placement}>
        <Text style={s.body}>{row.description}</Text>
        <Text style={s.dim}>Sample receipt.pdf · Claim #{row.id}</Text>
        {row.status===pending && <ReviewActions approve={()=>decide('Approved')} decline={()=>decide('Declined')}/>}
        {row.status==='Declined' && <Text style={s.note}>Agency decision · Outside the placement allowance.</Text>}
        {row.status==='Approved' && <Button title="Demo reimburse" type="soft" onPress={()=>decide('Reimbursed')}/>}
        {row.status==='Reimbursed' && <Text style={s.bold}>Paid in demo · REF-{row.id}</Text>}
      </Panel>;
    })}
    {!jobs.length?<Text style={s.note}>No eligible placements for this worker.</Text>:
      <Panel title="Claim an expense" subtitle="Select a confirmed or completed placement.">
        {jobs.map(job=><Check key={job.id} title={label(job)} checked={expense.job===job.id}
          onChange={checked=>edit({job:checked?job.id:''})}/>)}
        <Choices label="Category" items={expenseTypes} value={expense.type} onChange={type=>edit({type})}/>
        <Field label="Receipt total (NZD)" value={expense.amount} keyboardType="decimal-pad" maxLength={10} onChange={amount=>edit({amount})}/>
        {!!expense.amount && !cents && <Text style={s.note}>Enter $0.01 to $100,000 with up to two decimal places.</Text>}
        <Field label="What was the expense for?" value={expense.description} maxLength={400} onChange={description=>edit({description})}/>
        <Check title="Attach sample receipt.pdf" checked={expense.receipt} onChange={receipt=>edit({receipt})}/>
        <Button type="primary" title="Submit expense" disabled={!ready} onPress={submit}/>
      </Panel>}
  </>;
}
