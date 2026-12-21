import {validDate,validTime} from '../../shared/staffRequests';

export const inspection = {id:'inspection',revision:0,status:'assigned',schema:{title:'Pre-start form',
  fields:[{id:'safe',type:'yesno',label:'Is your PPE in good condition?',required:true},
    {id:'details',type:'textarea',label:'What needs attention?',required:true,condition:{fieldId:'safe',value:'No'}}]}};
export const optionsFor = field => field.type === 'yesno' ? ['Yes','No','N/A'] : field.options;

export function prepareForm(record,raw,operation) {
  const answers = {}, files = {}, visible = [], incomplete = [];
  let bytes = 0;
  for (const field of record.schema.fields) {
    const {id,type,condition,required} = field;
    if (condition && (answers[condition.fieldId] == null || String(answers[condition.fieldId]) !== condition.value)) continue;
    visible.push(field);
    if (['info','heading'].includes(type)) continue;
    const value = raw[id];
    if (type === 'checkbox') {
      answers[id] = value === true;
      if (required && !answers[id]) incomplete.push(id);
      continue;
    }
    if (value == null || typeof value === 'string' && !value.trim() || Array.isArray(value) && !value.length) {
      if (required) incomplete.push(id);
      continue;
    }
    if (type === 'file' || type === 'photo') {
      if (!value.base64 || (type === 'photo' && !/\.(jpg|png)$/i.test(value.name))) incomplete.push(id);
      else {files[id]=value; bytes+=value.base64.length*3/4;}
    } else if (type === 'multi') {
      if (!Array.isArray(value) || value.some(v => !field.options.includes(v))) incomplete.push(id);
      else answers[id] = [...new Set(value)];
    } else if (type === 'signature') {
      if (!value.name?.trim() || !value.accepted) incomplete.push(id);
      else answers[id] = {name:value.name.trim(),accepted:true};
    } else {
      const text = String(value).trim();
      if ((type === 'number' && !Number.isFinite(Number(text))) || (type === 'date' && !validDate(text)) ||
          (type === 'time' && !validTime(text)) || (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) ||
          (optionsFor(field) && !optionsFor(field).includes(text)) || text.length > (type === 'textarea' ? 2400 : 300))
        incomplete.push(id);
      else answers[id] = type === 'number' ? Number(text) : text;
    }
  }
  const tooLarge = Object.keys(files).length > 5 || bytes > 12000000;
  const valid = ['assigned','returned','draft'].includes(record.status) && !incomplete.length && !tooLarge;
  const request = valid && operation ? {path:'/api/forms/records/'+encodeURIComponent(record.id)+'/submit',
    body:{revision:record.revision,answers,files,operation}} : null;
  return {visible,incomplete,tooLarge,valid,request};
}
