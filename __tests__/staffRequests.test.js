import {inspection,prepareForm} from '../src/pages/SiteActions/requiredForms';
import {roster} from '../src/pages/Shifts/roster';
import {windows,periodRequest,withdrawal,demoStaff,payRequest} from '../src/shared/staffRequests';
import {siteRequest,incidentRequest,deliverIncident,attachment} from '../src/shared/siteActions';
const p = {leave:false,from:roster.today,to:roster.today,zone:'Pacific/Auckland',kind:'unavailable',
  note:'Test',partial:true,start:'13:00',end:'14:00'};
test('site clock, local conflict, overnight spill and invalid DST times',() => {
  expect(periodRequest(p,roster,[],'a').conflicts.map(j => j.id)).toEqual(['s1']);
  expect(periodRequest({...p,zone:'Australia/Sydney'},roster,[],'a').conflicts).toEqual([]);
  const overnight = {...p,from:'2026-12-21',to:'2026-12-21',start:'01:00',end:'04:00'};
  expect(periodRequest(overnight,roster,[],'a').conflicts[0].id).toBe('s3');
  for (const d of ['2026-09-27','2026-04-05','2026-12-32']) {
    expect(windows({...p,from:d,to:d,start:'02:30'})).toEqual([]);
  }
});
test('leave and availability have separate fields, overlapping pending leave and stale withdrawal blocked',() => {
  const record = {...p,kind:'annual',leave:true,id:'leave',revision:4,status:'pending'};
  expect(periodRequest(record,roster,[],'abc').body).toMatchObject({partial:'yes',submission:'abc',requestNote:'Test'});
  expect(periodRequest(record,roster,[record],'def').error).toBeTruthy();
  expect(periodRequest(p,roster,[],'abc').body).toMatchObject({partial:true,receiptId:'abc',note:'Test'});
  expect(withdrawal(record,roster.today).body).toEqual({revision:4});
  expect(withdrawal({...record,status:'approved'},roster.today)).toBeNull();
});
test('pay gate, current line only and follow-up after agency answer',() => {
  const {payHistory:pay}=demoStaff({id:'w1'});
  const line=pay.runs[0].items[0].lines[0];
  expect(payRequest(demoStaff({id:'w2'}).payHistory,line,'x')).toBeNull();
  expect(payRequest(pay,{...line},'x')).toBeNull();
  expect(payRequest(pay,line,'x').body).toEqual({line:0,batchId:'run1',sheetId:'prev',note:'x'});
  const q={id:'q',state:'pending',revision:2,messages:[]};
  pay.queries.push(q);
  expect(payRequest(pay,q,'x')).toBeNull();
  q.state='answered';
  expect(payRequest(pay,q,'x').body).toEqual({revision:2,note:'x'});
});
test('document access and required conditional field precede submission',() => {
  const staff=demoStaff({id:'w1'});
  expect(siteRequest(staff,'document')).toBeFalsy();
  expect(siteRequest({...staff,read:true},'document').body).toEqual({acknowledged:true,version:1,fileId:'guide1'});
  expect(prepareForm(inspection,{safe:'No',details:''},'key').request).toBeFalsy();
  expect(prepareForm(inspection,{safe:'Yes',details:'hidden'},'key').request.body.answers).toEqual({safe:'Yes'});
});
const pdf = Buffer.from('%PDF-1.4 fictional').toString('base64');
const draft={kind:'hazard',location:'Sample site',title:'Spill',description:'Floor is wet',
  date:roster.today,time:'05:00',timeZone:p.zone,submissionKey:'same-key',files:[attachment([],pdf)]};
test('attachments enforce format, count, size and shift scope',() => {
  expect(() => attachment([], 'garbage')).toThrow();
  expect(() => attachment(Array(3).fill(draft.files[0]),pdf)).toThrow();
  expect(() => attachment([],pdf+'A'.repeat(7*1024*1024))).toThrow();
  expect(incidentRequest({...draft,shiftId:'s4'},roster)).toBeNull();
});
test('lost reply and wrong worker keep the protected incident until receipt',async () => {
  let stored;
  const vault={write:async (_,v) => {stored=JSON.parse(JSON.stringify(v));}};
  const post=jest.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce({status:200,id:'1',key:'same-key',workerId:'other'})
    .mockResolvedValueOnce({status:200,id:'1',key:'same-key',workerId:'w1'});
  await expect(deliverIncident(vault,draft,roster,post)).rejects.toThrow();
  expect(stored).toEqual({...draft,awaitingReceipt:true});
  await expect(deliverIncident(vault,stored,roster,post)).rejects.toThrow();
  expect(stored.files).toEqual(draft.files);
  expect(await deliverIncident(vault,stored,roster,post)).toBe('1');
  expect(stored).toBeNull();
  expect(post.mock.calls[0]).toEqual(post.mock.calls[2]);
});
