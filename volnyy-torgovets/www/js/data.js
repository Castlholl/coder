/* Вольный торговец — мир, товары, дороги, города */
window.VT = window.VT || {};

VT.GOODS = {
  grain:        { id:"grain",        name:"Зерно",          short:"зерно",     w:8,  bulk:1.0, perish:0,    color:"#c9a24a", cargo:"sacks" },
  flax:         { id:"flax",         name:"Лён",            short:"лён",       w:3,  bulk:0.55,perish:0,    color:"#d8c9a0", cargo:"bales" },
  cloth:        { id:"cloth",        name:"Ткань",          short:"ткань",     w:2,  bulk:0.4, perish:0,    color:"#7a8a6a", cargo:"tarp" },
  salt:         { id:"salt",         name:"Соль",           short:"соль",      w:12, bulk:1.0, perish:0,    color:"#e8e4d8", cargo:"sacks" },
  fish:         { id:"fish",         name:"Свежая рыба",    short:"рыба",      w:5,  bulk:0.75,perish:0.18, color:"#6a8aa0", cargo:"crates" },
  salted_fish:  { id:"salted_fish",  name:"Солёная рыба",   short:"соленье",   w:6,  bulk:0.8, perish:0.004,color:"#8a6a58", cargo:"barrels" },
  timber:       { id:"timber",       name:"Крепёжный лес",  short:"лес",       w:10, bulk:1.45,perish:0,    color:"#6b4a32", cargo:"timber" },
  charcoal:     { id:"charcoal",     name:"Уголь",          short:"уголь",     w:4,  bulk:1.0, perish:0,    color:"#2c2a28", cargo:"sacks" },
  ore:          { id:"ore",          name:"Руда",           short:"руда",      w:14, bulk:1.05,perish:0,    color:"#5a4038", cargo:"ore" },
  iron:         { id:"iron",         name:"Железо",         short:"железо",    w:11, bulk:0.7, perish:0,    color:"#6a6a70", cargo:"ingots" },
  tools:        { id:"tools",        name:"Инструменты",    short:"инструм.",  w:6,  bulk:0.5, perish:0,    color:"#4a5560", cargo:"crates" },
  fodder:       { id:"fodder",       name:"Корм",           short:"корм",      w:4,  bulk:1.0, perish:0.01, color:"#9a8a48", cargo:"sacks" },
  provisions:   { id:"provisions",   name:"Провиант",       short:"провиант",  w:5,  bulk:0.7, perish:0.03, color:"#8a5a3a", cargo:"crates" }
};

VT.GOOD_ORDER = Object.keys(VT.GOODS);

VT.CITIES = {
  khleb: {
    id:"khleb", name:"Хлебный Яр",
    x:86, z:26, r:14,
    sil:"Ветряки над полями, гумна и вереница возов у весовой",
    why:"Деревни привозят зерно и лён. Мельницы и ткачи покупают сырьё, хозяйствам нужны инструменты.",
    slavery:"forbid",
    rentNote:"Городская дума не сдаёт лавки домам, что держат подневольных.",
    palette:{ plaster:"#d8c9a4", timber:"#5a3a22", roof:"#8a5a38", accent:"#c9a24a" },
    prod:{ grain:7.2, flax:3.4, fodder:2.2 },
    cons:{ tools:1.6, salt:1.4, iron:0.7, cloth:0.9, salted_fish:0.8, provisions:0.6 },
    target:{ grain:140, flax:70, fodder:50, tools:18, salt:22, iron:12, cloth:16, salted_fish:14, provisions:16 },
    base:{ grain:5, flax:11, fodder:4, tools:28, salt:14, iron:26, cloth:22, salted_fish:16, provisions:12, fish:18, timber:15, charcoal:12, ore:20 },
    stock0:{ grain:120, flax:55, fodder:40, tools:10, salt:16, iron:8, cloth:12, salted_fish:10, provisions:14, timber:8, charcoal:4, ore:0, fish:2, iron_ore:0 }
  },
  salt: {
    id:"salt", name:"Солеварск",
    x:24, z:74, r:8,
    sil:"Белые берега озёр, выпарные дворы, навесы над мешками соли",
    why:"Дёшево продают тяжёлую соль. На топливо уходит много древесины, продовольствие привозят издалека.",
    slavery:"allow",
    rentNote:"Солеварни не спрашивают, чьими руками добыта руда — лишь бы воз пришёл.",
    palette:{ plaster:"#e8e0d0", timber:"#6a5038", roof:"#b8b0a0", accent:"#e8e4d8" },
    prod:{ salt:8.5 },
    cons:{ timber:3.2, grain:2.4, provisions:1.8, fodder:1.4, tools:0.9, cloth:0.5, charcoal:1.1 },
    target:{ salt:160, timber:20, grain:28, provisions:18, fodder:16, tools:10, cloth:8, charcoal:12 },
    base:{ salt:8, timber:18, grain:11, provisions:14, fodder:8, tools:32, cloth:26, charcoal:14, fish:20, flax:16, iron:30, ore:22, salted_fish:18 },
    stock0:{ salt:150, timber:12, grain:18, provisions:10, fodder:10, tools:6, cloth:4, charcoal:6, flax:4, iron:3, ore:0, fish:1, salted_fish:4 }
  },
  port: {
    id:"port", name:"Пристань",
    x:102, z:78, r:8.5,
    sil:"Баржи, рыбные ряды, разгрузочные краны и мокрые дощатые настилы",
    why:"Рыбные дворы расходуют соль. Приход баржи сразу меняет предложение нескольких товаров.",
    slavery:"forbid",
    rentNote:"Рыбные дворы не берут в арендаторы тех, кто водит пленных в цепях.",
    palette:{ plaster:"#c8b8a0", timber:"#4a3828", roof:"#5a6a78", accent:"#6a8aa0" },
    prod:{ fish:4.0, salted_fish:2.2 },
    cons:{ salt:3.6, grain:1.8, cloth:1.1, tools:0.8, timber:0.7, provisions:0.5 },
    target:{ fish:50, salted_fish:40, salt:24, grain:26, cloth:14, tools:12, timber:10, provisions:14 },
    base:{ fish:9, salted_fish:13, salt:15, grain:9, cloth:20, tools:30, timber:16, provisions:12, flax:14, iron:28, charcoal:13, fodder:7, ore:22 },
    stock0:{ fish:22, salted_fish:18, salt:14, grain:20, cloth:8, tools:7, timber:8, provisions:12, flax:6, iron:4, charcoal:4, fodder:8, ore:0 }
  },
  forest: {
    id:"forest", name:"Чернолесье",
    x:208, z:80, r:8,
    sil:"Сплавные брёвна у берега, углежоги, пилы под водяным колесом",
    why:"Здесь покупают лес и уголь. Лесорубы и возчики создают устойчивый спрос на железные изделия.",
    slavery:"warn",
    rentNote:"Лесная волость смотрит косо, но лавку сдаст. Шахтный двор с невольниками — уже нет.",
    palette:{ plaster:"#b8a078", timber:"#3a2818", roof:"#4a5a38", accent:"#3d5a38" },
    prod:{ timber:6.8, charcoal:4.4 },
    cons:{ tools:2.2, iron:1.4, grain:2.0, salt:1.2, provisions:1.3, cloth:0.6 },
    target:{ timber:110, charcoal:70, tools:16, iron:14, grain:24, salt:16, provisions:16, cloth:10 },
    base:{ timber:7, charcoal:9, tools:26, iron:24, grain:10, salt:15, provisions:13, cloth:24, flax:15, fodder:7, fish:17, salted_fish:16, ore:18 },
    stock0:{ timber:90, charcoal:55, tools:8, iron:6, grain:16, salt:10, provisions:10, cloth:6, flax:4, fodder:8, fish:2, salted_fish:4, ore:2 }
  },
  mine: {
    id:"mine", name:"Рудный Дол",
    x:196, z:138, r:8,
    sil:"Терриконы, подъёмные вороты, вереницы мулов на склоне",
    why:"Шахты продают руду, закупают крепёжный лес, инструменты и провиант. В окрестностях можно приобрести первый рудник.",
    slavery:"allow",
    rentNote:"Здешние копи издавна берут пленных. Городские лавки тоже не закрыты такому дому.",
    palette:{ plaster:"#a09080", timber:"#4a3020", roof:"#5a4038", accent:"#8a5a40" },
    prod:{ ore:6.0 },
    cons:{ timber:3.4, tools:1.8, provisions:2.0, grain:1.6, fodder:1.2, salt:0.8, charcoal:0.6 },
    target:{ ore:90, timber:22, tools:14, provisions:16, grain:18, fodder:14, salt:12, charcoal:10 },
    base:{ ore:10, timber:16, tools:30, provisions:14, grain:12, fodder:8, salt:16, charcoal:13, iron:22, cloth:26, flax:17, fish:20, salted_fish:18 },
    stock0:{ ore:70, timber:14, tools:8, provisions:10, grain:12, fodder:8, salt:8, charcoal:6, iron:10, cloth:4, flax:3, fish:1, salted_fish:3 }
  },
  forge: {
    id:"forge", name:"Кузнечный Брод",
    x:118, z:126, r:8.5,
    sil:"Плотина, кузницы, красноватый дым над рекой",
    why:"Мастерские превращают руду и уголь в железо и инструменты. Без подвоза производство замедляется.",
    slavery:"allow",
    rentNote:"Цехи принимают любой труд. Стража не спрашивает, откуда взялись работники за рекой.",
    palette:{ plaster:"#b09078", timber:"#3a2418", roof:"#6a3030", accent:"#c45a38" },
    prod:{ iron:3.6, tools:2.8 },
    cons:{ ore:4.2, charcoal:3.4, provisions:1.5, grain:1.4, salt:0.9, timber:0.8, fodder:0.7 },
    target:{ iron:40, tools:36, ore:28, charcoal:22, provisions:16, grain:18, salt:12, timber:12, fodder:10 },
    base:{ iron:18, tools:22, ore:14, charcoal:12, provisions:13, grain:11, salt:15, timber:15, fodder:7, cloth:24, flax:16, fish:19, salted_fish:17 },
    stock0:{ iron:22, tools:20, ore:16, charcoal:12, provisions:10, grain:14, salt:8, timber:8, fodder:6, cloth:5, flax:3, fish:2, salted_fish:4 }
  },
  vele: {
    id:"vele", name:"Велеград",
    x:148, z:90, r:10,
    sil:"Каменные ворота, крытые торговые ряды и дворы крупных купцов",
    why:"Самый ёмкий рынок тканей, рыбы и готовых изделий. Здесь дорогая недвижимость и сильные конкуренты.",
    slavery:"forbid",
    rentNote:"Большая дума Велеграда отказывает в аренде тому, чей знак стоит на невольничьих возах.",
    palette:{ plaster:"#d0c4b0", timber:"#4a3828", roof:"#6a2838", accent:"#8a2848" },
    prod:{ cloth:3.2 },
    cons:{ fish:2.8, salted_fish:2.4, flax:2.6, tools:1.8, iron:1.4, grain:2.2, salt:1.6, provisions:1.4, charcoal:0.8 },
    target:{ cloth:50, fish:28, salted_fish:30, flax:24, tools:20, iron:16, grain:30, salt:20, provisions:20, charcoal:12 },
    base:{ cloth:20, fish:16, salted_fish:18, flax:13, tools:26, iron:24, grain:9, salt:14, provisions:13, charcoal:14, timber:17, ore:20, fodder:8 },
    stock0:{ cloth:28, fish:10, salted_fish:12, flax:14, tools:12, iron:10, grain:22, salt:14, provisions:14, charcoal:8, timber:8, ore:4, fodder:8 }
  }
};

VT.CITY_IDS = Object.keys(VT.CITIES);

/* Узлы дорожной сети: города, деревни, дворы, броды, переправы, выработки, лагеря */
VT.NODES = {
  khleb:{ t:"city", city:"khleb", x:86, z:26, name:"Хлебный Яр" },
  salt:{ t:"city", city:"salt", x:24, z:74, name:"Солеварск" },
  port:{ t:"city", city:"port", x:102, z:78, name:"Пристань" },
  forest:{ t:"city", city:"forest", x:208, z:80, name:"Чернолесье" },
  mine:{ t:"city", city:"mine", x:196, z:138, name:"Рудный Дол" },
  forge:{ t:"city", city:"forge", x:118, z:126, name:"Кузнечный Брод" },
  vele:{ t:"city", city:"vele", x:148, z:90, name:"Велеград" },

  v_south:{ t:"village", x:64, z:38, name:"Гумённая" },
  v_west:{ t:"village", x:46, z:58, name:"Соляная Заимка" },
  v_river:{ t:"village", x:128, z:70, name:"Лужки" },
  v_east:{ t:"village", x:176, z:64, name:"Смоляная" },
  v_north:{ t:"village", x:150, z:118, name:"Подгорная" },

  inn_bridge:{ t:"inn", x:94, z:52, name:"Постоялый двор «Весы»" },
  inn_salt:{ t:"inn", x:48, z:86, name:"«Белый чан»" },
  inn_forest:{ t:"inn", x:168, z:84, name:"«Пень и пила»" },
  inn_pass:{ t:"inn", x:176, z:112, name:"«Каменный привал»" },
  inn_north:{ t:"inn", x:100, z:108, name:"«У плотины»" },

  ford_khleb:{ t:"ford", x:90, z:42, name:"Ярский брод", hazard:"wheel", note:"После дождя здесь легко сорвать колесо тяжёлому возу." },
  ford_east:{ t:"ford", x:186, z:96, name:"Чёрный брод", hazard:"wheel" },
  ferry:{ t:"ferry", x:108, z:86, name:"Паром у Пристани", hazard:"ferry" },
  bridge_toll:{ t:"bridge", x:98, z:62, name:"Платный мост", toll:10 },
  bridge_north:{ t:"bridge", x:124, z:108, name:"Плотинный мост", toll:8 },
  meadow:{ t:"meadow", x:130, z:50, name:"Луговая прямая", hazard:"weight" },
  forest_cut:{ t:"forest", x:188, z:92, name:"Тесная колея", hazard:"tight" },
  pass:{ t:"pass", x:184, z:124, name:"Горный перевал", hazard:"pass" },
  ruins:{ t:"ruins", x:70, z:96, name:"Заброшенная выработка" },
  camp_west:{ t:"camp", x:58, z:70, name:"Соляной заслон", bandits:"west" },
  camp_forest:{ t:"camp", x:160, z:100, name:"Лесной стан", bandits:"forest" },
  camp_pass:{ t:"camp", x:170, z:130, name:"Перевальный заслон", bandits:"pass" }
};

/* Рёбра: a,b, kind, length multiplier (тракт длиннее, лес срезает) */
VT.EDGES = [
  ["khleb","v_south","tract",1],
  ["v_south","ford_khleb","tract",1],
  ["ford_khleb","inn_bridge","ford",1],
  ["inn_bridge","bridge_toll","tract",1],
  ["bridge_toll","port","bridge",1],
  ["khleb","meadow","meadow",0.85],
  ["meadow","v_river","meadow",0.9],
  ["v_river","port","tract",1],
  ["khleb","inn_bridge","forest",0.8],
  ["inn_bridge","v_river","tract",1],

  ["khleb","v_west","tract",1.15],
  ["v_west","camp_west","forest",1],
  ["camp_west","salt","tract",1],
  ["v_west","inn_salt","tract",1],
  ["inn_salt","salt","tract",1],
  ["salt","ruins","tract",1],
  ["ruins","ferry","ford",1],
  ["ferry","port","ferry",1],
  ["salt","inn_salt","tract",1],

  ["port","vele","tract",1],
  ["port","inn_north","tract",1.1],
  ["inn_north","forge","tract",1],
  ["inn_north","bridge_north","bridge",1],
  ["bridge_north","forge","tract",1],
  ["port","ferry","ferry",1],

  ["vele","v_river","tract",1],
  ["vele","inn_forest","tract",1],
  ["inn_forest","forest","tract",1],
  ["vele","v_east","tract",1],
  ["v_east","forest","tract",1],
  ["vele","forest_cut","forest",0.75],
  ["forest_cut","forest","forest",0.8],
  ["vele","v_north","tract",1],
  ["v_north","forge","tract",1],
  ["vele","inn_pass","tract",1.05],

  ["forest","ford_east","ford",1],
  ["ford_east","inn_pass","tract",1],
  ["inn_pass","pass","pass",1],
  ["pass","mine","pass",1],
  ["forest","camp_forest","forest",1],
  ["camp_forest","inn_pass","forest",1],
  ["forge","v_north","tract",1],
  ["forge","camp_pass","tract",1.1],
  ["camp_pass","mine","tract",1],
  ["inn_north","v_north","tract",1],
  ["mine","inn_pass","pass",1.05]
];

VT.PROPERTIES = {
  stall:  { name:"Место в торговом ряду", price:420,  desc:"Оставить небольшую партию приказчику и продолжить поездку." },
  shop:   { name:"Лавка",                 price:1280, desc:"Держать постоянный ассортимент, назначать цены и обслуживать местный спрос." },
  warehouse:{ name:"Склад",               price:2460, desc:"Собирать оптовые партии, ждать выгодной цены и перегружать товар между караванами." },
  yard:   { name:"Торговый двор",         price:4100, desc:"Содержать несколько обозов, чинить телеги, размещать охрану и отправлять торговцев." },
  mine:   { name:"Шахта",                 price:0,    desc:"Добывать собственную руду и зарабатывать на всей цепочке поставок." }
};

VT.MINES_FOR_SALE = [
  { id:"vein", name:"Жила «Красный штрек»", x:208, z:146, price:5600,
    yield:3.4, timberPerDay:1.6, path:"Длинная горная дорога до кузниц, зато жила богатая.",
    near:"mine", storage:40 },
  { id:"river", name:"Копи у реки", x:178, z:132, price:4300,
    yield:2.1, timberPerDay:1.1, path:"Скромнее добыча, зато рядом река и место под склад.",
    near:"mine", storage:70 }
];

VT.GUARDS = [
  { id:"scout1", name:"Олёна-дозорная", role:"scout", wage:6, exp:7, terms:"Может на один рейс или на содержание. Замечает дым и следы раньше воза.", skill:{spot:0.85, fight:0.35, ride:0.4} },
  { id:"shield1", name:"Брат Мирон", role:"shield", wage:8, exp:6, terms:"Держит проход между телегами. Любит ясную договорённость о доле с добычи.", skill:{spot:0.3, fight:0.8, ride:0.15} },
  { id:"horse1", name:"Конный Яков", role:"horse", wage:9, exp:5, terms:"Догонит отставший воз. Не сидит в городе дольше трёх дней без дела.", skill:{spot:0.45, fight:0.5, ride:0.9} },
  { id:"scout2", name:"Седой Пахом", role:"scout", wage:5, exp:8, terms:"Дешевле молодых, но требует горячего ужина на постоялом дворе.", skill:{spot:0.78, fight:0.4, ride:0.25} },
  { id:"shield2", name:"Дубовая Марфа", role:"shield", wage:7, exp:4, terms:"Не любит пленных в обозе. В бою закрывает возницу собой.", skill:{spot:0.25, fight:0.75, ride:0.2} },
  { id:"horse2", name:"Рыжий Степан", role:"horse", wage:11, exp:8, terms:"Дорогой, зато с ним обоз не бросает заднюю телегу на спуске.", skill:{spot:0.5, fight:0.65, ride:0.95} }
];

VT.TRADER_HIRE = [
  { id:"t1", name:"Купец Глеб Тихий", wage:12, skill:0.72, caution:0.8, note:"Всегда оставляет деньги на пошлину. Медлителен, зато редко теряет груз." },
  { id:"t2", name:"Настасья Солевая", wage:14, skill:0.8, caution:0.45, note:"Знает западные тракты. Берёт риск, если наценка велика." },
  { id:"t3", name:"Игнат Лесной", wage:13, skill:0.76, caution:0.6, note:"Возит лес и уголь. Не любит тесную колею после дождя." }
];

VT.TUTORIAL = [
  { id:"price", title:"Цена", body:"Коснитесь навеса или возницы, чтобы узнать цену. В Хлебном Яру зерно дёшево, лён легче, но дороже. Если потратить всё, на пошлину у моста денег уже не останется." },
  { id:"load", title:"Погрузка", body:"Откройте торговлю у весовой. Выберите товар и сколько положить в телегу. Интерфейс сразу покажет вес, место и сумму." },
  { id:"map", title:"Карта", body:"Поставьте отметку на карте — возница пойдёт знакомым трактом. Управление можно перехватить в любой момент." },
  { id:"go", title:"В путь", body:"Выберите направление сами. Города не закрыты: доступность поездки определяют деньги, груз, дорога и ваша готовность рисковать." },
  { id:"sale", title:"Первая выручка", body:"У покупателя вы увидите выручку, себестоимость и расходы на дорогу. На этом обучение кончается — дальше только свои решения." }
];

VT.HOUSE = {
  name:"Дом «Ярская дуга»",
  mark:"arc",
  motto:"Знать цену дороге"
};

VT.MAP = { w:240, d:170 };

/* Android WebView gets a lighter first paint so the APK actually opens. Desktop / screenshots stay full. */
VT.quality = (function () {
  const ua = navigator.userAgent || "";
  const headless = /HeadlessChrome/i.test(ua);
  const android = /Android/i.test(ua);
  const low = android && !headless;
  return {
    low: low,
    shadows: !low,
    dpr: low ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    antialias: !low,
    terrainW: low ? 96 : 200,
    terrainD: low ? 68 : 142,
    oakScale: low ? 0.42 : 1,
    pineScale: low ? 0.5 : 1,
    leafDetail: low ? 1 : 2,
    folkScale: low ? 0.55 : 1,
    bump: !low,
    realm: low ? 768 : 1536,
    anisotropy: low ? 4 : 16
  };
})();
