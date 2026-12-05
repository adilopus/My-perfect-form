import test from "node:test";
import assert from "node:assert/strict";
import { parseMeal } from "../src/food-parser.js";

test("does not drop common breakfast foods",()=>{
  const r=parseMeal("Сырник — 1 шт., булочка с маком — 1 шт., чай с сахаром, зефир — 3 шт.");
  assert.equal(r.items.length,5);
  assert.deepEqual(r.items.map(x=>x.name),["Сырник","Булочка с маком","Чай чёрный","Сахар","Зефир"]);
  assert.equal(r.unmatchedCount,0);
});

test("parses quantities and compound meal",()=>{
  const r=parseMeal("2 куриные грудки по 200 грамм, 2 кружки кофе растворимого с сахаром, сыр гойя твердый — 100 грамм и яблоко 1 шт.");
  assert.ok(r.items.some(x=>x.foodId==="chicken"&&x.grams===400));
  assert.ok(r.items.some(x=>x.foodId==="gouda"&&x.grams===100));
  assert.ok(r.items.some(x=>x.foodId==="apple"));
});

test("keeps unknown phrases instead of silently omitting them",()=>{
  const r=parseMeal("пирожок с капустой и стакан морса");
  assert.equal(r.items.length,2);
  assert.equal(r.unmatchedCount,2);
});

test("recognizes spoken sugar quantity and conjunction-separated unknown items",()=>{
  const tea=parseMeal("чай с двумя ложками сахара");
  const sugar=tea.items.find(x=>x.foodId==="sugar");
  assert.equal(sugar.grams,8);
  const unknown=parseMeal("пирожок с капустой и стакан морса");
  assert.equal(unknown.items.length,2);
  assert.equal(unknown.unmatchedCount,2);
});

test("does not lose an unknown clause after a known food",()=>{
  const r=parseMeal("яблоко 1 шт., домашняя запеканка");
  assert.equal(r.items.length,2);
  assert.equal(r.unmatchedCount,1);
});

test("does not hide an unknown ingredient mixed with recognized foods",()=>{
  const r=parseMeal("чай с сахаром и мёдом");
  assert.ok(r.items.some(x=>x.foodId==="tea"));
  assert.ok(r.items.some(x=>x.foodId==="sugar"));
  assert.ok(r.items.some(x=>!x.matched&&x.original==="медом"));
  assert.equal(r.unmatchedCount,1);
});

test("does not add ingredients explicitly excluded by the user",()=>{
  const r=parseMeal("кофе без сахара");
  assert.ok(r.items.some(x=>x.foodId==="instant-coffee"));
  assert.ok(!r.items.some(x=>x.foodId==="sugar"));
  assert.equal(r.unmatchedCount,0);
});

test("recognizes plural mandarin quantity without online lookup",()=>{
  const r=parseMeal("3 мандаринки");
  assert.equal(r.unmatchedCount,0);
  assert.equal(r.items.length,1);
  assert.equal(r.items[0].foodId,"mandarin");
  assert.equal(r.items[0].grams,240);
  assert.equal(r.items[0].kcal,127);
});
