import { foods } from "./food-catalog.js";

const numberWords = {"один":1,"одна":1,"одно":1,"два":2,"две":2,"три":3,"четыре":4,"пять":5,"пол":0.5,"половина":0.5};
const unitGrams = {"г":1,"гр":1,"грамм":1,"грамма":1,"граммов":1,"кг":1000,"килограмм":1000,"мл":1,"л":1000};
const escapeRegExp = s => s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");

function quantityFor(text, food){
  const alias = [...food.aliases].sort((a,b)=>b.length-a.length).find(a=>text.includes(a));
  if(!alias) return {grams:food.defaultGrams,explicit:false,source:"порция по умолчанию"};
  const before = text.slice(0,text.indexOf(alias)).trim();
  const after = text.slice(text.indexOf(alias)+alias.length).trim();
  const numberPattern = "(\\d+(?:[.,]\\d+)?|один|одна|одно|два|две|три|четыре|пять|пол|половина)";
  const beforeMatch = before.match(new RegExp(numberPattern+"\\s*(кг|грамм(?:а|ов)?|гр|г|мл|л)?\\s*$","i"));
  const afterMatch = after.match(new RegExp("^\\s*(?:[-—:]\\s*)?"+numberPattern+"\\s*(кг|грамм(?:а|ов)?|гр|г|мл|л)?","i"));
  const match=beforeMatch||afterMatch;
  if(match){
    let n=numberWords[match[1]]??Number(String(match[1]).replace(",","."));
    const unit=(match[2]||"").toLowerCase();
    if(unit && unitGrams[unit]) return {grams:n*unitGrams[unit],explicit:true,source:"указано в записи"};
    if(/круж|стакан|чашк/.test(before+" "+after)) return {grams:n*food.defaultGrams,explicit:true,source:"количество порций"};
    return {grams:n*food.defaultGrams,explicit:true,source:"количество порций"};
  }
  const wordCount = after.match(/^\\s*(один|одна|одно|два|две|три|четыре|пять)\\b/i);
  if(wordCount) return {grams:(numberWords[wordCount[1]]||1)*food.defaultGrams,explicit:true,source:"количество штук"};
  return {grams:food.defaultGrams,explicit:false,source:"порция по умолчанию"};
}

function splitSegments(input){
  return input.toLowerCase().replace(/[.!?;]+/g,",").split(/,|\\s+и\\s+/).map(s=>s.trim()).filter(Boolean);
}
export function parseMeal(input){
  const segments=splitSegments(input);
  const items=[];
  for(const segment of segments){
    const normalized=segment.replace(/ё/g,"е");
    const candidates=foods.flatMap(food=>food.aliases.map(alias=>({food,alias:alias.replace(/ё/g,"е")})))
      .filter(x=>normalized.includes(x.alias))
      .sort((a,b)=>b.alias.length-a.alias.length);
    const used=new Set();
    for(const candidate of candidates){
      if(used.has(candidate.food.id)) continue;
      used.add(candidate.food.id);
      const q=quantityFor(segment,candidate.food);
      const grams=Math.max(0,q.grams);
      const factor=grams/100;
      items.push({id:crypto.randomUUID?.()||String(Date.now()+items.length),foodId:candidate.food.id,name:candidate.food.name,grams,unit:candidate.food.unit,kcal:Math.round(candidate.food.kcal*factor),protein:round(candidate.food.p*factor),fat:round(candidate.food.f*factor),carbs:round(candidate.food.c*factor),matched:true,needsReview:candidate.food.needsReview||!q.explicit,quantitySource:q.source,original:segment});
    }
  }
  const covered=items.map(x=>x.original);
  const unmatched=segments.filter(s=>!covered.includes(s)).map(s=>({id:crypto.randomUUID?.()||String(Date.now()+items.length),name:s,grams:0,kcal:0,protein:0,fat:0,carbs:0,matched:false,needsReview:true,quantitySource:"не удалось определить",original:s}));
  return {items:[...items,...unmatched],unmatchedCount:unmatched.length};
}
export function recalculateItem(item, grams){
  const food=foods.find(f=>f.id===item.foodId);
  if(!food) return {...item,grams:Number(grams)||0};
  const factor=(Number(grams)||0)/100;
  return {...item,grams:Number(grams)||0,kcal:Math.round(food.kcal*factor),protein:round(food.p*factor),fat:round(food.f*factor),carbs:round(food.c*factor)};
}
function round(n){return Math.round(n*10)/10;}
