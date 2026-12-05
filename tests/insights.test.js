import test from "node:test";
import assert from "node:assert/strict";
import { buildWeeklyInsights } from "../src/insights.js";

const day=(offset,hour=12)=>{const d=new Date("2026-12-05T12:00:00");d.setDate(d.getDate()+offset);d.setHours(hour);return d.toISOString();};

test("summarizes logged days and average intake without inventing missing days",()=>{
 const meals=[{date:day(-1),kcal:1800},{date:day(-1,18),kcal:500},{date:day(-3),kcal:2100}];
 const result=buildWeeklyInsights([],meals,new Date("2026-12-05T12:00:00"));
 assert.equal(result.trackedDays,2);
 assert.equal(result.averageCalories,2200);
 assert.equal(result.weightChange,null);
});

test("compares medians of two weeks only when both have enough weigh-ins",()=>{
 const checkins=[{date:day(-12),weight:100},{date:day(-9),weight:99.8},{date:day(-5),weight:99.5},{date:day(-2),weight:99.2}];
 const result=buildWeeklyInsights(checkins,[],new Date("2026-12-05T12:00:00"));
 assert.equal(result.weightChange,-0.55);
});

test("returns a supportive next step when there is no data",()=>{
 const result=buildWeeklyInsights([],[],new Date("2026-12-05T12:00:00"));
 assert.equal(result.trackedDays,0);
 assert.match(result.message,/одной честной записи/);
});
