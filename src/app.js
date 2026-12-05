import { parseMeal, recalculateItem } from "./food-parser.js";
import { foods } from "./food-catalog.js";
import { weekMenu } from "./menu.js";
import { calculateTargets } from "./targets.js";
import { buildWeeklyInsights } from "./insights.js";
import { initSmartDiary } from "./smart-diary.js";
import { parseWorkoutEntry } from "./activity.js";
const $=id=>document.getElementById(id);
let draft=[];
let history=[];
try { history=JSON.parse(localStorage.getItem("mpf-meals")||"[]"); if(!Array.isArray(history)) history=[]; } catch { history=[]; }
const recognitionAvailable=("SpeechRecognition" in window)||("webkitSpeechRecognition" in window);
function bindVoiceInput(buttonId,inputId,statusId){
 const button=$(buttonId),input=$(inputId),status=$(statusId);
 if(!button||!input||!status)return;
 let recognition=null,baseText="",hadError=false;
 const iconMic='<svg class="voice-button-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/></svg>';
 const iconStop='<svg class="voice-button-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
 function setState(listening){
  button.classList.toggle("is-listening",listening);
  button.setAttribute("aria-pressed",String(listening));
  button.innerHTML=(listening?iconStop:iconMic)+'<span>'+(listening?"Остановить":"Надиктовать")+'</span>';
 }
 function stop(){if(recognition){try{recognition.stop();}catch{} }}
 button.addEventListener("click",()=>{
  if(recognition){status.textContent="Завершаю запись…";stop();return;}
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech){
   status.textContent="Голосовой ввод в этом браузере недоступен. Нажми на поле текста, затем на микрофон клавиатуры Android. Удерживать кнопку не нужно.";
   input.focus();return;
  }
  try{
   recognition=new Speech();hadError=false;baseText=input.value.trim();
   recognition.lang="ru-RU";recognition.interimResults=true;recognition.continuous=true;
   setState(true);status.textContent="Подключаю микрофон… Нажми «Остановить», когда закончишь говорить.";
   recognition.onstart=()=>{status.textContent="🔴 Идёт запись. Говори — текст будет появляться здесь. Нажми «Остановить», когда закончишь.";};
   recognition.onaudiostart=()=>{status.textContent="🔴 Микрофон включён. Слушаю…";};
   recognition.onspeechstart=()=>{status.textContent="🔴 Слышу речь — распознаю текст…";};
   recognition.onresult=e=>{
    let finalText="",interimText="";
    for(let i=0;i<e.results.length;i++){
     const part=e.results[i][0]?.transcript||"";
     if(e.results[i].isFinal)finalText+=part+" ";else interimText+=part+" ";
    }
    const spoken=(finalText+interimText).trim();
    input.value=[baseText,spoken].filter(Boolean).join(baseText&&spoken?" ":"");
    if(spoken)status.textContent="🔴 Распознано: "+spoken+(interimText?"…":"");
   };
   recognition.onnomatch=()=>{status.textContent="Не разобрал речь. Попробуй сказать чуть медленнее или используй микрофон клавиатуры.";};
   recognition.onerror=e=>{
    hadError=true;
    const messages={"not-allowed":"Нет доступа к микрофону. Разреши его для сайта в настройках браузера.","service-not-allowed":"Браузер запретил голосовой сервис. Используй микрофон клавиатуры.","no-speech":"Не услышал речь. Нажми «Надиктовать» и попробуй ещё раз.","audio-capture":"Не удалось подключить микрофон. Проверь разрешение и подключение устройства.","network":"Сервис распознавания речи недоступен. Проверь сеть или используй микрофон клавиатуры.","aborted":"Запись остановлена."};
    status.textContent=messages[e.error]||("Ошибка голосового ввода: "+e.error+". Можно использовать микрофон клавиатуры.");
   };
   recognition.onend=()=>{
    recognition=null;setState(false);
    if(!hadError){
     const added=input.value.trim().length>baseText.length;
     status.textContent=added?"Запись завершена. Проверь текст и нажми «Разобрать запись» или «Сохранить активность».":"Запись завершена, но текст не распознан. Попробуй ещё раз или используй микрофон клавиатуры.";
    }
   };
   recognition.start();
  }catch(err){
   recognition=null;setState(false);
   status.textContent="Не удалось запустить микрофон. Разреши доступ к нему в браузере и попробуй снова.";
  }
 });
}
bindVoiceInput("voice-button","meal-input","voice-status");
bindVoiceInput("workout-voice","workout-description","workout-status");

function totals(items){return items.reduce((a,x)=>({kcal:a.kcal+(x.kcal||0),p:a.p+(x.protein||0),f:a.f+(x.fat||0),c:a.c+(x.carbs||0)}),{kcal:0,p:0,f:0,c:0});}
function renderDraft(){
  $("results-section").hidden=!draft.length;
  $("item-count").textContent=draft.length+" позиций";
  $("food-items").innerHTML=draft.map((x,i)=>`<article class="food-item">
    <div><div class="food-name">${escapeHtml(x.name)}</div><div class="food-meta">${x.matched?escapeHtml(x.quantitySource):"Не распознано: "+escapeHtml(x.original)}</div></div>
    ${x.matched?'<label><span class="sr-only">Вес в граммах</span><input data-grams="'+i+'" type="number" min="0" step="1" value="'+(x.grams||"")+'" placeholder="г"></label>':'<label><span class="sr-only">Выбрать продукт</span><select data-food="'+i+'"><option value="">Выбрать продукт…</option>'+foods.map(f=>'<option value="'+f.id+'">'+escapeHtml(f.name)+'</option>').join("")+'</select></label>'}
    <div class="food-kcal">${x.matched?x.kcal+" ккал":"—"}</div>
    ${x.matched?'<div class="status '+(x.needsReview?"":"ok")+'">'+(x.needsReview?"Проверь порцию":"Распознано")+'</div>':'<label><span class="sr-only">Вес продукта в граммах</span><input data-unknown-grams="'+i+'" type="number" min="1" step="1" placeholder="г"></label><button class="btn btn-ghost online-search-btn" data-online-search="'+i+'" type="button">Найти онлайн</button><div class="online-results" data-online-results="'+i+'"></div>'}
  </article>`).join("");
  const t=totals(draft);$("draft-kcal").textContent=Math.round(t.kcal)+" ккал";$("draft-macros").textContent=[t.p,t.f,t.c].map(v=>Math.round(v)).join(" / ")+" г";
  document.querySelectorAll("[data-grams]").forEach(input=>input.addEventListener("change",e=>{const i=Number(e.target.dataset.grams);draft[i]=recalculateItem(draft[i],e.target.value);renderDraft();}));

  document.querySelectorAll("[data-online-search]").forEach(button=>button.addEventListener("click",async e=>{
    const i=Number(e.currentTarget.dataset.onlineSearch), phrase=draft[i]?.original||draft[i]?.name;
    const target=document.querySelector('[data-online-results="'+i+'"]');
    target.textContent="Ищу в Open Food Facts…";
    try{
      const url="https://world.openfoodfacts.org/cgi/search.pl?search_terms="+encodeURIComponent(phrase)+"&search_simple=1&action=process&json=1&page_size=8&fields=product_name,brands,nutriments,code";
      const response=await fetch(url,{headers:{Accept:"application/json"}});
      if(!response.ok)throw new Error("Сервис вернул ошибку "+response.status);
      const data=await response.json();
      const results=(data.products||[]).map(p=>{
        const n=p.nutriments||{},kcal=Number(n["energy-kcal_100g"]??(Number(n["energy-kj_100g"])/4.184));
        return {name:p.product_name||"Без названия",brand:p.brands||"",code:p.code||"",nutrition:{kcal,p:Number(n.proteins_100g)||0,f:Number(n.fat_100g)||0,c:Number(n.carbohydrates_100g)||0}};
      }).filter(p=>p.name!=="Без названия"&&Number.isFinite(p.nutrition.kcal)&&p.nutrition.kcal>0);
      if(!results.length){target.textContent="Подходящих записей не найдено. Попробуй другое название или выбери продукт вручную.";return;}
      target.innerHTML='<select data-online-choice="'+i+'"><option value="">Выбери найденный продукт…</option>'+results.map((p,j)=>'<option value="'+j+'">'+escapeHtml(p.name+(p.brand?" — "+p.brand:""))+' · '+Math.round(p.nutrition.kcal)+' ккал/100 г</option>').join("")+'</select>';
      target.querySelector("select").addEventListener("change",ev=>{
        const product=results[Number(ev.target.value)];if(!product)return;
        const grams=Number(document.querySelector('[data-unknown-grams="'+i+'"]')?.value)||100;
        draft[i]={id:String(Date.now()+i),foodId:null,name:product.name+(product.brand?" ("+product.brand+")":""),grams,unit:"г",nutritionPer100:product.nutrition,source:"Open Food Facts",matched:true,needsReview:true,quantitySource:"внешняя база · проверь этикетку",original:phrase};
        draft[i]=recalculateItem(draft[i],grams);renderDraft();
      });
    }catch(err){const message=String(err.message||err);target.textContent=message.includes("503")?"Внешняя база продуктов временно недоступна (503). Это не ошибка твоего интернета — попробуй позже или выбери продукт из каталога вручную.":message.includes("Failed to fetch")||message.includes("NetworkError")?"Нет соединения с внешней базой. Проверь интернет или выбери продукт из каталога вручную.":"Не удалось выполнить поиск: "+message+". Можно выбрать продукт из каталога вручную.";}
  }));

  document.querySelectorAll("[data-food]").forEach(select=>select.addEventListener("change",e=>{
    const i=Number(e.target.dataset.food), food=foods.find(f=>f.id===e.target.value);
    if(!food)return;
    const grams=Number(document.querySelector('[data-unknown-grams="'+i+'"]')?.value)||food.defaultGrams;
    draft[i]=recalculateItem({foodId:food.id,name:food.name,matched:true,needsReview:true,quantitySource:"сопоставлено вручную",grams:food.defaultGrams},grams);
    draft[i].unit=food.unit;renderDraft();
  }));
}
function analyze(){const text=$("meal-input").value.trim();if(!text){$("voice-status").textContent="Сначала напиши или надиктуй, что съел.";return;}const result=parseMeal(text);draft=result.items;renderDraft();$("results-section").scrollIntoView({behavior:"smooth",block:"start"});if(result.unmatchedCount)$("voice-status").textContent="Есть нераспознанные фрагменты. Они показаны отдельно и не потеряны — добавь их вручную или уточни название.";else $("voice-status").textContent="Проверь порции и подтверди добавление.";}
function save(){if(draft.some(x=>!x.matched || !x.grams || x.grams<=0)){ $("voice-status").textContent="Сначала сопоставь все неизвестные позиции и укажи положительный вес для каждого продукта. Ничего не будет отброшено молча.";return;}const valid=draft;if(!valid.length){$("voice-status").textContent="Нет распознанных продуктов для сохранения. Уточни названия.";return;}const t=totals(valid);history.unshift({id:Date.now(),date:new Date().toISOString(),items:valid,kcal:Math.round(t.kcal),protein:Math.round(t.p),fat:Math.round(t.f),carbs:Math.round(t.c)});localStorage.setItem("mpf-meals",JSON.stringify(history));draft=[];$("meal-input").value="";renderDraft();renderHistory();updateStats();renderWeeklyReview();$("voice-status").textContent="Приём пищи добавлен в дневник.";}
function renderHistory(){const el=$("meal-history");if(!history.length){el.innerHTML='<div class="empty-state">Пока нет записей. Добавь первый приём пищи выше.</div>';return;}el.innerHTML=history.map(m=>`<article class="history-item"><div><b>${m.items.map(x=>escapeHtml(x.name)).join(", ")}</b><small>${new Date(m.date).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})} · Б ${m.protein} г · Ж ${m.fat} г · У ${m.carbs} г</small></div><div class="history-kcal">${m.kcal} ккал</div></article>`).join("");}
let activeTargets=null;
try { const saved=JSON.parse(localStorage.getItem("mpf-profile")||"null"); if(saved?.profile&&saved?.targets){activeTargets=saved; } } catch { activeTargets=null; }
function updateStats(){
 const today=new Date().toDateString(),todays=history.filter(m=>new Date(m.date).toDateString()===today),t=totals(todays.flatMap(m=>m.items));
 $("calories-total").innerHTML=Math.round(t.kcal)+' <small>ккал</small>';$("protein-total").innerHTML=Math.round(t.p)+' <small>г</small>';
 const calorieGoal=activeTargets?.targets.calories||0,proteinGoal=activeTargets?.targets.protein||0;
 $("calorie-goal").textContent=calorieGoal||"—";$("protein-goal").textContent=proteinGoal||"—";
 $("calorie-progress").style.width=calorieGoal?Math.min(100,t.kcal/calorieGoal*100)+"%":"0%";
 $("protein-progress").style.width=proteinGoal?Math.min(100,t.p/proteinGoal*100)+"%":"0%";
 $("calorie-left").textContent=calorieGoal?(t.kcal<=calorieGoal?"Осталось "+Math.max(0,calorieGoal-Math.round(t.kcal)):"Выше ориентира на "+Math.round(t.kcal-calorieGoal)):"Настрой план";
 renderMacroChart();
}
function renderProfile(){
 if(!activeTargets){$("profile-state").textContent="Не настроено";return;}
 const p=activeTargets.profile,t=activeTargets.targets;
 $("profile-sex").value=p.sex;$("profile-age").value=p.age;$("profile-height").value=p.height;$("profile-weight").value=p.weight;$("profile-activity").value=p.activity;$("profile-pace").value=String(p.pace);
 $("profile-state").textContent="План настроен";
 $("target-summary").hidden=false;
 $("target-summary").innerHTML='<div class="target-metrics"><div><small>ПОДДЕРЖАНИЕ</small><b>'+t.maintenance+' ккал</b></div><div><small>ОРИЕНТИР НА ДЕНЬ</small><b>'+t.calories+' ккал</b></div><div><small>БЕЛОК</small><b>'+t.protein+' г</b></div><div><small>ЖИРЫ</small><b>'+t.fat+' г</b></div><div><small>УГЛЕВОДЫ</small><b>'+t.carbs+' г</b></div></div><p class="muted">Расчётная скорость — около '+t.weeklyRateKg+' кг в неделю. Белок и жиры ориентировочно рассчитаны по референсной массе '+t.macroReferenceWeight+' кг. '+(t.paceCapped?'Запрошенный дефицит ограничен 20% от расчётного поддержания. ':'')+'Смотри на среднюю динамику за 3–4 недели, а не на отдельные взвешивания.</p>';
}
$("profile-form").addEventListener("submit",e=>{
 e.preventDefault();
 const profile={sex:$("profile-sex").value,age:Number($("profile-age").value),height:Number($("profile-height").value),weight:Number($("profile-weight").value),activity:$("profile-activity").value,pace:Number($("profile-pace").value)};
 try{
  const targets=calculateTargets(profile);activeTargets={profile,targets};localStorage.setItem("mpf-profile",JSON.stringify(activeTargets));renderProfile();updateStats();
  $("profile-status").textContent="Готово. Это стартовая оценка, а не жёсткий лимит: корректируй её по самочувствию и тренду веса.";
 }catch(err){$("profile-status").textContent=err.message;}
});

function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("analyze-button").addEventListener("click",analyze);$("save-meal").addEventListener("click",save);renderHistory();updateStats();

let selectedMenuDay=0;
function ingredientUnit(name){if(name==="Яйца")return "шт";if(name==="Молоко"||name==="Кефир")return "мл";return "г";}
function renderMenu(){
 $("day-tabs").innerHTML=weekMenu.map((d,i)=>'<button type="button" class="day-tab '+(i===selectedMenuDay?"active":"")+'" data-day="'+i+'">'+d.day.slice(0,2)+'</button>').join("");
 const day=weekMenu[selectedMenuDay];
 $("day-menu").innerHTML=day.meals.map(m=>'<article class="menu-meal"><small>'+escapeHtml(m[0])+'</small><b>'+escapeHtml(m[1])+'</b><span>≈ '+m[2]+' ккал</span><div class="food-meta">'+m[3].map(x=>escapeHtml(x[0])+" "+x[1]+" "+ingredientUnit(x[0])).join(" · ")+'</div></article>').join("");
 document.querySelectorAll("[data-day]").forEach(b=>b.addEventListener("click",()=>{selectedMenuDay=Number(b.dataset.day);renderMenu();}));
}
$("shopping-toggle").addEventListener("click",()=>{
 const list=$("shopping-list"),open=list.hidden;list.hidden=!open;
 if(!open)return;
 const totals={};for(const d of weekMenu)for(const meal of d.meals)for(const [name,grams] of meal[3])totals[name]=(totals[name]||0)+grams;
 list.innerHTML='<h3>Покупки на неделю</h3><p class="muted">Суммарные ориентировочные количества ингредиентов из плана.</p><div class="shopping-items">'+Object.entries(totals).sort((a,b)=>a[0].localeCompare(b[0],"ru")).map(([name,g])=>'<label><input type="checkbox"><span>'+escapeHtml(name)+'</span><b>'+g+' '+ingredientUnit(name)+'</b></label>').join("")+'</div>';
});
renderMenu();

let checkins=[];
try { checkins=JSON.parse(localStorage.getItem("mpf-checkins")||"[]"); if(!Array.isArray(checkins)) checkins=[]; } catch { checkins=[]; }
let workouts=[];try{workouts=JSON.parse(localStorage.getItem("mpf-workouts")||"[]");if(!Array.isArray(workouts))workouts=[];}catch{workouts=[];}

function renderWorkoutHistory(){
 const el=$("workout-history");if(!el)return;
 if(!workouts.length){el.innerHTML='<div class="empty-state">Пока нет тренировок. Добавь первую запись выше.</div>';renderProgressCharts();return;}
 el.innerHTML=workouts.slice(0,10).map(w=>'<article class="history-item workout-history-item"><div><b>'+escapeHtml(w.title)+'</b><small>'+new Date(w.date).toLocaleDateString("ru-RU")+' · '+(w.duration?w.duration+' мин · ':'')+(w.exercises?.length?w.exercises.map(x=>x.sets+'×'+x.reps+(x.weightKg?' · '+x.weightKg+' кг':'')).join(', '):'свободная активность')+'</small></div><span class="today-pill">'+(w.duration?w.duration+' мин':'тренировка')+'</span></article>').join('');
 renderProgressCharts();
}
$("save-weight").addEventListener("click",()=>{
 const v=Number($("weight-input").value);
 if(!Number.isFinite(v)||v<30||v>300){$("weight-status").textContent="Укажи вес от 30 до 300 кг.";return;}
 checkins.unshift({date:new Date().toISOString(),weight:Number(v.toFixed(1)),steps:null,sleep:null,water:null,waist:null,note:""});
 localStorage.setItem("mpf-checkins",JSON.stringify(checkins));$("weight-input").value="";renderCheckins();renderWeeklyReview();
 $("weight-status").textContent="Вес "+v.toLocaleString("ru-RU")+" кг сохранён.";
});
$("save-workout").addEventListener("click",()=>{
 const description=$("workout-description").value.trim();
 if(!description){$("workout-status").textContent="Сначала опиши тренировку или прогулку.";return;}
 const record=parseWorkoutEntry(description);
 workouts.unshift(record);localStorage.setItem("mpf-workouts",JSON.stringify(workouts));
 $("workout-description").value="";renderWorkoutHistory();
 $("workout-status").textContent="Тренировка сохранена"+(record.duration?" · "+record.duration+" минут":"")+".";
});

function renderMacroChart(){
 const host=$("macro-chart");if(!host)return;
 const t=totals(history.filter(m=>new Date(m.date).toDateString()===new Date().toDateString()).flatMap(m=>m.items));
 const kcal=[t.p*4,t.f*9,t.c*4],total=kcal.reduce((a,b)=>a+b,0);
 if(!total){host.innerHTML='<div class="empty-state">Добавь продукты в дневник — здесь появится распределение Б / Ж / У.</div>';return;}
 const pct=kcal.map(v=>v/total*100),a=pct[0],b=pct[1],c=pct[2];
 host.innerHTML='<div class="macro-donut" style="background:conic-gradient(#c5f36b 0 '+a+'%,#e6b45e '+a+'% '+(a+b)+'%,#6bcbd4 '+(a+b)+'% 100%)"><b>'+Math.round(total)+'<small> ккал</small></b></div><div class="macro-legend">'+[['Белки',t.p,a,'#c5f36b'],['Жиры',t.f,b,'#e6b45e'],['Углеводы',t.c,c,'#6bcbd4']].map(x=>'<div class="macro-legend-row"><span><i class="macro-dot" style="background:'+x[3]+'"></i>'+x[0]+'</span><b>'+Math.round(x[1])+' г <small>· '+Math.round(x[2])+'%</small></b></div>').join('')+'</div>';
}
function renderProgressCharts(){
 const draw=(id,records,key,unit)=>{
  const host=$(id);if(!host)return;
  const rows=records.filter(x=>Number(x[key])>0).slice(0,14).reverse();
  if(rows.length<2){host.innerHTML='<div class="chart-empty">Нужно минимум две отметки, чтобы построить динамику.</div>';return;}
  const vals=rows.map(x=>Number(x[key])),min=Math.min(...vals),max=Math.max(...vals),span=max-min||1,w=520,h=150,pad=24;
  const pts=vals.map((v,i)=>[pad+i*(w-2*pad)/(vals.length-1),h-pad-((v-min)/span)*(h-2*pad)]);
  const line=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const labels=rows.map((r,i)=>'<text class="chart-label" x="'+pts[i][0]+'" y="145" text-anchor="middle">'+new Date(r.date).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})+'</text>').join('');
  host.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="График '+(key==='weight'?'веса':'тренировок')+'"><line class="chart-axis" x1="20" y1="25" x2="500" y2="25"/><line class="chart-axis" x1="20" y1="120" x2="500" y2="120"/><path class="chart-line" d="'+line+'"/>'+pts.map(p=>'<circle class="chart-dot" cx="'+p[0]+'" cy="'+p[1]+'" r="4"/>').join('')+labels+'</svg><div class="chart-caption">Последняя отметка: <b>'+vals[vals.length-1]+' '+unit+'</b> · диапазон '+Math.min(...vals)+'–'+Math.max(...vals)+' '+unit+'</div>';
 };
 draw("weight-chart",checkins,"weight","кг");
 draw("workout-chart",workouts,"duration","мин");
}
function renderWeeklyReview(){
 const r=buildWeeklyInsights(checkins,history);$("review-days").textContent=r.trackedDays+" / 7";$("review-calories").textContent=r.averageCalories===null?"—":r.averageCalories+" ккал";$("review-weight").textContent=r.weightChange===null?"Нужно больше данных":(r.weightChange>0?"+":"")+r.weightChange+" кг";$("review-message").textContent=r.message;
}
function renderCheckins(){
 const el=$("checkin-history");
 if(!checkins.length){el.innerHTML='<div class="empty-state">Пока нет ежедневных отметок.</div>';$("latest-weight").innerHTML='— <small>кг</small>';return;}
 el.innerHTML=checkins.slice(0,10).map(x=>'<article class="history-item"><div><b>'+escapeHtml(new Date(x.date).toLocaleDateString("ru-RU"))+'</b><small>'+[x.steps?x.steps+" шагов":"",x.sleep?x.sleep+" ч сна":"",x.workout?x.workout+" мин тренировки":"",x.waist?x.waist+" см талия":""].filter(Boolean).join(" · ")+'</small></div><div class="history-kcal">'+(x.weight?x.weight+" кг":"Отметка")+'</div></article>').join("");
 const latest=checkins.find(x=>x.weight);$("latest-weight").innerHTML=(latest?latest.weight:"—")+' <small>кг</small>';
 renderProgressCharts();
}
$("save-checkin").addEventListener("click",()=>{
 const value=id=>$(id).value.trim();
 const record={date:new Date().toISOString(),weight:null,steps:Number(value("steps-input"))||null,sleep:Number(value("sleep-input"))||null,water:Number(value("water-input"))||null,waist:Number(value("waist-input"))||null,note:value("checkin-note")};
 if(!Object.values(record).some(v=>typeof v==="number"&&v>0) && !record.note){$("checkin-status").textContent="Заполни хотя бы одно поле.";return;}
 checkins.unshift(record);localStorage.setItem("mpf-checkins",JSON.stringify(checkins));if(record.water!==null){waterLog[localDay()]=record.water;localStorage.setItem("mpf-water",JSON.stringify(waterLog));renderWater();}$("water-input").value="";renderCheckins();renderWeeklyReview();$("checkin-status").textContent="Показатели сохранены.";
});
$("export-data").addEventListener("click",()=>{
 const payload={exportedAt:new Date().toISOString(),meals:history,checkins,workouts,waterLog,waterGoal,reminderSettings,recipes:JSON.parse(localStorage.getItem("mpf-recipes")||"[]"),favoriteFoods:JSON.parse(localStorage.getItem("mpf-favorite-foods")||"[]"),favoriteMeals:JSON.parse(localStorage.getItem("mpf-favorite-meals")||"[]")};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="my-perfect-form-backup.json";a.click();URL.revokeObjectURL(url);
});

$("import-data").addEventListener("click",()=>$("import-file").click());
$("import-file").addEventListener("change",async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{
  const payload=JSON.parse(await file.text());
  if(!payload||!Array.isArray(payload.meals)||!Array.isArray(payload.checkins))throw new Error("Неверный формат резервной копии");
  if(!confirm("Заменить текущую историю питания и отметок данными из резервной копии?"))return;
  history=payload.meals;checkins=payload.checkins;workouts=Array.isArray(payload.workouts)?payload.workouts:[];if(payload.waterLog&&typeof payload.waterLog==="object")waterLog=payload.waterLog;if(Number.isFinite(Number(payload.waterGoal)))waterGoal=Number(payload.waterGoal);if(payload.reminderSettings&&typeof payload.reminderSettings==="object")reminderSettings={...reminderSettings,...payload.reminderSettings};if(Array.isArray(payload.recipes))localStorage.setItem("mpf-recipes",JSON.stringify(payload.recipes));if(Array.isArray(payload.favoriteFoods))localStorage.setItem("mpf-favorite-foods",JSON.stringify(payload.favoriteFoods));if(Array.isArray(payload.favoriteMeals))localStorage.setItem("mpf-favorite-meals",JSON.stringify(payload.favoriteMeals));
  localStorage.setItem("mpf-meals",JSON.stringify(history));localStorage.setItem("mpf-checkins",JSON.stringify(checkins));localStorage.setItem("mpf-workouts",JSON.stringify(workouts));localStorage.setItem("mpf-water",JSON.stringify(waterLog));localStorage.setItem("mpf-water-goal",String(waterGoal));localStorage.setItem("mpf-reminders",JSON.stringify(reminderSettings));
  renderHistory();updateStats();renderCheckins();renderWorkoutHistory();renderWeeklyReview();renderWater();loadReminderSettings();
window.refreshSmartDiary?.();$("checkin-status").textContent="Резервная копия восстановлена.";
 }catch(err){$("checkin-status").textContent="Не удалось импортировать файл: "+err.message;}
 e.target.value="";
});

const dateLabel=new Intl.DateTimeFormat("ru-RU",{weekday:"long",day:"numeric",month:"long"}).format(new Date());
const eyebrow=document.querySelector(".welcome .eyebrow");if(eyebrow)eyebrow.textContent=dateLabel.toLocaleUpperCase("ru-RU");
renderCheckins();
renderWorkoutHistory();
renderWeeklyReview();
renderProfile();
updateStats();


const localDay=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
let waterLog={};try{waterLog=JSON.parse(localStorage.getItem("mpf-water")||"{}");if(!waterLog||typeof waterLog!=="object")waterLog={};}catch{waterLog={};}
let waterGoal=Number(localStorage.getItem("mpf-water-goal"))||2000;
function waterToday(){return Number(waterLog[localDay()]||0);}
function renderWater(){const amount=waterToday();$("water-total").textContent=amount.toLocaleString("ru-RU");$("water-goal-label").textContent=waterGoal.toLocaleString("ru-RU");const progress=Math.min(100,amount/waterGoal*100);$("water-progress").style.width=progress+"%";const fill=$("water-level");if(fill)fill.style.transform="translateY("+((1-progress/100)*160)+"px)";if($("water-game-percent"))$("water-game-percent").textContent=Math.round(progress)+"%";if($("water-game-label"))$("water-game-label").textContent=progress>=100?"Цель на сегодня достигнута!":progress>=50?"Уже больше половины!":amount?"Хороший старт — продолжай!":"Начни с первого стакана";if($("water-goal-input"))$("water-goal-input").value=waterGoal;renderWaterHistory();}
function renderWaterHistory(){const el=$("water-history");if(!el)return;const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");return {key,label:d.toLocaleDateString("ru-RU",{weekday:"short"}),amount:Number(waterLog[key]||0)};});el.innerHTML=days.map(x=>`<div class="water-day"><div class="water-day-bar"><span style="height:${Math.min(100,x.amount/waterGoal*100)}%"></span></div><b>${x.amount?Math.round(x.amount):"—"}</b><small>${x.label}</small></div>`).join("");}
function addWater(amount){if(!Number.isFinite(amount)||amount<=0||amount>2000)return;waterLog[localDay()]=waterToday()+Math.round(amount);localStorage.setItem("mpf-water",JSON.stringify(waterLog));renderWater();$("water-status").textContent="Добавлено "+Math.round(amount)+" мл. Отлично!";}
document.querySelectorAll("[data-water-add]").forEach(b=>b.addEventListener("click",()=>addWater(Number(b.dataset.waterAdd))));
$("water-custom-add").addEventListener("click",()=>{const v=Number($("water-custom").value);if(!v||v<1||v>2000){$("water-status").textContent="Укажи количество от 1 до 2000 мл.";return;}addWater(v);$("water-custom").value="";});
$("save-water-goal").addEventListener("click",()=>{const v=Number($("water-goal-input").value);if(!Number.isFinite(v)||v<500||v>6000){$("water-goal-status").textContent="Укажи цель от 500 до 6000 мл.";return;}waterGoal=v;localStorage.setItem("mpf-water-goal",String(v));renderWater();$("water-goal-status").textContent="Цель сохранена.";});
let reminderSettings={enabled:false,interval:120,start:"09:00",end:"21:00"};
try{reminderSettings={...reminderSettings,...JSON.parse(localStorage.getItem("mpf-reminders")||"{}")};}catch{}
function loadReminderSettings(){$("water-reminders").checked=!!reminderSettings.enabled;$("water-reminder-interval").value=String(reminderSettings.interval);$("reminder-start").value=reminderSettings.start;$("reminder-end").value=reminderSettings.end;$("notification-status").textContent=reminderSettings.enabled?"Напоминания включены. Разрешение браузера: "+(window.Notification?Notification.permission:"не поддерживается")+".":"Напоминания выключены.";}
let lastWaterReminder=Number(localStorage.getItem("mpf-last-water-reminder"))||0;
$("save-reminders").addEventListener("click",async()=>{const enabled=$("water-reminders").checked,start=$("reminder-start").value,end=$("reminder-end").value,interval=Number($("water-reminder-interval").value);if(!start||!end||start>=end){$("notification-status").textContent="Время окончания должно быть позже времени начала.";return;}if(enabled){if(!("Notification" in window)){$("notification-status").textContent="Этот браузер не поддерживает системные уведомления.";return;}const permission=await Notification.requestPermission();if(permission!=="granted"){$("notification-status").textContent="Разрешение не предоставлено. Разреши уведомления в настройках браузера и попробуй снова.";return;}}reminderSettings={enabled,interval,start,end};localStorage.setItem("mpf-reminders",JSON.stringify(reminderSettings));loadReminderSettings();});
function checkWaterReminder(){if(!reminderSettings.enabled||!window.Notification||Notification.permission!=="granted")return;const now=new Date(),hhmm=now.toTimeString().slice(0,5);if(hhmm<reminderSettings.start||hhmm>=reminderSettings.end)return;if(Date.now()-lastWaterReminder<reminderSettings.interval*60000)return;lastWaterReminder=Date.now();localStorage.setItem("mpf-last-water-reminder",String(lastWaterReminder));new Notification("My Perfect Form",{body:"Небольшая пауза: если хочется, выпей воды и отметь её в дневнике."});}
setInterval(checkWaterReminder,60000);
function showAppView(name){
 const profile=name==="profile-view"||name==="profile";
 $("home-view").hidden=profile;$("profile-view").hidden=!profile;
 document.querySelectorAll(".bottom-nav [data-route]").forEach(b=>b.classList.toggle("active",b.dataset.route===(profile?"profile-view":"home-view")));
 if(profile){renderProfile();loadReminderSettings();window.scrollTo({top:0,behavior:"smooth"});}
}
function navigateTo(target){
 if(target==="profile-view"){showAppView("profile-view");return;}
 showAppView("home-view");
 if(target==="home-view"){window.scrollTo({top:0,behavior:"smooth"});return;}
 const element=$(target);
 if(element)window.setTimeout(()=>element.scrollIntoView({behavior:"smooth",block:"start"}),80);
 document.querySelectorAll(".bottom-nav [data-route]").forEach(b=>b.classList.toggle("active",b.dataset.route===target));
}
$("bottom-nav").addEventListener("click",e=>{
 const button=e.target.closest("[data-route]");if(!button)return;
 e.preventDefault();navigateTo(button.dataset.route);
});
$("brand-home").addEventListener("click",e=>{e.preventDefault();navigateTo("home-view");});
$("profile-shortcut").addEventListener("click",()=>navigateTo("profile-view"));
renderWater();loadReminderSettings();

if("serviceWorker" in navigator && location.protocol!=="file:") window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
