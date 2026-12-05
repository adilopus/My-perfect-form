function median(values) {
  const sorted=[...values].sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
}
const dayKey=value=>{const d=new Date(value);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
export function buildWeeklyInsights(checkins, meals, now=new Date()) {
  const start=new Date(now);start.setHours(0,0,0,0);start.setDate(start.getDate()-6);
  const recentMeals=meals.filter(m=>new Date(m.date)>=start&&new Date(m.date)<=now);
  const loggedDays=new Set(recentMeals.map(m=>dayKey(m.date)));
  const byDay=new Map();
  for(const meal of recentMeals){const key=dayKey(meal.date);byDay.set(key,(byDay.get(key)||0)+(Number(meal.kcal)||0));}
  const calorieDays=[...byDay.values()];
  const averageCalories=calorieDays.length?Math.round(calorieDays.reduce((a,b)=>a+b,0)/calorieDays.length):null;

  const start14=new Date(now);start14.setHours(0,0,0,0);start14.setDate(start14.getDate()-13);
  const weights=checkins.filter(x=>x.weight&&new Date(x.date)>=start14&&new Date(x.date)<=now)
    .map(x=>({date:new Date(x.date),weight:Number(x.weight)})).sort((a,b)=>a.date-b.date);
  const midpoint=new Date(now);midpoint.setHours(0,0,0,0);midpoint.setDate(midpoint.getDate()-6);
  const previous=weights.filter(x=>x.date<midpoint).map(x=>x.weight);
  const current=weights.filter(x=>x.date>=midpoint).map(x=>x.weight);
  const weightChange=previous.length>=2&&current.length>=2?Math.round((median(current)-median(previous))*100)/100:null;
  let message;
  if(loggedDays.size===0)message="Начни с одной честной записи о питании. Не нужно менять всё сразу.";
  else if(loggedDays.size<4)message="Хорошее начало. Добавь ещё несколько обычных дней — появится более полезная картина.";
  else message="Ты собираешь данные регулярно. Смотри на привычки и средние значения, а не на один отдельный день.";
  if(weightChange!==null)message+=weightChange<0?" По средним взвешиваниям есть снижение.":weightChange>0?" Вес немного вырос — это не приговор: вода и соль могут менять цифры.":" Средний вес пока стабилен.";
  return {trackedDays:loggedDays.size,averageCalories,weightChange,weightSamples:weights.length,message};
}
