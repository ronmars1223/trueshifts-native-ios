import {validDate,validTime,zones} from './staffRequests';

export const incidentKinds = {hazard:'Hazard','near-miss':'Near miss',fatigue:'Fatigue concern',
  injury:'Injury or illness',damage:'Property damage',other:'Other incident'};
export function attachment(files,base64) {
  const ext = base64.startsWith('/9j/') ? 'jpg' : base64.startsWith('iVBORw0KGgo') ? 'png' :
    base64.startsWith('JVBERi0') ? 'pdf' : '';
  const size = v => v.length*3/4 - (v.match(/=+$/)?.[0].length || 0);
  if (!ext || base64.length%4 || files.length>=3 ||
      files.reduce((total,f) => total+size(f.base64),size(base64)) > 5*1024*1024) throw Error('Invalid attachment');
  let index = 1;
  while (files.some(f => f.name === 'evidence-'+index+'.'+ext)) index++;
  return {name:'evidence-'+index+'.'+ext,base64};
}

export function incidentRequest(draft,data) {
  const {kind,date,time,timeZone,location,title,description,immediate,witnesses,urgent,
    submissionKey,files,shiftId,controls,impact} = draft;
  if (!submissionKey || !Object.hasOwn(incidentKinds,kind) || !validDate(date) || date>data.today ||
      !validTime(time) || !location.trim() || !title.trim() || !description.trim() ||
      !zones.includes(timeZone) || (shiftId && !data.shifts.some(s => s.id === shiftId &&
        s.workerId === data.workers[0].id && ['confirmed','completed'].includes(s.status)))) return null;
  try { files.forEach((f,i) => attachment(files.slice(0,i),f.base64)); } catch {return null;}
  return {path:'/api/safety',body:{kind,date,time,timeZone,location,title,description,immediate,
    witnesses,urgent,submissionKey,files,shiftId,controls,impact}};
}

// Save before the first attempt. A dropped response leaves the original key and files intact.
export async function deliverIncident(vault,draft,data,post) {
  const request = incidentRequest(draft,data);
  if (!request) throw Error('Incomplete incident');
  await vault.write('incident',{...draft,awaitingReceipt:true});
  const response = await post(request.path,request.body);
  if (response?.status !== 200 || response.workerId !== data.workers[0].id ||
      response.key !== draft.submissionKey || !response.id) throw Error('No receipt');
  await vault.write('incident',null);
  return response.id;
}

export function siteRequest(staff,action,value) {
  switch (action) {
    case 'document':
      return staff.read && !staff.ack && {path:'/api/documents/induction/assignments/notice1/acknowledge',
        body:{acknowledged:true,version:1,fileId:'guide1'}};
    case 'gear':
      return !staff.received && {path:'/api/gear/receive/vest1',body:{}};
    case 'replace':
      return staff.received && !staff.gearRequest && {path:'/api/gear/request',
        body:{itemId:'vest',reason:'worn',note:value,size:''}};
    default: return null;
  }
}
