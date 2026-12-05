const corsHeaders = origin => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Vary": "Origin"
});
const schema = {
  type: "object", additionalProperties: false,
  properties: { items: { type: "array", items: { type: "object", additionalProperties: false,
    properties: {
      name:{type:"string"}, grams:{type:"number"}, kcal_per_100g:{type:"number"},
      protein_per_100g:{type:"number"}, fat_per_100g:{type:"number"}, carbs_per_100g:{type:"number"},
      confidence:{type:"string",enum:["high","medium","low"]}, note:{type:"string"}
    },
    required:["name","grams","kcal_per_100g","protein_per_100g","fat_per_100g","carbs_per_100g","confidence","note"]
  }}},
  required:["items"]
};
function response(body,status,origin){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders(origin),"Content-Type":"application/json","Cache-Control":"no-store"}});}
function extractText(data){
  if(typeof data.output_text==="string")return data.output_text;
  for(const item of data.output||[])for(const part of item.content||[])if(part.type==="output_text"&&part.text)return part.text;
  throw new Error("AI вернул пустой ответ.");
}
export default {
 async fetch(request,env){
  const origin=request.headers.get("Origin")||"",allowed=env.APP_ORIGIN||"";
  if(!allowed||origin!==allowed)return new Response("Origin not allowed",{status:403});
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:corsHeaders(allowed)});
  if(request.method!=="POST")return response({error:"Method not allowed"},405,allowed);
  if(!env.OPENAI_API_KEY||!env.APP_ACCESS_TOKEN)return response({error:"Worker не настроен: добавь секреты OPENAI_API_KEY и APP_ACCESS_TOKEN."},503,allowed);
  if(request.headers.get("Authorization")!=="Bearer "+env.APP_ACCESS_TOKEN)return response({error:"Неверный токен доступа."},401,allowed);
  const length=Number(request.headers.get("Content-Length")||0);
  if(length>8_500_000)return response({error:"Фото слишком большое."},413,allowed);
  let body;try{body=await request.json();}catch{return response({error:"Некорректный JSON."},400,allowed);}
  const imageData=body?.imageData;
  if(typeof imageData!=="string"||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageData)||imageData.length>8_000_000)
    return response({error:"Ожидается сжатое фото JPEG, PNG или WebP."},400,allowed);
  const prompt="Ты помощник дневника питания. Проанализируй фотографию еды. Определи только визуально обоснованные компоненты блюда, включая гарнир и соусы, если они различимы. Не выдумывай скрытые ингредиенты. Для каждого компонента оцени съедобную массу в граммах и примерные КБЖУ на 100 г для типичного приготовленного продукта. Не путай массу с калорийностью. Если состав или размер порции неясны, понижай confidence и объясни допущение в note. Если еды не видно, верни пустой items. Все названия и заметки пиши по-русски. Значения приблизительные, не выдавай их за точные.";
  try{
   const upstream=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Authorization":"Bearer "+env.OPENAI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({
    model:env.OPENAI_MODEL||"gpt-5.4-mini",max_output_tokens:1200,
    input:[{role:"user",content:[{type:"input_text",text:prompt},{type:"input_image",image_url:imageData,detail:"high"}]}],
    text:{format:{type:"json_schema",name:"meal_photo_analysis",strict:true,schema}}
   })});
   const data=await upstream.json();
   if(!upstream.ok)return response({error:(data?.error?.message||"Ошибка провайдера AI.").slice(0,300)},502,allowed);
   const parsed=JSON.parse(extractText(data));
   const items=(parsed.items||[]).slice(0,12).map(x=>({
    name:String(x.name||"Продукт").slice(0,100),grams:Math.max(1,Math.min(3000,Number(x.grams)||100)),
    kcal_per_100g:Math.max(0,Math.min(900,Number(x.kcal_per_100g)||0)),
    protein_per_100g:Math.max(0,Math.min(100,Number(x.protein_per_100g)||0)),
    fat_per_100g:Math.max(0,Math.min(100,Number(x.fat_per_100g)||0)),
    carbs_per_100g:Math.max(0,Math.min(100,Number(x.carbs_per_100g)||0)),
    confidence:["high","medium","low"].includes(x.confidence)?x.confidence:"low",note:String(x.note||"").slice(0,180)
   }));
   return response({items},200,allowed);
  }catch(error){return response({error:error.message||"Не удалось выполнить анализ."},502,allowed);}
 }
};
