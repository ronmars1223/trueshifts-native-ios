import React from 'react';
import {Onboarding} from '../pages/Onboarding/Onboarding';
import {InternalHours} from '../pages/InternalHours/InternalHours';
import {Training} from '../pages/Training/Training';
import {Experience} from '../pages/Experience/Experience';
import {Expenses} from '../pages/Expenses/Expenses';

const pages = {Onboarding,'Internal hours':InternalHours,Training,Experience,Expenses};

export function ReviewTools({page,state,save,data}) {
  const Screen = pages[page];
  return <Screen state={state} save={save} data={data}/>;
}

export const reviewPages = Object.keys(pages);
