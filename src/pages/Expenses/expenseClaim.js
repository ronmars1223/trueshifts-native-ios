export const expenseTypes = ['Travel','Equipment','Stay-away','Other expense'];

export function newExpense() {
  return {job:'',type:'Travel',amount:'',description:'',receipt:false};
}

export function expenseCents(value) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return null;
  const cents = Math.round(Number(value)*100);
  return cents>0 && cents<=10000000 ? cents : null;
}
