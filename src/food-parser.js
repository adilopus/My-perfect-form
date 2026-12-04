import { foods } from "./food-catalog.js";

const numberWords = {"один":1,"одна":1,"одно":1,"два":2,"две":2,"три":3,"четыре":4,"пять":5,"пол":0.5,"половина":0.5};
const toNumber = value => numberWords[value] ?? Number(String(value).replace(",", "."));
const normalize = value => value.toLowerCase().replace(/ё/g,"е").replace(/\\s+/g," ").trim();

function quantityFor(segment, food) {
  const text = normalize(segment);
  const aliases = food.aliases.map(normalize).sort((a,b)=>b.length-a.length);
  const alias = aliases.find(a=>text.includes(a));
  if (!alias) return {grams:food.defaultGrams,explicit:false,source:"порция по умолчанию"};
  const before = text.slice(0,text.indexOf(alias));
  const countMatch = before.match(/(\\d+(?:[.,]\\d+)?|один|одна|одно|два|две|три|четыре|пять)\\s*(?:шт\\.?|штук[аи]?|кусоч(?:ек|ка|ка)|круж(?:ка|ки|ек)|стакан(?:а|ов)?|чаш(?:ка|ки))?\\s*$/);
  const count = countMatch ? toNumber(countMatch[1]) : 1;
  const weightMatch = text.match(/(?:по\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(кг|килограмм(?:а|ов)?|грамм(?:а|ов)?|гр|г)\\b/);
  if (weightMatch) {
    const n=Number(weightMatch[1].replace(",","."))*(/кг|килограмм/.test(weightMatch[2])?1000:1);
    const grams=/по\\s*\\d/.test(weightMatch[0])?n*count:n;
    return {grams,explicit:true,source:"вес указан в записи"};
  }
  const spoonMatch=text.match(/(\\d+(?:[.,]\\d+)?|один|одна|одно|два|две|три|четыре|пять)\\s*(?:чайных?\\s*)?лож(?:ка|ки|ек)\\s*(?:сахар[ао]?|меда|мёда)?/);
  if(food.id==="sugar" && spoonMatch) return {grams:toNumber(spoonMatch[1])*4,explicit:true,source:"ложки сахара (принято 4 г на ложку)"};
  if(countMatch) return {grams:count*food.defaultGrams,explicit:true,source:"количество порций/штук"};
  return {grams:food.defaultGrams,explicit:false,source:"порция по умолчанию"};
}

function splitSegments(input) {
  return normalize(input).replace(/[.!?;]+/g,",").split(/,|\\s+и\\s+/).map(s=>s.trim()).filter(Boolean);
}
export function parseMeal(input) {
  const segments=splitSegments(input);
  const items=[];
  for(const segment of segments) {
    const candidates=foods.flatMap(food=>food.aliases.map(alias=>({food,alias:normalize(alias)})))
      .filter(x=>segment.includes(x.alias)).sort((a,b)=>b.alias.length-a.alias.length);
    const used=new Set();
    for(const candidate of candidates) {
      if(used.has(candidate.food.id)) continue;
      used.add(candidate.food.id);
      const q=quantityFor(segment,candidate.food);
      const grams=Math.max(0,q.grams), factor=grams/100, f=candidate.food;
      items.push({id:globalThis.crypto?.randomUUID?.()||String(Date.now()+items.length),foodId:f.id,name:f.name,grams,unit:f.unit,kcal:Math.round(f.kcal*factor),protein:round(f.p*factor),fat:round(f.f*factor),carbs:round(f.c*factor),matched:true,needsReview:f.needsReview||!q.explicit,quantitySource:q.source,original:segment});
    }
  }
  const covered=items.map(x=>x.original);
  const unmatched=segments.filter(s=>!covered.includes(s)).map(s=>({id:String(Date.now()+items.length),name:s,grams:0,kcal:0,protein:0,fat:0,carbs:0,matched:false,needsReview:true,quantitySource:"не удалось определить",original:s}));
  return {items:[...items,...unmatched],unmatchedCount:unmatched.length};
}
export function recalculateItem(item, grams) {
  const food=foods.find(f=>f.id===item.foodId);
  if(!food) return {...item,grams:Number(grams)||0};
  const factor=(Number(grams)||0)/100;
  return {...item,grams:Number(grams)||0,kcal:Math.round(food.kcal*factor),protein:round(food.p*factor),fat:round(food.f*factor),carbs:round(food.c*factor)};
}
function round(n){return Math.round(n*10)/10;}
