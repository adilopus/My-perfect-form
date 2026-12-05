import { foods } from "./food-catalog.js";
const words={"один":1,"одна":1,"одно":1,"два":2,"две":2,"три":3,"четыре":4,"пять":5,"двумя":2,"тремя":3,"четырьмя":4,"пятью":5,"пол":0.5,"половина":0.5};
const norm=s=>String(s).toLowerCase().replace(/ё/g,"е").replace(/\s+/g," ").trim();
const num=s=>words[s]??Number(String(s).replace(",","."));
function quantity(text,alias,food){
 const at=text.indexOf(alias), before=text.slice(0,at), after=text.slice(at+alias.length).replace(/^[\s—–:-]+/,"");
 const re=/(\d+(?:[.,]\d+)?|один|одна|одно|два|две|три|четыре|пять)\s*(?:шт\.?|штук[аи]?|кусоч(?:ек|ка)|круж(?:ка|ки|ек)|стакан(?:а|ов)?|чаш(?:ка|ки))?\s*$/;
 const rb=/^\s*(\d+(?:[.,]\d+)?|один|одна|одно|два|две|три|четыре|пять)\s*(?:шт\.?|штук[аи]?|кусоч(?:ек|ка)|круж(?:ка|ки|ек)|стакан(?:а|ов)?|чаш(?:ка|ки))?/;
 const m=before.match(re)||after.match(rb), count=m?num(m[1]):1;
 const w=text.match(/(?:по\s*)?(\d+(?:[.,]\d+)?)\s*(кг|килограмм(?:а|ов)?|грамм(?:а|ов)?|гр|г)(?=\s|$|[,;])/);
 if(w){const n=Number(w[1].replace(",","."))*(/кг|килограмм/.test(w[2])?1000:1);return {grams:/по\s*\d/.test(w[0])?n*count:n,explicit:true,source:"вес указан в записи"};}
 if(food.id==="sugar"){const s=text.match(/(\d+(?:[.,]\d+)?|один|одна|одно|два|две|три|четыре|пять|двумя|тремя|четырьмя|пятью)\s*(?:чайных?\s*)?лож(?:ка|ки|ек|ками)/);if(s)return {grams:num(s[1])*4,explicit:true,source:"ложки сахара (ориентир 4 г на ложку)"};}
 if(m)return {grams:count*food.defaultGrams,explicit:true,source:"количество порций/штук"};
 return {grams:food.defaultGrams,explicit:false,source:"порция по умолчанию"};
}
function matchesFor(text){
 const out=[];
 for(const food of foods){let best=null;for(const raw of food.aliases){const alias=norm(raw),index=text.indexOf(alias);const prefix=index>=0?text.slice(0,index).trimEnd():"";const excluded=index>=0&&prefix.lastIndexOf("без")>prefix.lastIndexOf(",");if(index>=0&&!excluded&&(!best||alias.length>best.alias.length))best={food,alias,index};}if(best)out.push(best);}
 return out.sort((a,b)=>a.index-b.index);
}
const fillerWords=new Set(["с","со","и","по","без","на","из","для","шт","штук","штуки","кусочек","кусочка","кусочков","кружка","кружки","кружек","стакан","стакана","стаканов","чашка","чашки","чашек","ложка","ложки","ложек","ложками","чайная","чайных","чайными","столовая","столовых","столовыми","грамм","грамма","граммов","гр","кг","килограмм","килограмма","килограммов","мл","литр","литра","литров","примерно","около","один","одна","одно","два","две","три","четыре","пять","двумя","тремя","четырьмя","пятью","пол","половина","порция","порции","порций","черный","чёрный","черного","чёрного","зеленый","зелёный","зеленого","зелёного","растворимый","растворимого","твердый","твёрдый","твердого","твёрдого","домашний","домашняя","домашнее","домашнего","вареный","варёный","готовый","готовая","готовое","готового"]);
function unknownRemainder(clause,matches){
 let rest=clause;
 for(const m of [...matches].sort((a,b)=>b.index-a.index))rest=rest.slice(0,m.index)+" "+rest.slice(m.index+m.alias.length);
 rest=rest.replace(/без(?:\s+[\p{L}]+)+(?:\s+и\s+[\p{L}]+)*/gu," ").replace(/\d+(?:[.,]\d+)?/g," ").replace(/[—–:()[\].]/g," ");
 const words=rest.match(/[\p{L}]+/gu)||[];
 return words.filter(word=>!fillerWords.has(word));
}
export function parseMeal(input){
 const text=norm(input);if(!text)return {items:[],unmatchedCount:0};
 const clauses=text.replace(/\s+и\s+(?=(?:\d|один\b|одна\b|одно\b|два\b|две\b|три\b|четыре\b|пять\b|борщ|хлеб|чай|кофе|курин|сыр|яблок|сырник|булоч|зефир|сметан|овсян|яйц|морс|пирож|стакан))/g,", ").split(/[,;.!?]+/).map(s=>s.trim()).filter(Boolean),items=[],unknown=[];
 for(const clause of clauses){const matches=matchesFor(clause);if(!matches.length){unknown.push(clause);items.push({id:String(Date.now()+items.length),name:clause,grams:0,kcal:0,protein:0,fat:0,carbs:0,matched:false,needsReview:true,quantitySource:"не удалось определить",original:clause});continue;}
  for(const m of matches){const q=quantity(clause,m.alias,m.food),g=Math.max(0,q.grams),k=g/100,f=m.food;
   items.push({id:globalThis.crypto?.randomUUID?.()||String(Date.now()+items.length),foodId:f.id,name:f.name,grams:g,unit:f.unit,kcal:Math.round(f.kcal*k),protein:round(f.p*k),fat:round(f.f*k),carbs:round(f.c*k),matched:true,needsReview:f.needsReview||!q.explicit,quantitySource:q.source,original:clause});
  }
  const remainder=unknownRemainder(clause,matches);
  if(remainder.length){const phrase=remainder.join(" ");unknown.push(phrase);items.push({id:String(Date.now()+items.length),name:phrase,grams:0,kcal:0,protein:0,fat:0,carbs:0,matched:false,needsReview:true,quantitySource:"не удалось определить",original:phrase});}
 }
 return {items,unmatchedCount:unknown.length};
}
export function recalculateItem(item,grams){const f=foods.find(x=>x.id===item.foodId);const n=f?{kcal:f.kcal,p:f.p,f:f.f,c:f.c}:item.nutritionPer100;if(!n)return {...item,grams:Number(grams)||0};const g=Number(grams)||0,k=g/100;return {...item,grams:g,kcal:Math.round(n.kcal*k),protein:round(n.p*k),fat:round(n.f*k),carbs:round(n.c*k)};}
function round(n){return Math.round(n*10)/10;}
