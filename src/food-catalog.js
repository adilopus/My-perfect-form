export const foods = [
  {id:"borscht",name:"Борщ домашний",aliases:["борщ","борща","борщу"],kcal:52,p:2.1,f:2.4,c:5.5,unit:"г",defaultGrams:350,needsReview:true},
  {id:"white-bread",name:"Хлеб белый",aliases:["белый хлеб","хлеб белый","кусочек хлеба","хлеб"],kcal:265,p:8.1,f:3.2,c:49,unit:"г",defaultGrams:25,needsReview:true},
  {id:"sugar",name:"Сахар",aliases:["сахар","сахара","сахаром","ложка сахара","ложки сахара"],kcal:400,p:0,f:0,c:100,unit:"г",defaultGrams:4,needsReview:false},
  {id:"tea",name:"Чай чёрный",aliases:["чай","черный чай","чёрный чай"],kcal:1,p:0,f:0,c:0.2,unit:"мл",defaultGrams:200,needsReview:false},
  {id:"chicken",name:"Куриная грудка (готовая)",aliases:["куриная грудка","куриные грудки","грудка куриная","курица"],kcal:165,p:31,f:3.6,c:0,unit:"г",defaultGrams:200,needsReview:true},
  {id:"instant-coffee",name:"Кофе растворимый без добавок",aliases:["кофе растворимый","растворимый кофе","кофе"],kcal:2,p:0.1,f:0,c:0.3,unit:"мл",defaultGrams:250,needsReview:false},
  {id:"gouda",name:"Сыр Гауда",aliases:["сыр гауда","гауда","сыр гойя","гойя","твердый сыр","твёрдый сыр"],kcal:356,p:25,f:27,c:2.2,unit:"г",defaultGrams:30,needsReview:true},
  {id:"apple",name:"Яблоко",aliases:["яблоко","яблока","яблок"],kcal:52,p:0.3,f:0.2,c:14,unit:"г",defaultGrams:150,needsReview:false},
  {id:"syrnik",name:"Сырник",aliases:["сырник","сырника","сырники"],kcal:230,p:13,f:10,c:22,unit:"г",defaultGrams:80,needsReview:true},
  {id:"poppy-bun",name:"Булочка с маком",aliases:["булочка с маком","маковая булочка","булочка маковая"],kcal:360,p:8,f:12,c:54,unit:"г",defaultGrams:90,needsReview:true},
  {id:"marshmallow",name:"Зефир",aliases:["зефир","зефира"],kcal: marshmallowKcal(),p:0.8,f:0.1,c:80,unit:"г",defaultGrams:30,needsReview:true},
  {id:"sour-cream",name:"Сметана 20%",aliases:["сметана","ложка сметаны"],kcal:206,p:2.8,f:20,c:3.2,unit:"г",defaultGrams:20,needsReview:true},
  {id:"oatmeal",name:"Овсяная каша на воде",aliases:["овсянка","овсяная каша"],kcal:71,p:2.5,f:1.5,c:12,unit:"г",defaultGrams:250,needsReview:true},
  {id:"egg",name:"Яйцо куриное",aliases:["яйцо","яйца","яиц"],kcal:143,p:13,f:10,c:0.7,unit:"г",defaultGrams:55,needsReview:false}
];
function marshmallowKcal(){return 326;}
