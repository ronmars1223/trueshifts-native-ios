import {dateText} from '../pages/Shifts/roster';

export const toggle = (list,item)=>list.includes(item)?list.filter(v=>v!==item):[...list,item];

export const date = day=>dateText(day,'history');

export const replace = (list,item,patch)=>list.map(row=>row===item?{...row,...patch}:row);

export const pending = 'Awaiting review';

export const returned = 'Changes requested';
