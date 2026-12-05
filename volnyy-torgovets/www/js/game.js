/* Вольный торговец — караван, бой, империя, сохранение */
window.VT = window.VT || {};

(function () {
  const SAVE_KEY = "volnyy-torgovets-save-v1";
  const FAST = /[?&]fast=1/.test(location.search);
  const SPEED = FAST ? 1.55 : 0.52; // ед/с пустой воз; ближайшие города ≈ 2–4 мин
  const TIME_SCALE = FAST ? 0.9 : 0.28;

  const Game = {
    S: null,
    stick: { x: 0, y: 0, active: false },
    world: null,
    renderer: null,
    meshes: { lead: null, trail: [], npcs: [], traders: [], people: [], combat: [], broken: [], signs: [], escorts: [], prisoners: [] },
    running: false,
    lastT: 0,
    destPath: null,
    destIndex: 0,
    talkCooldown: 0,
    fordFlags: {},
    tollFlags: {}
  };

  function toast(msg) {
    if (VT.UI && VT.UI.toast) VT.UI.toast(msg);
  }
  function rng() { return Math.random(); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hypot(x, z) { return Math.hypot(x, z); }
  function nodeAt(id) { return VT.NODES[id]; }
  function cityAt(x, z, r) {
    r = r || 14;
    for (const id of VT.CITY_IDS) {
      const c = VT.CITIES[id];
      if ((c.x - x) ** 2 + (c.z - z) ** 2 < r * r) return id;
    }
    return null;
  }
  function nearestNode(x, z) {
    if (Game.world && Game.world.nearestNode) return Game.world.nearestNode(x, z);
    let best = "khleb", bd = 1e9;
    for (const [id, n] of Object.entries(VT.NODES)) {
      const d = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  }
  function height(x, z) {
    return Game.world && Game.world.height ? Game.world.height(x, z) : 0;
  }
  function headingOf(dx, dz) { return Math.atan2(dx, dz); }

  function emptyCargo() {
    const o = {};
    for (const id of VT.GOOD_ORDER) o[id] = 0;
    return o;
  }
  function addCargo(bag, id, qty) {
    bag[id] = Math.max(0, (bag[id] || 0) + qty);
  }
  function cargoMass(bag) {
    let w = 0, b = 0;
    for (const id of VT.GOOD_ORDER) {
      const q = bag[id] || 0;
      if (q <= 0) continue;
      const g = VT.GOODS[id];
      w += q * g.w;
      b += q * g.bulk;
    }
    return { w, b };
  }
  function cargoList(bag) {
    const items = [];
    for (const id of VT.GOOD_ORDER) {
      const q = bag[id] || 0;
      if (q > 0.04) items.push({ id, qty: q, w: q * VT.GOODS[id].w });
    }
    return items;
  }
  function perishCargo(S, hours) {
    for (const id of VT.GOOD_ORDER) {
      const g = VT.GOODS[id];
      if (!g.perish) continue;
      const q = S.cargo[id] || 0;
      if (q <= 0) continue;
      const loss = q * g.perish * hours * (S.weather.rain > 0.4 && id === "fish" ? 1.6 : 1);
      if (loss > 0.05) {
        S.cargo[id] = Math.max(0, q - loss);
        if (id === "fish" && loss > 0.4) {
          S.knowledge.notes.unshift({ t: S.time, text: "Свежая рыба сдала в дороге. Соль или короткий плечо — иначе так и будет." });
        }
      }
    }
  }

  function defaultState() {
    const S = {
      gold: 56,
      time: 6.35 * 60,
      day: 1,
      weather: { rain: 0, name: "ясно" },
      x: 80.4, z: 17.6, heading: 0.15,
      hp: 24, maxHp: 24,
      wagons: 1,
      capW: 48, capB: 9,
      cargo: emptyCargo(),
      horses: 2,
      wheelBroken: 0,
      guards: [],
      traders: [],
      properties: [],
      mines: [],
      prisoners: [],
      reputation: { slavery: 0 },
      costs: { tolls: 0, fodder: 0, wages: 0, repairs: 0, ferry: 0 },
      trip: { fodder: 0, tolls: 0, wages: 0, repairs: 0, startGold: 56, buy: [] },
      lastSale: null,
      lastBuy: null,
      tutorial: { done: false, step: 0, waiting: null },
      dest: null,
      autopilot: false,
      paused: false,
      combat: null,
      aftermath: null,
      slowMo: 1,
      timeScale: TIME_SCALE,
      marketsOpen: true,
      talk: null,
      talkWho: null,
      knowledge: { prices: {}, hazards: {}, notes: [] },
      npcsSeeded: false,
      ferryClosed: false,
      smithSurge: 0,
      house: VT.HOUSE,
      version: 1
    };
    VT.Sim.init(S);
    return S;
  }

  function serial(S) {
    const copy = JSON.parse(JSON.stringify(S));
    copy.combat = null;
    copy.talk = null;
    return copy;
  }

  Game.hasSave = function () {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  };
  Game.saveNow = function () {
    if (!Game.S) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(serial(Game.S)));
    } catch (e) {}
  };
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const S = JSON.parse(raw);
      if (!S || S.gold == null) return null;
      S.cargo = Object.assign(emptyCargo(), S.cargo || {});
      VT.Sim.init(S);
      S.combat = null;
      S.talk = null;
      S.autopilot = false;
      S.slowMo = 1;
      return S;
    } catch (e) { return null; }
  }

  function rebuildWorldMeshes() {
    const W = Game.world;
    if (!W) return;
    const m = Game.meshes;
    if (m.lead && m.lead.parent) m.lead.parent.remove(m.lead);
    for (const w of m.trail) if (w.parent) w.parent.remove(w);
    for (const w of m.npcs) if (w.mesh && w.mesh.parent) w.mesh.parent.remove(w.mesh);
    for (const w of m.traders) if (w.mesh && w.mesh.parent) w.mesh.parent.remove(w.mesh);
    for (const w of (m.escorts || [])) if (w.parent) w.parent.remove(w);
    for (const w of (m.prisoners || [])) if (w.parent) w.parent.remove(w);
    m.trail = []; m.npcs = []; m.traders = []; m.escorts = []; m.prisoners = [];
    m.lead = W.spawnWagon(true);
    W.setCargoVisual(m.lead, Game.S.cargo);
    placeWagon(m.lead, Game.S.x, Game.S.z, Game.S.heading);
    if (Game.world.snapCam) Game.world.snapCam(Game.S.x, Game.S.z);
    for (let i = 1; i < Game.S.wagons; i++) {
      const w = W.spawnWagon(true);
      m.trail.push(w);
      placeWagon(w, Game.S.x, Game.S.z - i * 2.4, Game.S.heading);
    }
    spawnNpcs();
    syncTraderMeshes();
  }

  function placeWagon(mesh, x, z, heading) {
    if (!mesh) return;
    mesh.position.set(x, height(x, z), z);
    mesh.rotation.y = heading;
  }

  function spawnNpcs() {
    const routes = [
      ["salt", "port", { salt: 10 }],
      ["khleb", "vele", { grain: 12 }],
      ["forest", "forge", { charcoal: 8, timber: 6 }],
      ["mine", "forge", { ore: 7 }],
      ["forge", "khleb", { tools: 5, iron: 4 }],
      ["port", "vele", { fish: 6, salted_fish: 4 }],
      ["vele", "forest", { cloth: 5, tools: 3 }],
      ["salt", "khleb", { salt: 8 }],
      ["khleb", "forge", { grain: 10, fodder: 6 }],
      ["forest", "mine", { timber: 9 }]
    ];
    Game.npcList = [];
    for (let i = 0; i < routes.length; i++) {
      const r = routes[i];
      const a = VT.CITIES[r[0]], b = VT.CITIES[r[1]];
      const t = (i * 0.37) % 1;
      const npc = {
        id: "npc" + i,
        from: r[0], to: r[1],
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        heading: headingOf(b.x - a.x, b.z - a.z),
        cargo: Object.assign(emptyCargo(), r[2]),
        speed: 0.22 + rng() * 0.08,
        wait: 0,
        rumorCity: r[0],
        name: ["Возчик Фома", "Баба Луша", "Солевой обоз", "Угольный поезд", "Мулы с рудой", "Ткачи Велеграда", "Хлебный обоз", "Соль на юг", "Корм к плотине", "Крепёж в копи"][i]
      };
      const mesh = Game.world.spawnWagon(false);
      if (r[0] === "salt" || r[2].salt) {
        mesh.userData.tarp.material = mesh.userData.tarp.material.clone();
        mesh.userData.tarp.material.color = new THREE.Color("#f0ece4");
      }
      Game.world.setCargoVisual(mesh, npc.cargo);
      npc.mesh = mesh;
      Game.npcList.push(npc);
      Game.meshes.npcs.push(npc);
    }
  }

  function syncTraderMeshes() {
    const S = Game.S;
    for (const t of S.traders) {
      if (t.mesh && t.mesh.parent) continue;
      const mesh = Game.world.spawnWagon(true);
      t.mesh = mesh;
      Game.world.setCargoVisual(mesh, t.cargo || emptyCargo());
      placeWagon(mesh, t.x, t.z, t.heading || 0);
      Game.meshes.traders.push(t);
    }
  }

  Game.newGame = function (skipTutorial) {
    if (!Game.world) {
      Game._pendingStart = skipTutorial ? "skip" : "new";
      if (Game.bootEngine) Game.bootEngine();
      return;
    }
    Game.S = defaultState();
    const S = Game.S;
    S.tutorial.done = !!skipTutorial;
    S.tutorial.waiting = skipTutorial ? null : "price";
    Game.destPath = null;
    Game.autopilot = false;
    S.autopilot = false;
    S.dest = null;
    rebuildWorldMeshes();
    for (const g of VT.GOOD_ORDER) VT.Sim.notePrice(S, "khleb", g, "saw");
    S.knowledge.notes.unshift({
      t: S.time,
      text: "Утро в Хлебном Яру. Подержанная телега, пара лошадей и деньги на первую закупку. Весовая уже принимает зерно и лён."
    });
    Game.saveNow();
    if (skipTutorial) toast("Города открыты. Деньги, груз и дорога — вот и все замки.");
    else toast("Мешки грузят с крестьянских возов. У соседнего навеса — лён.");
  };

  Game.continueGame = function () {
    const S = loadSave();
    if (!S) { Game.newGame(true); return; }
    Game.S = S;
    Game.destPath = null;
    S.autopilot = false;
    rebuildWorldMeshes();
    toast("Путь продолжается с того места, где вы убрали телефон.");
  };

  Game.stopCaravan = function () {
    const S = Game.S; if (!S) return;
    S.autopilot = false;
    Game.destPath = null;
    Game.stick.active = false;
    Game.stick.x = 0; Game.stick.y = 0;
  };

  Game.closeTop = function () {
    if (Game.S && Game.S.talk) Game.S.talk = null;
    if (VT.UI && VT.UI.closePanels) VT.UI.closePanels();
    return true;
  };

  Game.requestAutopilot = function () {
    const S = Game.S; if (!S) return false;
    const dest = S.dest && (S.dest.id || S.dest);
    if (!dest) return false;
    const from = nearestNode(S.x, S.z);
    const path = buildPath(from, dest);
    if (!path || path.length < 2) {
      toast("Возница не видит пути.");
      return false;
    }
    Game.destPath = path;
    Game.destIndex = 0;
    S.autopilot = true;
    return true;
  };

  Game.setDestination = function (nodeId) {
    const S = Game.S; if (!S) return;
    if (!VT.NODES[nodeId]) return;
    S.dest = { id: nodeId, name: VT.NODES[nodeId].name };
    if (S.tutorial && !S.tutorial.done && S.tutorial.waiting === "map") {
      S.tutorial.waiting = "go";
    }
  };

  function edgePenalty(kind, toId, fromId) {
    const S = Game.S;
    let p = 1;
    if (kind === "ford" && S.knowledge.hazards[toId] && S.weather.rain > 0.25) p += 2.4;
    if (kind === "ford" && S.knowledge.hazards[fromId] && S.weather.rain > 0.25) p += 2.4;
    if (kind === "forest" && Game.S.wagons > 1) p += 0.5;
    if (kind === "meadow") {
      const load = cargoMass(S.cargo).w / Math.max(1, S.capW);
      if (load > 0.7) p += 1.6;
    }
    if ((toId === "ferry" || fromId === "ferry") && S.ferryClosed) p += 8;
    return p;
  }

  function buildPath(fromId, toId) {
    const adj = {};
    for (const id of Object.keys(VT.NODES)) adj[id] = [];
    for (const e of VT.EDGES) {
      const a = VT.NODES[e[0]], b = VT.NODES[e[1]];
      const dist = Math.hypot(a.x - b.x, a.z - b.z) * (e[3] || 1);
      adj[e[0]].push({ to: e[1], dist, kind: e[2] });
      adj[e[1]].push({ to: e[0], dist, kind: e[2] });
    }
    const dist = { [fromId]: 0 }, prev = {}, kindTo = {};
    const pq = [{ id: fromId, d: 0 }];
    const seen = new Set();
    while (pq.length) {
      pq.sort((a, b) => a.d - b.d);
      const cur = pq.shift();
      if (seen.has(cur.id)) continue;
      seen.add(cur.id);
      if (cur.id === toId) break;
      for (const n of adj[cur.id]) {
        const nd = cur.d + n.dist * edgePenalty(n.kind, n.to, cur.id);
        if (nd < (dist[n.to] == null ? 1e9 : dist[n.to])) {
          dist[n.to] = nd; prev[n.to] = cur.id; kindTo[n.to] = n.kind;
          pq.push({ id: n.to, d: nd });
        }
      }
    }
    if (dist[toId] == null) return null;
    const ids = [];
    let c = toId;
    while (c) { ids.push(c); c = prev[c]; }
    ids.reverse();
    const pts = [];
    for (let i = 0; i < ids.length; i++) {
      const n = VT.NODES[ids[i]];
      const kind = kindTo[ids[i]] || "tract";
      if (i > 0) {
        const p = VT.NODES[ids[i - 1]];
        const steps = Math.max(2, Math.ceil(Math.hypot(n.x - p.x, n.z - p.z) / 1.4));
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          pts.push({
            x: p.x + (n.x - p.x) * t,
            z: p.z + (n.z - p.z) * t,
            id: ids[i],
            kind,
            node: n
          });
        }
      } else {
        pts.push({ x: n.x, z: n.z, id: ids[i], kind, node: n });
      }
    }
    return pts;
  }

  /* ——— торговля ——— */
  Game.nearInfo = function () {
    const S = Game.S;
    if (!S) {
      return { city: null, node: null, canTrade: false, canHire: false, canTalk: false, talkWho: null, canProperty: false, canMine: false, onBridge: false, onFord: false, combat: false, placeName: "Дорога" };
    }
    const city = cityAt(S.x, S.z, 14);
    const nid = nearestNode(S.x, S.z);
    const node = VT.NODES[nid];
    const nd = node ? Math.hypot(node.x - S.x, node.z - S.z) : 99;
    const inCity = !!city;
    const atInn = node && node.t === "inn" && nd < 5;
    const npcNear = nearestNpc(5);
    const traderNear = nearestTrader(5);
    const canTalk = !!(npcNear || traderNear || (inCity && S.barges && S.barges.atPort && city === "port"));
    let talkWho = null;
    if (traderNear) talkWho = traderNear.name;
    else if (npcNear) talkWho = npcNear.name;
    else if (inCity && city === "port" && S.barges.atPort) talkWho = "Кормчий баржи";
    const onBridge = node && node.t === "bridge" && nd < 4;
    const onFord = node && node.t === "ford" && nd < 4;
    let placeName = "Дорога";
    if (inCity) placeName = VT.CITIES[city].name;
    else if (nd < 6 && node) placeName = node.name;
    else if (S.weather.rain > 0.5) placeName = "Мокрый тракт";
    return {
      city: city || null,
      node: nd < 8 ? nid : null,
      canTrade: inCity,
      canHire: atInn || (inCity && (city === "khleb" || city === "vele" || city === "forge" || city === "port")),
      canTalk,
      talkWho,
      canProperty: inCity,
      canMine: inCity && city === "mine" || (Math.hypot(196 - S.x, 138 - S.z) < 14),
      onBridge, onFord,
      combat: !!S.combat,
      placeName
    };
  };

  Game.tradeQuote = function (side, goodId, qty) {
    const S = Game.S;
    const info = Game.nearInfo();
    if (!S || !info.city || !VT.GOODS[goodId]) return { gold: 0, qty: 0, unit: 0 };
    qty = Math.max(0, Number(qty) || 0);
    if (side === "buy") {
      const r = VT.Sim.buyCost(S, info.city, goodId, qty);
      const unit = r.qty ? r.gold / r.qty : 0;
      return { gold: r.gold, qty: r.qty, unit };
    }
    const have = S.cargo[goodId] || 0;
    const q = Math.min(qty, have);
    const gold = VT.Sim.sellRevenue(S, info.city, goodId, q);
    return { gold, qty: q, unit: q ? gold / q : 0 };
  };

  Game.buy = function (goodId, qty) {
    const S = Game.S; if (!S) return;
    const info = Game.nearInfo();
    if (!info.canTrade) { toast("Дойдите до весовой."); return; }
    qty = Math.max(0.1, Number(qty) || 0);
    const mass = cargoMass(S.cargo);
    const g = VT.GOODS[goodId];
    const maxW = Math.max(0, (S.capW - mass.w) / g.w);
    const maxB = Math.max(0, (S.capB - mass.b) / g.bulk);
    qty = Math.min(qty, maxW, maxB);
    const r = VT.Sim.buyCost(S, info.city, goodId, qty);
    if (r.qty <= 0) { toast("На весовой этого почти не осталось."); return; }
    if (r.gold > S.gold) { toast("Не хватает монет. Оставьте на мост."); return; }
    VT.Sim.applyBuy(S, info.city, goodId, r.qty);
    S.gold -= r.gold;
    addCargo(S.cargo, goodId, r.qty);
    S.lastBuy = { good: goodId, qty: r.qty, gold: r.gold, city: info.city, unit: r.gold / r.qty };
    S.trip.buy.push(S.lastBuy);
    if (Game.meshes.lead) Game.world.setCargoVisual(Game.meshes.lead, S.cargo);
    if (S.tutorial && !S.tutorial.done) S.tutorial.waiting = S.tutorial.waiting === "price" || S.tutorial.waiting === "load" ? "map" : S.tutorial.waiting;
    toast("Положили в телегу: " + g.name + ", " + r.qty.toFixed(0) + " мер за " + r.gold + ".");
    VT.Audio.coins && VT.Audio.coins();
  };

  Game.sell = function (goodId, qty) {
    const S = Game.S; if (!S) return;
    const info = Game.nearInfo();
    if (!info.canTrade) { toast("Здесь некому считать товар."); return; }
    qty = Math.min(Math.max(0.1, Number(qty) || 0), S.cargo[goodId] || 0);
    if (qty <= 0) { toast("Этого в возу нет."); return; }
    const gold = VT.Sim.applySell(S, info.city, goodId, qty);
    S.gold += gold;
    addCargo(S.cargo, goodId, -qty);
    const basis = basisOf(S, goodId, qty);
    const road = (S.trip.fodder || 0) + (S.trip.tolls || 0) + (S.trip.wages || 0) + (S.trip.repairs || 0);
    S.lastSale = {
      good: goodId, qty, revenue: gold, cost: basis, road,
      profit: gold - basis - road, city: info.city
    };
    S.trip = { fodder: 0, tolls: 0, wages: 0, repairs: 0, startGold: S.gold, buy: [] };
    if (Game.meshes.lead) Game.world.setCargoVisual(Game.meshes.lead, S.cargo);
    if (S.tutorial && !S.tutorial.done) {
      S.tutorial.waiting = "sale";
      S.tutorial.done = true;
    }
    toast("Сдали «" + VT.GOODS[goodId].name + "». Выручка " + gold + ".");
    VT.Audio.coins && VT.Audio.coins();
  };

  function basisOf(S, good, qty) {
    const buys = (S.trip.buy || []).filter((b) => b.good === good);
    if (!buys.length) {
      const rec = S.knowledge.prices[S.lastBuy && S.lastBuy.city] && S.knowledge.prices[S.lastBuy.city][good];
      return Math.round((rec ? rec.p : 8) * qty);
    }
    const last = buys[buys.length - 1];
    return Math.round((last.unit || last.gold / last.qty) * qty);
  }

  Game.dumpCargo = function (goodId, qty) {
    const S = Game.S; if (!S) return;
    qty = Math.min(S.cargo[goodId] || 0, Math.max(0, Number(qty) || 0));
    addCargo(S.cargo, goodId, -qty);
    if (Game.meshes.lead) Game.world.setCargoVisual(Game.meshes.lead, S.cargo);
    toast("Сбросили с борта. Волки и бедные дворы разберутся.");
  };

  Game.cargoStats = function () {
    const S = Game.S;
    if (!S) return { weight: 0, bulk: 0, capW: 48, capB: 9, items: [] };
    const m = cargoMass(S.cargo);
    return { weight: m.w, bulk: m.b, capW: S.capW, capB: S.capB, items: cargoList(S.cargo) };
  };

  /* ——— найм и империя ——— */
  Game.hireGuard = function (id, mode) {
    const S = Game.S; if (!S) return;
    const def = VT.GUARDS.find((g) => g.id === id);
    if (!def) return;
    if (S.guards.some((g) => g.id === id)) { toast("Уже в обозе."); return; }
    const fee = mode === "retain" ? def.wage * 3 : def.wage;
    if (S.gold < fee) { toast("Нечем платить задаток."); return; }
    S.gold -= fee;
    S.costs.wages += fee;
    S.trip.wages += fee;
    S.guards.push({
      id: def.id, name: def.name, role: def.role, wage: def.wage,
      exp: def.exp, skill: def.skill, mode: mode || "trip", hp: 16 + def.exp
    });
    S.knowledge.notes.unshift({ t: S.time, text: def.name + " сел на воз. " + (mode === "retain" ? "На содержании." : "На этот рейс.") });
  };

  Game.fireGuard = function (id) {
    const S = Game.S; if (!S) return;
    S.guards = S.guards.filter((g) => g.id !== id);
  };

  Game.hireTrader = function (hireId) {
    const S = Game.S; if (!S) return;
    const def = VT.TRADER_HIRE.find((t) => t.id === hireId);
    if (!def) return;
    if (S.traders.some((t) => t.hireId === hireId || t.id === hireId)) return;
    if (S.gold < 80) { toast("Приказчику нужны оборотные — хотя бы 80 монет."); return; }
    const purse = Math.min(120, Math.floor(S.gold * 0.35));
    S.gold -= purse;
    const t = {
      id: hireId, hireId, name: def.name, wage: def.wage, skill: def.skill, caution: def.caution,
      gold: purse, cargo: emptyCargo(),
      x: S.x + 2, z: S.z + 2, heading: S.heading,
      orders: { from: "salt", to: "port", buyGood: "salt", sellGood: "salted_fish", budget: Math.floor(purse * 0.7), reserve: 18, escort: false, ifClosed: "wait" },
      path: null, pathI: 0, phase: "toBuy", report: "Принят в дом. Ждёт приказа.",
      at: null
    };
    S.traders.push(t);
    syncTraderMeshes();
  };

  Game.setTraderOrders = function (traderId, orders) {
    const S = Game.S; if (!S) return;
    const t = S.traders.find((x) => x.id === traderId || x.hireId === traderId);
    if (!t) return;
    t.orders = Object.assign({}, t.orders, orders);
    t.phase = "toBuy";
    t.path = null;
    t.report = "Принял приказ: " + (VT.GOODS[t.orders.buyGood] || {}).name + " из " + (VT.CITIES[t.orders.from] || {}).name + " в " + (VT.CITIES[t.orders.to] || {}).name + ".";
  };

  Game.buyProperty = function (cityId, kind) {
    const S = Game.S; if (!S) return;
    const def = VT.PROPERTIES[kind];
    const city = VT.CITIES[cityId];
    if (!def || !city) return;
    if (S.properties.some((p) => p.city === cityId && p.kind === kind)) { toast("Уже ваше."); return; }
    if (city.slavery === "forbid" && S.reputation.slavery > 0) {
      toast("Дума отказала: на вашем знамени видели невольничий воз.");
      return;
    }
    if (S.cities[cityId] && S.cities[cityId].slaveBan) {
      toast("Писец закрыл книгу. Этому дому ряды не сдадут.");
      return;
    }
    if (S.gold < def.price) { toast("Казна не тянет этот двор."); return; }
    S.gold -= def.price;
    const p = {
      id: kind + "-" + cityId + "-" + Date.now().toString(36),
      kind, city: cityId, gold: 0, stock: emptyCargo(), prices: {}, soldToday: 0
    };
    S.properties.push(p);
    if (kind === "yard") {
      S.wagons = Math.max(S.wagons, 2);
      S.capW = 48 + (S.wagons - 1) * 40;
      S.capB = 9 + (S.wagons - 1) * 8;
      rebuildWorldMeshes();
    }
    S.knowledge.notes.unshift({ t: S.time, text: "Купили «" + def.name + "» в " + city.name + "." });
    toast(def.name + " записана на дом.");
  };

  Game.buyMine = function (mineId) {
    const S = Game.S; if (!S) return;
    const def = VT.MINES_FOR_SALE.find((m) => m.id === mineId);
    if (!def) return;
    if (S.mines.some((m) => m.id === mineId)) return;
    if (S.gold < def.price) { toast("Жила стоит больше, чем есть в ларце."); return; }
    S.gold -= def.price;
    S.mines.push({
      id: def.id, name: def.name, x: def.x, z: def.z,
      yield: def.yield, timberPerDay: def.timberPerDay, storage: def.storage,
      ore: 6, timber: 8, tools: 4, provisions: 6,
      free: 6, slaves: 0, overseers: 1, unrest: 0, wagesDue: 0, lastYield: 0
    });
    S.knowledge.notes.unshift({ t: S.time, text: "Копи «" + def.name + "» ваши. Руда лежит у штрека, пока её не вывезут." });
  };

  Game.collectShopGold = function (propId) {
    const S = Game.S; if (!S) return;
    const p = S.properties.find((x) => x.id === propId);
    if (!p) return;
    S.gold += Math.floor(p.gold || 0);
    p.gold = 0;
  };

  Game.stockProperty = function (propId, goodId, qty) {
    const S = Game.S; if (!S) return;
    const p = S.properties.find((x) => x.id === propId);
    if (!p) return;
    qty = Math.min(qty, S.cargo[goodId] || 0);
    addCargo(S.cargo, goodId, -qty);
    p.stock[goodId] = (p.stock[goodId] || 0) + qty;
    if (Game.meshes.lead) Game.world.setCargoVisual(Game.meshes.lead, S.cargo);
  };

  Game.setShopPrice = function (propId, goodId, price) {
    const S = Game.S; if (!S) return;
    const p = S.properties.find((x) => x.id === propId);
    if (!p) return;
    p.prices = p.prices || {};
    p.prices[goodId] = Math.max(1, Number(price) || 1);
  };

  Game.supplyMine = function (mineId, goodId, qty) {
    const S = Game.S; if (!S) return;
    const m = S.mines.find((x) => x.id === mineId);
    if (!m) return;
    qty = Math.min(qty, S.cargo[goodId] || 0);
    addCargo(S.cargo, goodId, -qty);
    if (goodId === "timber") m.timber += qty;
    else if (goodId === "tools") m.tools += qty;
    else if (goodId === "provisions") m.provisions += qty;
    else if (goodId === "fodder") m.provisions += qty * 0.6;
    if (Game.meshes.lead) Game.world.setCargoVisual(Game.meshes.lead, S.cargo);
  };

  Game.payMineWages = function (mineId) {
    const S = Game.S; if (!S) return;
    const m = S.mines.find((x) => x.id === mineId);
    if (!m) return;
    const due = Math.ceil(m.wagesDue || 0);
    if (S.gold < due) { toast("Нечем платить горнякам. Они уже поглядывают на ворота."); return; }
    S.gold -= due;
    m.wagesDue = 0;
    S.costs.wages += due;
  };

  Game.assignPrisoner = function (action, mineId) {
    const S = Game.S; if (!S) return;
    const n = S.prisoners.length;
    if (!n) return;
    if (action === "release") {
      S.knowledge.notes.unshift({ t: S.time, text: "Отпустили пленных. Дорога это видела." });
      S.prisoners = [];
    } else if (action === "city") {
      const city = Game.nearInfo().city;
      const reward = n * 14;
      S.gold += reward;
      S.knowledge.notes.unshift({ t: S.time, text: "Сдали " + n + " пленных страже" + (city ? " " + VT.CITIES[city].name : "") + ". +" + reward + " монет." });
      S.prisoners = [];
    } else if (action === "mine") {
      const m = S.mines.find((x) => x.id === mineId) || S.mines[0];
      if (!m) { toast("Своих копей нет — гнать некуда."); return; }
      m.slaves += n;
      m.overseers = Math.max(1, m.overseers || 1);
      S.reputation.slavery = (S.reputation.slavery || 0) + n;
      for (const id of VT.CITY_IDS) {
        if (VT.CITIES[id].slavery === "forbid") S.cities[id].slaveBan = true;
      }
      S.knowledge.notes.unshift({ t: S.time, text: "Пленных погнали на копи «" + m.name + "». Хлебный Яр, Пристань и Велеград закроют лавки." });
      S.prisoners = [];
    }
    S.aftermath = S.aftermath || {};
    S.aftermath.prisoners = 0;
  };

  Game.talkOption = function (key) {
    const S = Game.S; if (!S) return;
    const npc = nearestNpc(6);
    const trader = nearestTrader(6);
    if (key === "greet" || key === "rumor") {
      if (trader) {
        S.talk = {
          who: trader.name,
          text: trader.report || "Веду ваш груз. Если дадите запасное колесо — не встану у брода.",
          options: [
            { key: "wheel", label: "Передать запасное колесо" },
            { key: "take", label: "Забрать дорогой груз в свою телегу" },
            { key: "together", label: "Пройти опасный участок вместе" }
          ]
        };
        return;
      }
      if (npc) {
        rummagePrices(npc.rumorCity, "driver");
        const rec = samplePrice(npc.rumorCity);
        S.talk = {
          who: npc.name,
          text: rec
            ? ("С " + VT.CITIES[npc.rumorCity].name + " еду. " + rec)
            : "Тракт тих. Если обычно оживлённый участок опустел — придержите обоз.",
          options: [{ key: "bye", label: "Благодарить и не держать" }]
        };
        return;
      }
      const info = Game.nearInfo();
      if (info.city === "port" && S.barges.atPort) {
        rummagePrices("port", "saw");
        S.talk = {
          who: "Кормчий баржи",
          text: "Сгружаем сейчас. Соль дворам нужна вдвое против вчера. Кто привёз четыре телеги сразу — первую купят дорого, остальное уже по остатку.",
          options: [{ key: "bye", label: "Отойти от крана" }]
        };
        return;
      }
    }
    if (key === "wheel" && trader) {
      if (S.gold < 8) { toast("Нет даже обода."); return; }
      S.gold -= 8;
      trader.wheelOk = true;
      trader.report = "Принял колесо. Брод после дождя обойду.";
      S.talk = { who: trader.name, text: "Поставлю у брода, не в грязи. Спасибо, хозяин.", options: [{ key: "bye", label: "Ступай" }] };
      return;
    }
    if (key === "take" && trader) {
      let moved = 0;
      for (const id of VT.GOOD_ORDER) {
        const q = trader.cargo[id] || 0;
        if (q <= 0) continue;
        const g = VT.GOODS[id];
        const mass = cargoMass(S.cargo);
        const can = Math.min(q, (S.capW - mass.w) / g.w, (S.capB - mass.b) / g.bulk);
        if (can > 0.2) {
          addCargo(S.cargo, id, can);
          addCargo(trader.cargo, id, -can);
          moved += can;
        }
      }
      if (Game.meshes.lead) Game.world.setCargoVisual(Game.meshes.lead, S.cargo);
      if (trader.mesh) Game.world.setCargoVisual(trader.mesh, trader.cargo);
      S.talk = { who: trader.name, text: moved ? "Перегрузили. Мне легче, вам — товар." : "Некуда класть: ваш воз полон.", options: [{ key: "bye", label: "Ладно" }] };
      return;
    }
    if (key === "together" && trader) {
      S.escortUntil = S.time + 8;
      S.talk = { who: trader.name, text: "Пойду у вашего борта. Если заслон выйдет — увидит два обоза под одним знаком.", options: [{ key: "bye", label: "Держать строй" }] };
      return;
    }
    S.talk = null;
  };

  function rummagePrices(cityId, source) {
    const S = Game.S;
    for (const g of VT.GOOD_ORDER) {
      if (Math.random() < 0.45) VT.Sim.notePrice(S, cityId, g, source);
    }
  }
  function samplePrice(cityId) {
    const S = Game.S;
    const bag = S.knowledge.prices[cityId] || {};
    const ids = Object.keys(bag);
    if (!ids.length) return "";
    const g = ids[(Math.random() * ids.length) | 0];
    return VT.GOODS[g].name + " там около " + Math.round(bag[g].p) + " за меру — " + VT.Sim.freshness(S, bag[g]).label + ".";
  }

  Game.combatOrder = function (order) {
    const S = Game.S; if (!S) return;
    if (order === "slow") {
      S.slowMo = S.slowMo < 0.9 ? 1 : 0.28;
      return;
    }
    if (S.combat) S.combat.order = order;
  };

  Game.mapData = function () {
    const S = Game.S;
    if (!S) return { nodes: VT.NODES, player: { x: 86, z: 26 }, traders: [], hazards: {}, dest: null };
    return {
      nodes: VT.NODES,
      player: { x: S.x, z: S.z },
      traders: S.traders.map((t) => ({ id: t.id, x: t.x, z: t.z, name: t.name })),
      hazards: S.knowledge.hazards,
      dest: S.dest
    };
  };

  Game.bookData = function () {
    const S = Game.S;
    if (!S) return { prices: {}, notes: [], traders: [], properties: [], mines: [], reputation: {}, costs: {} };
    return {
      prices: S.knowledge.prices,
      notes: S.knowledge.notes,
      traders: S.traders,
      properties: S.properties,
      mines: S.mines.map((m) => Object.assign({}, m, {
        timberDays: m.timberPerDay ? (m.timber / m.timberPerDay) : 0,
        net: (m.lastYield || 0) * 10 - (m.free || 0) * 1.4
      })),
      reputation: S.reputation,
      costs: S.costs
    };
  };

  function nearestNpc(r) {
    let best = null, bd = r * r;
    for (const n of (Game.npcList || [])) {
      const d = (n.x - Game.S.x) ** 2 + (n.z - Game.S.z) ** 2;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  function nearestTrader(r) {
    let best = null, bd = r * r;
    for (const n of Game.S.traders) {
      const d = (n.x - Game.S.x) ** 2 + (n.z - Game.S.z) ** 2;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  /* ——— движение ——— */
  function loadFrac(S) {
    const m = cargoMass(S.cargo);
    return clamp(Math.max(m.w / S.capW, m.b / S.capB), 0, 1.2);
  }

  function roadKindAt(S) {
    const nid = nearestNode(S.x, S.z);
    const n = VT.NODES[nid];
    const d = Math.hypot(n.x - S.x, n.z - S.z);
    if (d < 5) return n.t;
    return "tract";
  }

  function movePlayer(dt) {
    const S = Game.S;
    if (S.combat) return;
    const lf = loadFrac(S);
    const slope = height(S.x, S.z);
    let spd = SPEED * (1 - lf * 0.48) * (S.wheelBroken ? 0.55 : 1);
    if (slope > 1.4) spd *= 0.72;
    const kind = roadKindAt(S);
    if (kind === "forest") spd *= S.wagons > 1 ? 0.62 : 0.8;
    if (kind === "meadow") spd *= lf > 0.75 ? 0.45 : 0.85;
    if (kind === "pass") spd *= 0.7;
    if (kind === "ford" && S.weather.rain > 0.4) spd *= 0.55;
    if (S.prisoners.length) spd *= 0.9;

    let vx = 0, vz = 0;
    if (Game.stick.active && (Math.abs(Game.stick.x) > 0.08 || Math.abs(Game.stick.y) > 0.08)) {
      S.autopilot = false;
      vx = Game.stick.x;
      vz = -Game.stick.y;
      const len = Math.hypot(vx, vz) || 1;
      vx /= len; vz /= len;
    } else if (S.autopilot && Game.destPath) {
      const p = Game.destPath[Game.destIndex] || Game.destPath[Game.destPath.length - 1];
      vx = p.x - S.x; vz = p.z - S.z;
      const d = Math.hypot(vx, vz);
      if (d < 1.3) {
        Game.destIndex++;
        if (Game.destIndex >= Game.destPath.length) {
          S.autopilot = false;
          Game.destPath = null;
          toast("Прибыли. Возница ждёт вашего слова.");
          return;
        }
      } else {
        vx /= d; vz /= d;
      }
      const nxt = Game.destPath[Game.destIndex];
      if (nxt && shouldHalt(nxt, S)) {
        S.autopilot = false;
        toast("Возница стал: впереди нельзя проехать без вас.");
        return;
      }
    } else {
      return;
    }
    const turn = 1.6 - lf * 0.7;
    const want = headingOf(vx, vz);
    let dh = wrapAngle(want - S.heading);
    S.heading += clamp(dh, -turn * dt, turn * dt);
    const step = spd * dt;
    S.x += Math.sin(S.heading) * step;
    S.z += Math.cos(S.heading) * step;
    S.x = clamp(S.x, 4, VT.MAP.w - 4);
    S.z = clamp(S.z, 4, VT.MAP.d - 4);
    if (Game.meshes.lead) {
      placeWagon(Game.meshes.lead, S.x, S.z, S.heading);
      spinWheels(Game.meshes.lead, step);
    }
    followTrail(dt, step);
    onTraverse(S, kind, dt);
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
  function spinWheels(mesh, step) {
    if (!mesh.userData.wheels) return;
    const a = step / 0.38;
    for (const w of mesh.userData.wheels) w.rotation.x += a;
  }
  function followTrail(dt, step) {
    const S = Game.S;
    let lx = S.x, lz = S.z, lh = S.heading;
    for (let i = 0; i < Game.meshes.trail.length; i++) {
      const w = Game.meshes.trail[i];
      const gap = 2.35;
      const dx = lx - w.position.x, dz = lz - w.position.z;
      const d = Math.hypot(dx, dz);
      if (d > gap) {
        const h = headingOf(dx, dz);
        w.position.x += Math.sin(h) * Math.min(d - gap, step * 1.1);
        w.position.z += Math.cos(h) * Math.min(d - gap, step * 1.1);
        w.rotation.y = h;
        w.position.y = height(w.position.x, w.position.z);
        spinWheels(w, step);
      }
      lx = w.position.x; lz = w.position.z; lh = w.rotation.y;
    }
  }

  function shouldHalt(pt, S) {
    if (!pt) return false;
    if (pt.id === "ferry" && S.ferryClosed) return true;
    const bkey = pt.node && pt.node.bandits;
    if (bkey) {
      const b = S.bandits[bkey];
      if (b && b.hp > 12 && b.cool <= 0) return true;
    }
    return false;
  }

  function onTraverse(S, kind, dt) {
    const nid = nearestNode(S.x, S.z);
    const n = VT.NODES[nid];
    const d = Math.hypot(n.x - S.x, n.z - S.z);
    if (d > 3.6) return;
    if (n.t === "bridge" && !Game.tollFlags[nid + S.day]) {
      const toll = n.toll || 8;
      if (S.gold < toll) {
        toast("На мосту требуют " + toll + ". Монет нет — ищите брод.");
        S.x -= Math.sin(S.heading) * 2;
        S.z -= Math.cos(S.heading) * 2;
        S.autopilot = false;
        return;
      }
      S.gold -= toll;
      S.costs.tolls += toll;
      S.trip.tolls += toll;
      Game.tollFlags[nid + S.day] = 1;
      toast("Пошлина " + toll + ". Стуки колёс сменились — под вами настил моста.");
    }
    if (n.t === "ferry" && !Game.tollFlags[nid + S.day]) {
      if (S.ferryClosed) {
        toast("Паром не ходит. Возница не сунется в дырявую баржу.");
        S.autopilot = false;
        return;
      }
      const fee = 6;
      if (S.gold >= fee) {
        S.gold -= fee; S.costs.ferry += fee; S.trip.tolls += fee;
        Game.tollFlags[nid + S.day] = 1;
        toast("Паром скрипит воротом. Вода близко — слышно без глаз.");
      }
    }
    if (n.t === "ford") {
      const key = nid + "|" + S.day;
      if (!Game.fordFlags[key]) {
        Game.fordFlags[key] = 1;
        const lf = loadFrac(S);
        const risky = S.weather.rain > 0.32 && lf > 0.5;
        if (risky && (nid === "ford_khleb" || rng() < 0.35)) {
          S.wheelBroken = 1;
          S.smithSurge = 1;
          S.knowledge.hazards[nid] = { known: true, t: S.time, note: n.note || "После дождя здесь легко сорвать колесо тяжёлому возу." };
          S.knowledge.notes.unshift({ t: S.time, text: "У " + n.name + " сорвало колесо. Запомните брод: тяжёлый обоз после дождя лучше вести на мост." });
          toast("Колесо ушло в грязь. Этот брод вы уже не забудете.");
        }
      }
    }
    if (n.t === "inn" && S.wheelBroken) {
      const price = S.smithSurge ? 22 : 12;
      if (S.gold >= price && !Game.tollFlags["fix" + nid + S.day]) {
        /* предлагаем через тост — чиним автоматически если деньги есть и стоим */
        S.gold -= price;
        S.costs.repairs += price;
        S.trip.repairs += price;
        S.wheelBroken = 0;
        Game.tollFlags["fix" + nid + S.day] = 1;
        toast("Кузнец на «" + n.name + "» поставил колесо за " + price + "." + (S.smithSurge ? " Сегодня все чинят ободья — дороже." : ""));
      }
    }
    if (n.t === "camp") maybeAmbush(n);
    if (n.t === "city" || (n.city && d < 8)) {
      const cid = n.city || nid;
      if (VT.CITIES[cid]) {
        for (const g of VT.GOOD_ORDER) {
          if (rng() < 0.2) VT.Sim.notePrice(S, cid, g, "saw");
        }
      }
    }
  }

  /* ——— разбой ——— */
  function scoutBonus() {
    return Game.S.guards.some((g) => g.role === "scout") ? 1 : 0;
  }
  function maybeAmbush(node) {
    const S = Game.S;
    if (S.combat) return;
    const key = node.bandits;
    const b = S.bandits[key];
    if (!b || b.hp < 10 || b.cool > 0) return;
    if (S.time < (S._nextAmbush || 0)) return;
    const valuables = cargoMass(S.cargo).w;
    if (valuables < 8 && S.gold < 40) return;
    if (scoutBonus() && rng() < 0.7) {
      toast("Дозорный: дым и свежие следы. Шайка «" + b.name + "» впереди. Можно дать крюк.");
      S._nextAmbush = S.time + 4;
      S.knowledge.notes.unshift({ t: S.time, text: "Дозор заметил «" + b.name + "» у " + node.name + "." });
      S.autopilot = false;
      return;
    }
    startCombat(key, node);
  }

  function startCombat(key, node) {
    const S = Game.S;
    const b = S.bandits[key];
    S.autopilot = false;
    Game.stick.active = false;
    const nBand = b.size;
    const demandGood = pickDemand(S, b.want);
    S.combat = {
      key, order: "hold", t: 0,
      demand: demandGood,
      bandits: [],
      won: null
    };
    const W = Game.world;
    Game.meshes.combat.forEach((m) => m.parent && m.parent.remove(m));
    Game.meshes.combat = [];
    S.playerFight = { x: S.x + 0.8, z: S.z + 0.4, hp: S.hp };
    const pc = W.makePerson("hero");
    pc.position.set(S.playerFight.x, height(S.x, S.z), S.playerFight.z);
    W.dyn.add(pc);
    Game.meshes.combat.push(pc);
    S._pmesh = pc;
    S.guards.forEach((g, i) => {
      const kind = g.role === "shield" ? "shield" : g.role === "horse" ? "rider" : "scout";
      const m = g.role === "horse" ? W.makeMounted("rider") : W.makePerson(kind);
      g.x = S.x - 0.6 * i; g.z = S.z - 1.2; g.hp = g.hp || 16;
      m.position.set(g.x, height(g.x, g.z), g.z);
      W.dyn.add(m);
      g._mesh = m;
      Game.meshes.combat.push(m);
    });
    for (let i = 0; i < nBand; i++) {
      const bx = node.x + (i - nBand / 2) * 1.15, bz = node.z + 2.2;
      const m = W.makePerson("bandit", { seed: 11 + i });
      m.position.set(bx, height(bx, bz), bz);
      W.dyn.add(m);
      Game.meshes.combat.push(m);
      S.combat.bandits.push({ x: bx, z: bz, hp: 8 + b.hp / nBand, mesh: m, state: "approach" });
    }
    S.slowMo = 0.35;
    if (VT.UI && VT.UI.showCombat) VT.UI.showCombat();
    const gcount = S.guards.length;
    if (gcount + 1 >= nBand && demandGood) {
      toast("Шайка орёт: один тюк «" + VT.GOODS[demandGood].name + "» — и путь открыт. Или бой.");
    } else {
      toast("«" + b.name + "» режет дорогу. Заднюю телегу попробуют отрезать.");
    }
  }

  function pickDemand(S, want) {
    if ((S.cargo[want] || 0) > 1) return want;
    const items = cargoList(S.cargo);
    return items.length ? items[0].id : null;
  }

  function updateCombat(dt) {
    const S = Game.S;
    const W = Game.world;
    const C = S.combat;
    if (!C) return;
    const tdt = dt * (S.slowMo || 1);
    C.t += tdt;
    const pf = S.playerFight;
    if (Game.stick.active) {
      pf.x += Game.stick.x * 3.2 * tdt;
      pf.z += -Game.stick.y * 3.2 * tdt;
    }
    if (S._pmesh) {
      S._pmesh.position.set(pf.x, height(pf.x, pf.z), pf.z);
      if (W.animatePerson) W.animatePerson(S._pmesh, C.t * 4, Game.stick.active);
    }
    const order = C.order || "hold";
    S.guards.forEach((g, i) => {
      let tx = S.x, tz = S.z;
      if (order === "cover") { tx = S.x + Math.sin(S.heading) * 1.4; tz = S.z + Math.cos(S.heading) * 1.4; }
      else if (order === "hold") { tx = S.x - Math.sin(S.heading) * (0.8 + i); tz = S.z - Math.cos(S.heading) * (0.8 + i); }
      else if (order === "retreat") { tx = S.x - Math.sin(S.heading) * 3; tz = S.z - Math.cos(S.heading) * 3; }
      g.x += (tx - g.x) * 2.2 * tdt;
      g.z += (tz - g.z) * 2.2 * tdt;
      if (g._mesh) {
        g._mesh.position.set(g.x, height(g.x, g.z), g.z);
        g._mesh.rotation.y = Math.atan2(tx - g.x, tz - g.z);
        if (W.animatePerson && !g._mesh.userData.mounted) W.animatePerson(g._mesh, C.t * 4, true);
      }
    });
    if (order === "retreat") {
      S.x -= Math.sin(S.heading) * 0.7 * tdt;
      S.z -= Math.cos(S.heading) * 0.7 * tdt;
      if (Game.meshes.lead) placeWagon(Game.meshes.lead, S.x, S.z, S.heading);
    }
    let alive = 0;
    for (const bd of C.bandits) {
      if (bd.hp <= 0) { if (bd.mesh) bd.mesh.visible = false; continue; }
      alive++;
      const target = order === "cover" ? { x: S.x, z: S.z } : { x: pf.x, z: pf.z };
      if (order === "hold") {
        /* лезут к задней телеге */
        target.x = S.x - Math.sin(S.heading) * 2.6;
        target.z = S.z - Math.cos(S.heading) * 2.6;
      }
      const dx = target.x - bd.x, dz = target.z - bd.z;
      const d = Math.hypot(dx, dz) || 1;
      bd.x += (dx / d) * 1.6 * tdt;
      bd.z += (dz / d) * 1.6 * tdt;
      if (bd.mesh) {
        bd.mesh.position.set(bd.x, height(bd.x, bd.z), bd.z);
        bd.mesh.rotation.y = Math.atan2(dx, dz);
        if (W.animatePerson) W.animatePerson(bd.mesh, C.t * 5 + bd.x, true);
      }
      const hitP = Math.hypot(bd.x - pf.x, bd.z - pf.z);
      if (hitP < 0.7) {
        pf.hp -= 6 * tdt;
        S.hp = pf.hp;
        if (Math.random() < 0.04) VT.Audio.hit && VT.Audio.hit();
      }
      if (hitP < 0.85 && Game.stick.active) {
        bd.hp -= (8 + S.guards.length) * tdt;
      }
      for (const g of S.guards) {
        if (Math.hypot(g.x - bd.x, g.z - bd.z) < 0.75) {
          const atk = g.role === "shield" ? 7 : g.role === "horse" ? 6 : 4;
          bd.hp -= atk * tdt;
          g.hp -= 3 * tdt;
        }
      }
    }
    const band = S.bandits[C.key];
    const threat = S.guards.length + (order === "cover" ? 1 : 0) + (S.escortUntil > S.time ? 1 : 0);
    if (C.t > 2.5 && threat >= band.size && alive <= Math.ceil(band.size * 0.4) && rng() < 0.02) {
      endCombat("flee");
      return;
    }
    if (alive <= 0) { endCombat("win"); return; }
    if (pf.hp <= 0) { endCombat("lose"); return; }
    if (C.t > 48) { endCombat("flee"); return; }
  }

  function endCombat(result) {
    const S = Game.S;
    const C = S.combat;
    const band = S.bandits[C.key];
    Game.meshes.combat.forEach((m) => m.parent && m.parent.remove(m));
    Game.meshes.combat = [];
    S._pmesh = null;
    S.guards.forEach((g) => { g._mesh = null; });
    S.combat = null;
    S.slowMo = 1;
    if (VT.UI && VT.UI.hideCombat) VT.UI.hideCombat();
    S.hp = Math.max(4, S.playerFight ? S.playerFight.hp : S.hp);
    if (result === "win") {
      band.hp = 0; band.cool = 40;
      const pris = 1 + ((Math.random() * Math.min(3, band.size - 1)) | 0);
      for (let i = 0; i < pris; i++) S.prisoners.push({ id: "p" + S.time + i, from: C.key });
      const lootGold = 12 + ((Math.random() * 20) | 0);
      S.gold += lootGold;
      S.aftermath = {
        won: true,
        title: "Шайка разбита",
        body: "Дорога на время станет спокойнее. Пленные занимают места в обозе и требуют конвоя — решите, что с ними делать, до следующего города.",
        gold: lootGold,
        prisoners: pris
      };
      S.knowledge.notes.unshift({ t: S.time, text: "Разбили «" + band.name + "». Тракт тих, пока они не соберутся." });
      if (VT.UI) VT.UI.openPanel("combat");
    } else if (result === "flee") {
      band.hp *= 0.5; band.cool = 18;
      S.aftermath = { won: true, title: "Шайка отступила", body: "Не добили — но обоз цел. Иногда это и есть победа.", gold: 0, prisoners: 0 };
      toast("Разбойники отступили в кусты.");
    } else {
      const items = cargoList(S.cargo);
      let losses = "Забрали часть клади и серебра.";
      if (items.length) {
        const it = items[(Math.random() * items.length) | 0];
        const take = Math.min(it.qty, Math.max(2, it.qty * 0.5));
        addCargo(S.cargo, it.id, -take);
        losses = "Сняли с воза «" + VT.GOODS[it.id].name + "», " + take.toFixed(0) + " мер.";
      }
      const gTake = Math.min(S.gold, 20 + ((Math.random() * 30) | 0));
      S.gold -= gTake;
      if (S.wagons > 1 && rng() < 0.4) {
        S.wagons -= 1;
        S.capW = 48 + (S.wagons - 1) * 40;
        S.capB = 9 + (S.wagons - 1) * 8;
        losses += " Заднюю телегу отрезали.";
        rebuildWorldMeshes();
      } else if (Game.meshes.lead) Game.world.setCargoVisual(Game.meshes.lead, S.cargo);
      band.cool = 12;
      S.hp = 8;
      S.aftermath = {
        won: false,
        title: "Обоз устоял не весь",
        body: "Лавки и склады в других городах ваши. Можно договориться с попутным купцом и везти несколько своих тюков за долю — пока не соберёте новый воз.",
        losses,
        gold: 0,
        prisoners: 0
      };
      if (VT.UI) VT.UI.openPanel("combat");
    }
    Game.saveNow();
  }

  /* ——— НПС и приказчики ——— */
  function updateNpcs(dt) {
    const S = Game.S;
    for (const n of (Game.npcList || [])) {
      if (n.wait > 0) { n.wait -= dt; continue; }
      const dest = VT.CITIES[n.to];
      const dx = dest.x - n.x, dz = dest.z - n.z;
      const d = Math.hypot(dx, dz);
      if (d < 3) {
        rummagePrices(n.to, "driver");
        const tmp = n.from; n.from = n.to; n.to = tmp;
        n.wait = 8 + rng() * 14;
        continue;
      }
      n.heading = headingOf(dx, dz);
      n.x += Math.sin(n.heading) * n.speed * dt;
      n.z += Math.cos(n.heading) * n.speed * dt;
      if (n.mesh) {
        placeWagon(n.mesh, n.x, n.z, n.heading);
        spinWheels(n.mesh, n.speed * dt);
      }
    }
    /* рассказ дороги */
    S._storyT = (S._storyT || 0) + dt;
    if (S._storyT > 22) {
      S._storyT = 0;
      const npc = nearestNpc(14);
      if (npc && (npc.cargo.salt || 0) > 4 && rng() < 0.5) {
        toast("Встречный обоз с белыми следами на тентах — из Солеварска.");
      } else if (S.smithSurge && rng() < 0.4) {
        toast("У обочины телеги со снятыми колёсами. Кузнец на ближайшем дворе сегодня дороже.");
      } else if (emptyRoadDanger(S)) {
        toast("Оживлённый участок опустел, встречный гонит лошадей. Стоит придержать обоз.");
      }
    }
  }

  function emptyRoadDanger(S) {
    for (const k of Object.keys(S.bandits)) {
      const b = S.bandits[k];
      if (b.cool <= 0 && b.hp > 20) {
        const camp = VT.NODES[b.camp];
        if (camp && Math.hypot(camp.x - S.x, camp.z - S.z) < 28) return true;
      }
    }
    return false;
  }

  function updateHired(dt) {
    const S = Game.S;
    for (const t of S.traders) {
      t._wageAcc = (t._wageAcc || 0) + dt * S.timeScale / 60;
      if (t._wageAcc > 0.2) {
        const pay = t.wage * t._wageAcc;
        if (t.gold >= pay) t.gold -= pay;
        else if (S.gold >= pay) { S.gold -= pay; S.costs.wages += pay; }
        t._wageAcc = 0;
      }
      const o = t.orders || {};
      if (!o.from || !o.to) continue;
      if (!t.path) {
        const goal = t.phase === "toSell" ? o.to : o.from;
        const from = nearestNode(t.x, t.z);
        t.path = buildPath(from, goal) || [];
        t.pathI = 0;
      }
      if (!t.path.length) continue;
      const p = t.path[Math.min(t.pathI, t.path.length - 1)];
      const dx = p.x - t.x, dz = p.z - t.z;
      const d = Math.hypot(dx, dz);
      const spd = 0.28 * (t.caution > 0.7 ? 0.85 : 1);
      if (d < 1.2) {
        t.pathI++;
        if (t.pathI >= t.path.length) arriveTrader(t);
      } else {
        t.heading = headingOf(dx, dz);
        t.x += Math.sin(t.heading) * spd * dt;
        t.z += Math.cos(t.heading) * spd * dt;
      }
      if (t.mesh) {
        placeWagon(t.mesh, t.x, t.z, t.heading);
        spinWheels(t.mesh, spd * dt);
      }
    }
  }

  function arriveTrader(t) {
    const S = Game.S;
    const o = t.orders;
    const city = cityAt(t.x, t.z, 12) || (t.phase === "toSell" ? o.to : o.from);
    t.at = city;
    t.path = null;
    if (!VT.CITIES[city]) return;
    if (t.phase !== "toSell") {
      const budget = Math.min(o.budget || t.gold, Math.max(0, t.gold - (o.reserve || 0)));
      const r = VT.Sim.buyCost(S, city, o.buyGood, 40);
      if (r.qty <= 0 || budget < 8) {
        if (o.ifClosed === "wait") { t.wait = 20; t.report = "Ряды не отпустили товар. Жду у ворот, как велено."; return; }
        if (o.ifClosed === "return") { t.phase = "toBuy"; t.report = "Вернул воз — закупать было нечего."; return; }
        t.report = "Сбыл что было на месте: ряды не дали закуп.";
        t.phase = "toBuy";
        return;
      }
      const unit = r.gold / Math.max(0.1, r.qty);
      const want = Math.min(r.qty, budget / unit);
      const got = VT.Sim.applyBuy(S, city, o.buyGood, want);
      t.gold -= got.gold;
      addCargo(t.cargo, o.buyGood, got.qty);
      t.phase = "toSell";
      t.report = "Закупил " + got.qty.toFixed(0) + " мер «" + VT.GOODS[o.buyGood].name + "» в " + VT.CITIES[city].name + " за " + got.gold + ".";
      if (t.mesh) Game.world.setCargoVisual(t.mesh, t.cargo);
    } else {
      const q = t.cargo[o.buyGood] || t.cargo[o.sellGood] || 0;
      const gid = (t.cargo[o.buyGood] > 0) ? o.buyGood : o.sellGood;
      const have = t.cargo[gid] || 0;
      if (have <= 0.1) {
        t.phase = "toBuy";
        t.report = "Пришёл порожняком. Ищу закуп.";
        return;
      }
      const gold = VT.Sim.applySell(S, city, gid, have);
      t.gold += gold;
      t.cargo[gid] = 0;
      const net = gold - (t._lastSpend || 0);
      t.report = "Чисто " + Math.round(gold) + " за «" + VT.GOODS[gid].name + "» в " + VT.CITIES[city].name + ". " + (net < 20 ? "Два двора уже закупились — цену сбили." : "Ряды взяли охотно.");
      S.knowledge.notes.unshift({ t: S.time, text: t.name + ": " + t.report });
      rummagePrices(city, "clerk");
      if (o.sellGood && o.sellGood !== gid) {
        const backBudget = Math.min(t.gold - (o.reserve || 0), o.budget * 0.5);
        if (backBudget > 10) {
          const br = VT.Sim.applyBuy(S, city, o.sellGood, 12);
          if (br.qty > 0 && br.gold <= backBudget) {
            t.gold -= br.gold;
            addCargo(t.cargo, o.sellGood, br.qty);
            t.report += " Обратно взял «" + VT.GOODS[o.sellGood].name + "».";
          }
        }
      }
      t.phase = "toBuy";
      if (t.mesh) Game.world.setCargoVisual(t.mesh, t.cargo);
    }
  }

  function payRetainers(dt) {
    const S = Game.S;
    let acc = 0;
    for (const g of S.guards) {
      if (g.mode !== "retain") continue;
      acc += g.wage * dt * S.timeScale / (60 * 24);
    }
    if (acc > 0.15) {
      if (S.gold >= acc) { S.gold -= acc; S.costs.wages += acc; S.trip.wages += acc; }
    }
    const hours = dt * S.timeScale / 60;
    const feed = (1.1 + loadFrac(S) * 0.8) * S.horses * hours * 0.45;
    if (feed > 0 && (Game.stick.active || S.autopilot)) {
      if (S.gold >= feed) {
        S.gold -= feed;
        S.costs.fodder += feed;
        S.trip.fodder += feed;
      }
    }
    perishCargo(S, hours);
  }

  function clerkIntel(dt) {
    const S = Game.S;
    S._clerk = (S._clerk || 0) + dt;
    if (S._clerk < 25) return;
    S._clerk = 0;
    for (const p of S.properties) {
      if (p.kind === "shop" || p.kind === "stall" || p.kind === "yard") {
        rummagePrices(p.city, "clerk");
      }
    }
  }

  function haulMineHint() {
    const S = Game.S;
    for (const m of S.mines) {
      if (m.ore > m.storage * 0.85 && rng() < 0.01) {
        toast("На копи «" + m.name + "» закром забит. Ещё одна телега даст больше, чем новый штрек.");
      }
    }
  }

  /* ——— цикл ——— */
  function loop(t) {
    requestAnimationFrame(loop);
    const now = t * 0.001;
    const dt = clamp(now - (Game.lastT || now), 0, 0.05);
    Game.lastT = now;
    const S = Game.S;
    const W = Game.world;
    if (!W) return;
    if (W.tickLife) W.tickLife(dt);
    if (S) syncEscorts(dt);
    if (S && !S.paused && (S.time != null) && document.getElementById("title") && document.getElementById("title").style.display === "none") {
      const worldDt = dt;
      VT.Sim.tick(S, worldDt);
      S.marketsOpen = VT.Sim.hour(S) >= 6 && VT.Sim.hour(S) <= 20.2;
      if (S.combat) updateCombat(worldDt);
      else movePlayer(worldDt);
      updateNpcs(worldDt);
      updateHired(worldDt);
      payRetainers(worldDt);
      clerkIntel(worldDt);
      haulMineHint();
      if (S.ferryClosed && rng() < 0.0003) S.ferryClosed = false;
      else if (!S.ferryClosed && rng() < 0.00008) {
        S.ferryClosed = true;
        S.knowledge.notes.unshift({ t: S.time, text: "Паром у Пристани не ходит: сорвало причал." });
      }
    }
    if (S) {
      W.updateTime(S);
      W.follow(S.x, S.z, dt);
      try { W.hideRoofsNear(W.camTarget.x, W.camTarget.z); } catch (e) {}
      const kind = S ? roadKindAt(S) : "tract";
      const spd = Game.stick.active || (S && S.autopilot) ? 0.6 : 0;
      const info = S ? Game.nearInfo() : {};
      VT.Audio.setTravel && VT.Audio.setTravel(spd, kind === "bridge", kind === "ford" || kind === "ferry" || (info.city === "port"), info.canTrade, info.city === "forge");
    }
    Game.renderer.render(W.scene, W.camera);
  }

  function setLoadText(msg) {
    const el = document.getElementById("load-sub");
    if (el) el.textContent = msg;
    const note = document.getElementById("boot-note");
    if (note) note.textContent = msg;
  }
  function bootFail(err) {
    console.error(err);
    const msg = err && err.message ? err.message : String(err);
    const clean = String(msg).replace(/[<>]/g, "");
    const load = document.getElementById("load");
    if (load) {
      load.style.display = "flex";
      load.style.flexDirection = "column";
      load.innerHTML = "<div>Не удалось открыть край</div><div class=\"load-sub\">" + clean + "</div>";
    } else if (VT.UI && VT.UI.toast) {
      VT.UI.toast("Не удалось собрать край: " + clean);
    }
    const note = document.getElementById("boot-note");
    if (note) note.textContent = "Не удалось собрать край: " + clean;
    try { if (window.VTAndroid && VTAndroid.fail) VTAndroid.fail(clean); } catch (e) {}
  }

  Game.bootEngine = function () {
    try {
      if (Game.renderer || Game._booting) return;
      if (typeof THREE === "undefined") throw new Error("движок Three.js не загрузился");
      if (innerWidth < 8 || innerHeight < 8) {
        setTimeout(Game.bootEngine, 50);
        return;
      }
      Game._booting = true;
      const q = VT.quality || {};
      const canvas = document.getElementById("c");
      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !!q.antialias,
        powerPreference: q.low ? "default" : "high-performance",
        failIfMajorPerformanceCaveat: false,
        alpha: false
      });
      renderer.setPixelRatio(q.dpr || 1);
      renderer.setSize(innerWidth, innerHeight);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = !!q.shadows;
      if (q.shadows) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setClearColor(0x8eb4c4, 1);
      Game.renderer = renderer;
      Game.world = VT.World3D.init(renderer, { defer: true });
      const steps = [
        ["Готовим краски…", "tex"],
        ["Стелим землю…", "terrain"],
        ["Река…", "water"],
        ["Лес…", "nature"],
        ["Города…", "cities"],
        ["Дороги…", "roads"],
        ["Жители…", "life"],
        ["Обоз…", "wagon"]
      ];
      let i = 0;
      const next = function () {
        try {
          if (i >= steps.length) {
            window.addEventListener("resize", () => Game.world.resize());
            document.addEventListener("visibilitychange", () => {
              if (document.hidden) Game.saveNow();
            });
            window.addEventListener("pagehide", () => Game.saveNow());
            if (VT.UI && VT.UI.bind) {
              VT.UI.bind();
              VT.UI.hideLoad();
            }
            const note = document.getElementById("boot-note");
            if (note) note.textContent = "";
            requestAnimationFrame(loop);
            Game.running = true;
            Game.engineReady = true;
            if (typeof Game._flushStart === "function") Game._flushStart();
            return;
          }
          setLoadText(steps[i][0]);
          Game.world.buildStep(steps[i][1]);
          i += 1;
          setTimeout(next, 0);
        } catch (e) {
          bootFail(e);
        }
      };
      setLoadText("Открываем край…");
      setTimeout(next, 40);
    } catch (e) {
      bootFail(e);
    }
  };

  function syncEscorts(dt) {
    const S = Game.S, W = Game.world;
    if (!S || !W || !W.makePerson) return;
    const m = Game.meshes;
    m.escorts = m.escorts || [];
    m.prisoners = m.prisoners || [];
    const hide = !!S.combat;
    while (m.escorts.length < S.guards.length) {
      const g = S.guards[m.escorts.length];
      const mesh = g.role === "horse" ? W.makeMounted("rider") : W.makePerson(g.role === "shield" ? "shield" : "scout");
      W.dyn.add(mesh);
      m.escorts.push(mesh);
    }
    while (m.escorts.length > S.guards.length) {
      const extra = m.escorts.pop();
      if (extra && extra.parent) extra.parent.remove(extra);
    }
    const moving = !!(Game.stick.active || S.autopilot);
    const hx = Math.sin(S.heading), hz = Math.cos(S.heading);
    S.guards.forEach((g, i) => {
      const mesh = m.escorts[i];
      if (!mesh) return;
      mesh.visible = !hide;
      const side = (i % 2 === 0) ? -1.55 : 1.55;
      const back = 0.15 - i * 0.55;
      const px = S.x + hx * back + hz * side;
      const pz = S.z + hz * back - hx * side;
      mesh.position.set(px, height(px, pz), pz);
      mesh.rotation.y = S.heading;
      if (g.role !== "horse" && W.animatePerson) W.animatePerson(mesh, (S.time || 0) * 0.25 + i, moving);
    });
    const pris = S.prisoners || [];
    while (m.prisoners.length < pris.length) {
      const mesh = W.makePerson("slave", { seed: 800 + m.prisoners.length });
      W.dyn.add(mesh);
      m.prisoners.push(mesh);
    }
    while (m.prisoners.length > pris.length) {
      const extra = m.prisoners.pop();
      if (extra && extra.parent) extra.parent.remove(extra);
    }
    pris.forEach((p, i) => {
      const mesh = m.prisoners[i];
      if (!mesh) return;
      const back = -2.15 - i * 0.85;
      const px = S.x + hx * back;
      const pz = S.z + hz * back;
      mesh.position.set(px, height(px, pz), pz);
      mesh.rotation.y = S.heading;
      mesh.visible = !hide;
      if (W.animatePerson) W.animatePerson(mesh, (S.time || 0) * 0.25 + i, moving);
    });
  }

  Game.debug = {
    teleport(x, z, h) {
      const S = Game.S, W = Game.world;
      if (!S) return;
      S.x = x; S.z = z; S.heading = h == null ? S.heading : h;
      S.autopilot = false;
      if (Game.meshes.lead) placeWagon(Game.meshes.lead, x, z, S.heading);
      if (W.snapCam) W.snapCam(x, z);
      return Game.nearInfo && Game.nearInfo();
    },
    view(mode) {
      const S = Game.S, W = Game.world;
      if (W.setView) W.setView(mode, S.x, S.z);
    },
    hireRoster() {
      const S = Game.S;
      S.gold += 500;
      ["scout1", "shield1", "horse1"].forEach((id) => {
        if (!S.guards.some((g) => g.id === id)) Game.hireGuard(id, "retain");
      });
    },
    prisoners(n) {
      const S = Game.S;
      n = n || 3;
      for (let i = 0; i < n; i++) S.prisoners.push({ id: "shot" + S.time + i, from: "west" });
    },
    trader() {
      const S = Game.S;
      S.gold += 200;
      if (!S.traders.length) Game.hireTrader("t1");
      const t = S.traders[0];
      t.x = S.x + 3.6; t.z = S.z + 1.2; t.heading = S.heading + 0.2;
      t.cargo.salt = 8; t.cargo.grain = 4;
      if (t.mesh) {
        placeWagon(t.mesh, t.x, t.z, t.heading);
        Game.world.setCargoVisual(t.mesh, t.cargo);
      }
    },
    cargo() {
      const S = Game.S;
      S.cargo.grain = 10; S.cargo.salt = 5; S.cargo.timber = 4; S.cargo.cloth = 3;
      if (Game.meshes.lead) Game.world.setCargoVisual(Game.meshes.lead, S.cargo);
    },
    combat(key) {
      key = key || "west";
      const node = Object.values(VT.NODES).find((n) => n.bandits === key) || VT.NODES.camp_west;
      Game.debug.teleport(node.x - 2.4, node.z - 2.8, 0.2);
      startCombat(key, node);
    },
    standHero() {
      const S = Game.S, W = Game.world;
      if (Game._heroStand && Game._heroStand.parent) Game._heroStand.parent.remove(Game._heroStand);
      const p = W.makePerson("hero");
      p.position.set(S.x + 0.9, height(S.x, S.z), S.z + 0.35);
      p.rotation.y = S.heading + 0.4;
      W.dyn.add(p);
      Game._heroStand = p;
      return true;
    }
  };

  Game._flushStart = function () {
    const p = Game._pendingStart;
    Game._pendingStart = null;
    if (!p) return;
    if (p === "cont") Game.continueGame();
    else Game.newGame(p === "skip");
    if (VT.UI) {
      if (p === "skip" || p === "cont") VT.UI.hideTutorial && VT.UI.hideTutorial();
      else if (p === "new" && VT.UI.showTutorial) VT.UI.showTutorial(0);
      VT.UI.hideTitle && VT.UI.hideTitle();
      VT.UI.refresh && VT.UI.refresh();
    }
  };

  VT.Game = Game;
})();
