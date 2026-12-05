/* Вольный торговец — пергамент, ряды, карта, книга купца */
window.VT = window.VT || {};

(function () {
  const $ = (id) => document.getElementById(id);
  const UI = {};
  const keys = { n: 0, s: 0, e: 0, w: 0 };
  const trade = { good: "grain", side: "buy", qty: 1 };
  const dump = { good: null, qty: 1 };

  let bound = false;
  let titleOn = true;
  let hudTimer = 0;
  let toastTimer = 0;
  let pointerId = null;
  let tutIndex = 0;
  let tutOpen = false;
  let saleShown = false;
  let panelId = null;
  let mapPick = null;

  function game() {
    return VT.Game || null;
  }
  function S() {
    const G = game();
    return (G && G.S) || {};
  }
  function call(name, ...args) {
    const G = game();
    if (!G || typeof G[name] !== "function") return undefined;
    try {
      return G[name](...args);
    } catch (err) {
      console.warn("VT.UI", name, err);
      return undefined;
    }
  }
  function audio(fn) {
    try {
      if (VT.Audio && typeof VT.Audio[fn] === "function") VT.Audio[fn]();
    } catch (_) {}
  }
  function resumeAudio() {
    audio("resume");
  }
  function clickSound() {
    audio("click");
  }
  function coinSound() {
    audio("coins");
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function plural(n, one, few, many) {
    const a = Math.abs(Math.floor(n)) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b === 1) return one;
    if (b >= 2 && b <= 4) return few;
    return many;
  }
  function fmtNum(n, digits) {
    const x = Number(n);
    if (!isFinite(x)) return "—";
    const d = digits == null ? (Math.abs(x - Math.round(x)) < 0.05 ? 0 : 1) : digits;
    return x.toLocaleString("ru-RU", { maximumFractionDigits: d, minimumFractionDigits: d });
  }
  function fmtCoins(n) {
    const x = Math.round(Number(n) || 0);
    return fmtNum(x, 0) + " " + plural(x, "монета", "монеты", "монет");
  }
  function fmtQty(n) {
    const x = Number(n) || 0;
    return fmtNum(x, Math.abs(x - Math.round(x)) < 0.05 ? 0 : 1);
  }
  function goodName(id) {
    return (VT.GOODS[id] && VT.GOODS[id].name) || id;
  }
  function goodShort(id) {
    return (VT.GOODS[id] && VT.GOODS[id].short) || goodName(id);
  }
  function cityName(id) {
    if (!id) return "—";
    if (typeof id === "object") return id.name || cityName(id.id);
    return (VT.CITIES[id] && VT.CITIES[id].name) || (VT.NODES[id] && VT.NODES[id].name) || id;
  }
  function cityOf(ref) {
    if (!ref) return null;
    if (typeof ref === "string") return VT.CITIES[ref] || null;
    if (ref.id && VT.CITIES[ref.id]) return VT.CITIES[ref.id];
    return ref.name ? ref : null;
  }
  function cityIdOf(ref) {
    if (!ref) return null;
    if (typeof ref === "string") return VT.CITIES[ref] ? ref : (VT.NODES[ref] && VT.NODES[ref].city) || ref;
    return ref.id || ref.city || null;
  }
  function nodeName(id) {
    const n = VT.NODES[id];
    return (n && n.name) || cityName(id);
  }
  function roleName(role) {
    return { scout: "дозор", shield: "щит", horse: "конный" }[role] || role || "страж";
  }
  function kindName(kind) {
    return (VT.PROPERTIES[kind] && VT.PROPERTIES[kind].name) || kind;
  }
  function slaveryRule(rule) {
    if (rule === "forbid") {
      return "Здешняя дума не сдаёт лавки дому, на чьём знамени ходят невольники. Купите двор — и этот город закроет вам ряды.";
    }
    if (rule === "allow") {
      return "Обычай места не спрашивает, чьими руками добыто. Лавку сдадут и тому, кто держит пленных.";
    }
    if (rule === "warn") {
      return "Волость смотрит косо: лавку, быть может, ещё сдаст, а шахтный двор с невольниками — уже нет.";
    }
    return "";
  }
  function nodeKindRu(t) {
    return {
      city: "город",
      village: "деревня",
      inn: "постоялый двор",
      ford: "брод",
      ferry: "паром",
      bridge: "мост",
      meadow: "луг",
      forest: "лесная колея",
      pass: "перевал",
      ruins: "руины",
      camp: "стан"
    }[t] || "место";
  }
  function ifClosedRu(v) {
    return { wait: "ждать у ворот", return: "вернуть воз", local: "сбыть на месте", sell: "сбыть на месте" }[v] || v;
  }

  function near() {
    const info = call("nearInfo");
    if (info && typeof info === "object") return info;
    const st = S();
    return {
      city: st.city || null,
      node: st.node || null,
      canTrade: !!st.canTrade,
      canHire: !!st.canHire,
      canTalk: !!st.canTalk,
      talkWho: st.talkWho || null,
      canProperty: !!st.canProperty,
      canMine: !!st.canMine,
      onBridge: !!st.onBridge,
      onFord: !!st.onFord,
      combat: !!st.combat,
      placeName: st.placeName || "Дорога"
    };
  }
  function cargo() {
    const c = call("cargoStats");
    if (c && typeof c === "object") {
      return {
        weight: c.weight || 0,
        bulk: c.bulk || 0,
        capW: c.capW || 0,
        capB: c.capB || 0,
        items: Array.isArray(c.items) ? c.items : []
      };
    }
    const st = S();
    const bag = st.cargo || st.wagon || {};
    const items = [];
    let weight = 0, bulk = 0;
    for (const id of (VT.GOOD_ORDER || Object.keys(bag))) {
      const qty = bag[id] || 0;
      if (qty <= 0.001) continue;
      const g = VT.GOODS[id] || { w: 1, bulk: 1 };
      items.push({ id, qty, w: qty * (g.w || 1) });
      weight += qty * (g.w || 1);
      bulk += qty * (g.bulk || 1);
    }
    return {
      weight,
      bulk,
      capW: st.capW || st.capacityW || 400,
      capB: st.capB || st.capacityB || 40,
      items
    };
  }
  function quote(side, goodId, qty) {
    const q = call("tradeQuote", side, goodId, qty);
    if (q && typeof q === "object") {
      return {
        gold: q.gold || 0,
        qty: q.qty != null ? q.qty : qty,
        unit: q.unit != null ? q.unit : (q.qty ? q.gold / q.qty : q.gold)
      };
    }
    return { gold: 0, qty: 0, unit: 0 };
  }
  function mapData() {
    const md = call("mapData");
    const st = S();
    const pos = st.pos || st.player || {};
    const base = {
      nodes: VT.NODES,
      player: { x: pos.x != null ? pos.x : st.x != null ? st.x : 86, z: pos.z != null ? pos.z : st.z != null ? st.z : 26 },
      traders: st.traders || st.hiredTraders || [],
      hazards: (st.knowledge && st.knowledge.hazards) || {},
      dest: st.dest || st.destination || null
    };
    if (!md || typeof md !== "object") return base;
    return {
      nodes: md.nodes || base.nodes,
      player: md.player || base.player,
      traders: md.traders || base.traders,
      hazards: md.hazards != null ? md.hazards : base.hazards,
      dest: md.dest != null ? md.dest : base.dest
    };
  }
  function bookData() {
    const bd = call("bookData");
    const st = S();
    const kn = st.knowledge || {};
    const base = {
      prices: kn.prices || {},
      notes: kn.notes || st.notes || [],
      traders: st.traders || st.hiredTraders || [],
      properties: st.properties || [],
      mines: st.mines || [],
      reputation: st.reputation || {},
      costs: st.costs || st.roadCosts || kn.costs || {}
    };
    if (!bd || typeof bd !== "object") return base;
    return {
      prices: bd.prices || base.prices,
      notes: bd.notes || base.notes,
      traders: bd.traders || base.traders,
      properties: bd.properties || base.properties,
      mines: bd.mines || base.mines,
      reputation: bd.reputation || base.reputation,
      costs: bd.costs || base.costs
    };
  }
  function clockText(st) {
    if (VT.Sim && typeof VT.Sim.clock === "function") return VT.Sim.clock(st);
    const t = st.time || 0;
    const h = Math.floor((t / 60) % 24);
    const m = Math.floor(t % 60);
    return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
  }
  function playing() {
    if (titleOn) return false;
    const st = S();
    return st && (st.time != null || st.gold != null);
  }
  function destId(dest) {
    if (!dest) return null;
    if (typeof dest === "string") return dest;
    return dest.id || dest.node || dest.nodeId || null;
  }
  function hazardKnown(hazards, id) {
    if (!hazards) return false;
    if (Array.isArray(hazards)) return hazards.some((h) => (h === id || h.id === id) && (h.known !== false));
    const h = hazards[id];
    if (h === true) return true;
    if (h && typeof h === "object") return h.known !== false;
    return !!h;
  }
  function listNodes(nodes) {
    if (!nodes) nodes = VT.NODES;
    if (Array.isArray(nodes)) {
      return nodes.map((n) => Object.assign({ id: n.id }, n));
    }
    return Object.keys(nodes).map((id) => Object.assign({ id }, nodes[id]));
  }
  function cargoQty(id) {
    const it = cargo().items.find((x) => x.id === id);
    return it ? it.qty : 0;
  }
  function writeStick(x, y, active) {
    const G = game();
    if (!G) return;
    G.stick = { x: x || 0, y: y || 0, active: !!active };
  }
  function keyVec() {
    const x = keys.e - keys.w;
    const y = keys.n - keys.s;
    const len = Math.hypot(x, y);
    if (!len) return { x: 0, y: 0, active: false };
    return { x: x / len, y: y / len, active: true };
  }
  function applyStickFromKeys() {
    if (pointerId != null) return;
    const v = keyVec();
    writeStick(v.x, v.y, v.active);
    UI.setStickKnob(v.x, v.y);
  }
  function typingTarget(el) {
    if (!el) return false;
    const tag = (el.tagName || "").toLowerCase();
    return tag === "input" || tag === "select" || tag === "textarea" || el.isContentEditable;
  }
  function closeX() {
    return `<button type="button" class="close-x" data-ui="close" aria-label="Закрыть">×</button>`;
  }

  /* ——— загрузка и титул ——— */
  UI.hideLoad = function () {
    const n = $("load");
    if (n) n.remove();
  };
  UI.showTitle = function () {
    titleOn = true;
    const n = $("title");
    if (n) n.style.display = "flex";
    syncContinue();
  };
  UI.hideTitle = function () {
    titleOn = false;
    const n = $("title");
    if (n) n.style.display = "none";
  };
  function syncContinue() {
    const btn = $("btn-cont");
    if (!btn) return;
    const ok = !!call("hasSave");
    btn.style.display = ok ? "" : "none";
  }
  function engineReady() {
    return !!(window.VT && VT.Game && VT.Game.engineReady && VT.Game.world);
  }
  function startNew(skip) {
    resumeAudio();
    clickSound();
    if (!engineReady()) {
      if (VT.Game) VT.Game._pendingStart = skip ? "skip" : "new";
      UI.toast("Ещё открываем край, подождите…");
      return;
    }
    UI.hideTitle();
    call("newGame", !!skip);
    if (skip) UI.hideTutorial();
    else UI.showTutorial(0);
    UI.hideLoad();
    UI.refresh();
  }
  function continuePath() {
    resumeAudio();
    clickSound();
    if (!call("hasSave")) {
      UI.toast("Пока нет сохранённого пути. Начните утро в Хлебном Яру.");
      syncContinue();
      return;
    }
    if (!engineReady()) {
      if (VT.Game) VT.Game._pendingStart = "cont";
      UI.toast("Ещё открываем край, подождите…");
      return;
    }
    UI.hideTitle();
    call("continueGame");
    UI.hideTutorial();
    UI.hideLoad();
    UI.refresh();
  }

  /* ——— тосты ——— */
  UI.toast = function (text) {
    const n = $("toast");
    if (!n) return;
    n.textContent = text || "";
    n.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => n.classList.remove("show"), 3200);
  };

  /* ——— панели ——— */
  function panelEl(id) {
    return $("panel-" + id);
  }
  function setHot() {
    const map = { trade: "btn-trade", map: "btn-map", cargo: "btn-cargo", book: "btn-book", hire: "btn-trade", prop: "btn-trade", talk: "btn-trade" };
    document.querySelectorAll(".act.hot").forEach((b) => b.classList.remove("hot"));
    const btn = map[panelId] && $(map[panelId]);
    if (btn) btn.classList.add("hot");
  }
  UI.closePanels = function () {
    document.querySelectorAll(".panel.open").forEach((p) => p.classList.remove("open"));
    panelId = null;
    setHot();
  };
  UI.openPanel = function (id) {
    if (!id) return;
    if (panelId === id) {
      UI.closePanels();
      return;
    }
    UI.closePanels();
    const el = panelEl(id);
    if (!el) return;
    panelId = id;
    if (id === "trade") UI.renderTrade();
    else if (id === "map") UI.renderMap();
    else if (id === "cargo") UI.renderCargo();
    else if (id === "book") UI.renderBook();
    else if (id === "talk") renderTalk();
    else if (id === "hire") renderHire();
    else if (id === "prop") renderProp();
    else if (id === "combat") renderAftermath();
    el.classList.add("open");
    setHot();
    clickSound();
  };
  function closeTopUi() {
    if (panelId) {
      UI.closePanels();
      call("closeTop");
      return;
    }
    call("closeTop");
  }

  /* ——— обучение ——— */
  function tutSteps() {
    return Array.isArray(VT.TUTORIAL) ? VT.TUTORIAL : [];
  }
  function waitingForSale(st) {
    const t = (st || S()).tutorial;
    if (!t || t.done || t === "done") return false;
    if (t === "sale") return true;
    if (t.waiting === "sale" || t.wait === "sale" || t.waitingForSale) return true;
    if (t.step === "sale" || t.id === "sale") return true;
    if (typeof t.step === "number") {
      const step = tutSteps()[t.step];
      if (step && step.id === "sale") return true;
    }
    return tutOpen && tutSteps()[tutIndex] && tutSteps()[tutIndex].id === "sale";
  }
  function saleRecord(st) {
    st = st || S();
    return st.lastSale || st.saleBreakdown || st.sale || (st.tutorial && st.tutorial.sale) || null;
  }
  UI.showTutorial = function (step) {
    const steps = tutSteps();
    if (!steps.length) return;
    if (typeof step === "string") {
      const i = steps.findIndex((s) => s.id === step);
      tutIndex = i >= 0 ? i : tutIndex;
    } else if (typeof step === "number") {
      tutIndex = Math.max(0, Math.min(steps.length - 1, step));
    }
    const cur = steps[tutIndex] || steps[0];
    const box = $("tut");
    const title = $("tut-title");
    const body = $("tut-body");
    const next = $("tut-next");
    if (title) title.textContent = cur.title || "";
    if (body) body.textContent = cur.body || "";
    if (next) next.textContent = tutIndex >= steps.length - 1 ? "Понятно" : "Дальше";
    if (box) box.classList.add("open");
    tutOpen = true;
    maybeFillSale(body);
  };
  UI.hideTutorial = function () {
    const box = $("tut");
    if (box) box.classList.remove("open");
    tutOpen = false;
  };
  function maybeFillSale(bodyEl) {
    const sale = saleRecord();
    if (!sale || !bodyEl) return;
    bodyEl.innerHTML = saleBreakdownHtml(sale);
  }
  function saleBreakdownHtml(sale) {
    const rev = sale.revenue != null ? sale.revenue : sale.gold != null ? sale.gold : 0;
    const cost = sale.cost != null ? sale.cost : sale.basis != null ? sale.basis : sale.costBasis != null ? sale.costBasis : 0;
    const road = sale.road != null ? sale.road : sale.roadExpenses != null ? sale.roadExpenses : sale.expenses != null ? sale.expenses : 0;
    const net = sale.net != null ? sale.net : rev - cost - road;
    const good = sale.good ? goodName(sale.good) : "товар";
    const qty = sale.qty != null ? fmtQty(sale.qty) + " мер " : "";
    return (
      "Первая выручка посчитана по купечески, без прикрас. " +
      "За " + esc(qty) + esc(good) + " дали <b>" + esc(fmtCoins(rev)) + "</b>. " +
      "Себестоимость партии — <b>" + esc(fmtCoins(cost)) + "</b>. " +
      "На дорогу ушло <b>" + esc(fmtCoins(road)) + "</b>: пошлина, корм, починка, если ломалось колесо. " +
      "Чистыми остаётся <b>" + esc(fmtCoins(net)) + "</b>. " +
      "Дальше считайте сами: край не прощает воз, собранный наобум."
    );
  }
  function afterSell() {
    const st = S();
    if (saleShown) return;
    if (!waitingForSale(st)) return;
    const sale = saleRecord(st);
    if (!sale) return;
    saleShown = true;
    UI.showTutorial("sale");
    const body = $("tut-body");
    const next = $("tut-next");
    if (body) body.innerHTML = saleBreakdownHtml(sale);
    if (next) next.textContent = "Обучение кончено";
    const box = $("tut");
    if (box) box.classList.add("open");
    tutOpen = true;
  }
  function tutNext() {
    clickSound();
    const steps = tutSteps();
    const cur = steps[tutIndex];
    if (cur && cur.id === "sale" && saleRecord()) {
      UI.hideTutorial();
      const st = S();
      if (st.tutorial && typeof st.tutorial === "object") st.tutorial.done = true;
      return;
    }
    if (tutIndex < steps.length - 1) UI.showTutorial(tutIndex + 1);
    else UI.hideTutorial();
  }
  function tutSkip() {
    clickSound();
    UI.hideTutorial();
    const st = S();
    if (st.tutorial && typeof st.tutorial === "object") st.tutorial.done = true;
    else st.tutorial = { done: true };
    UI.toast("Как знаете. Край уже не будет повторять за вас счёт.");
  }

  /* ——— стик ——— */
  UI.setStickKnob = function (nx, ny) {
    const knob = $("stick-knob");
    const area = $("stick-area");
    if (!knob || !area) return;
    nx = Math.max(-1, Math.min(1, Number(nx) || 0));
    ny = Math.max(-1, Math.min(1, Number(ny) || 0));
    const base = area.querySelector(".stick-base");
    let restL = 63, restB = 55, maxR = 38;
    if (base) {
      const ar = area.getBoundingClientRect();
      const br = base.getBoundingClientRect();
      const kw = knob.offsetWidth || 56;
      const kh = knob.offsetHeight || 56;
      restL = br.left - ar.left + br.width / 2 - kw / 2;
      restB = ar.bottom - br.bottom + br.height / 2 - kh / 2;
      maxR = Math.max(24, br.width / 2 - kw / 2);
    }
    knob.style.transform = "none";
    knob.style.left = restL + nx * maxR + "px";
    knob.style.bottom = restB + ny * maxR + "px";
  };
  function stickFromEvent(e) {
    const area = $("stick-area");
    if (!area) return { x: 0, y: 0 };
    const base = area.querySelector(".stick-base");
    const r = (base || area).getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = e.clientX - cx;
    let dy = cy - e.clientY;
    const max = Math.max(24, Math.min(r.width, r.height) / 2 - 8);
    const len = Math.hypot(dx, dy);
    if (len > max && len > 0) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    const x = max ? dx / max : 0;
    const y = max ? dy / max : 0;
    return { x, y };
  }
  function onStickDown(e) {
    if (titleOn) return;
    if (e.target.closest && e.target.closest("#tut, .panel, .right-col, .topbar, #title, #combat-orders")) return;
    resumeAudio();
    pointerId = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    const v = stickFromEvent(e);
    writeStick(v.x, v.y, true);
    UI.setStickKnob(v.x, v.y);
    e.preventDefault();
  }
  function onStickMove(e) {
    if (pointerId == null || e.pointerId !== pointerId) return;
    const v = stickFromEvent(e);
    writeStick(v.x, v.y, true);
    UI.setStickKnob(v.x, v.y);
    e.preventDefault();
  }
  function onStickUp(e) {
    if (pointerId == null || (e.pointerId != null && e.pointerId !== pointerId)) return;
    pointerId = null;
    applyStickFromKeys();
    if (!keyVec().active) {
      writeStick(0, 0, false);
      UI.setStickKnob(0, 0);
    }
  }

  /* ——— бой ——— */
  UI.showCombat = function () {
    const n = $("combat-orders");
    if (n) n.classList.add("open");
  };
  UI.hideCombat = function () {
    const n = $("combat-orders");
    if (n) n.classList.remove("open");
  };
  function syncCombat(info, st) {
    const live = !!(info && info.combat) || !!(st && st.combat);
    if (live) UI.showCombat();
    else UI.hideCombat();
  }

  /* ——— HUD ——— */
  function interactLabel(info) {
    if (!info) return "Торговля";
    if (info.canTrade) return "Торговля";
    if (info.canHire) return "Найм";
    if (info.canProperty || info.canMine) return "Двор";
    if (info.canTalk) return "Беседа";
    return "Торговля";
  }
  function doInteract() {
    const info = near();
    if (info.combat) {
      UI.toast("Сначала переживите схватку. Приказы страже — внизу.");
      return;
    }
    if (info.canTrade) UI.openPanel("trade");
    else if (info.canHire) UI.openPanel("hire");
    else if (info.canProperty || info.canMine) UI.openPanel("prop");
    else if (info.canTalk) UI.openPanel("talk");
    else UI.toast("Здесь торговать не с кем. Дойдите до весовой, двора или постоялого круга.");
  }
  function renderChips(cs) {
    const bar = $("cargo-bar");
    if (!bar) return;
    const bits = [];
    bits.push(
      `<span class="cargo-chip">воз ${esc(fmtNum(cs.weight))}/${esc(fmtNum(cs.capW))} веса · ${esc(fmtNum(cs.bulk))}/${esc(fmtNum(cs.capB))} места</span>`
    );
    const items = (cs.items || []).filter((it) => it.qty > 0.05).slice(0, 6);
    for (const it of items) {
      bits.push(`<span class="cargo-chip">${esc(goodShort(it.id))} ${esc(fmtQty(it.qty))}</span>`);
    }
    if (!items.length) bits.push(`<span class="cargo-chip">воз пуст</span>`);
    bar.innerHTML = bits.join("");
  }
  UI.refresh = function () {
    const st = S();
    const gold = $("gold");
    if (gold) gold.textContent = fmtNum(st.gold || 0, 0);
    const clock = $("clock");
    if (clock) clock.textContent = clockText(st);
    const day = $("day");
    if (day) day.textContent = String(st.day || 1);
    const weather = $("weather");
    if (weather) weather.textContent = (st.weather && st.weather.name) || "ясно";
    const info = near();
    const place = $("place-pill");
    if (place) place.textContent = info.placeName || nodeName(info.node) || cityName(info.city) || "Дорога";
    const tradeBtn = $("btn-trade");
    if (tradeBtn) tradeBtn.textContent = interactLabel(info);
    renderChips(cargo());
    syncCombat(info, st);
    syncContinue();
    if (panelId === "map") nudgeMap();
    if (panelId === "trade") nudgeTrade(st);
    if (tutOpen && waitingForSale(st) && saleRecord(st) && !saleShown) afterSell();
  };

  function nudgeTrade(st) {
    const g = $("trade-gold");
    if (g) g.textContent = fmtCoins(st.gold || 0);
    const open = $("trade-open");
    if (open) {
      open.textContent = st.marketsOpen === false ? "Ряды заперты до утра. Писец считает, стража зевает." : "Весовая принимает товар.";
    }
    fillLot();
  }
  function nudgeMap() {
    const md = mapData();
    const p = $("map-player");
    if (p && md.player) {
      p.setAttribute("cx", md.player.x);
      p.setAttribute("cy", md.player.z);
    }
    const traders = Array.isArray(md.traders) ? md.traders : [];
    traders.forEach((t, i) => {
      const n = $("map-trader-" + (t.id || i));
      if (n && t.x != null) {
        n.setAttribute("transform", `translate(${t.x},${t.z})`);
      }
    });
  }

  /* ——— торговля ——— */
  function tradeMax(side, goodId) {
    if (side === "sell") {
      const have = cargoQty(goodId);
      const q = quote("sell", goodId, Math.max(have, 1));
      return Math.max(0, Math.floor((q.qty || have) + 0.001));
    }
    const probe = quote("buy", goodId, 999);
    if (probe.qty > 0) return Math.max(0, Math.floor(probe.qty + 0.001));
    const info = near();
    const cid = cityIdOf(info.city);
    const st = S();
    let avail = 40;
    if (cid && st.cities && st.cities[cid] && st.cities[cid].stock) {
      avail = Math.max(0, Math.floor(st.cities[cid].stock[goodId] || 0));
    }
    return avail;
  }
  function afterWeight(side, goodId, qty) {
    const cs = cargo();
    const g = VT.GOODS[goodId] || { w: 1, bulk: 1 };
    const sign = side === "buy" ? 1 : -1;
    return {
      w: Math.max(0, cs.weight + sign * qty * (g.w || 0)),
      b: Math.max(0, cs.bulk + sign * qty * (g.bulk || 0)),
      capW: cs.capW,
      capB: cs.capB
    };
  }
  function fillLot() {
    const box = $("lot-box");
    if (!box) return;
    const id = trade.good;
    const g = VT.GOODS[id];
    if (!g) {
      box.innerHTML = `<span class="muted">Выберите товар на весовой или в возу.</span>`;
      return;
    }
    const side = trade.side;
    const max = tradeMax(side, id);
    trade.qty = Math.max(1, Math.min(trade.qty || 1, Math.max(1, max)));
    const q = quote(side, id, trade.qty);
    const useQty = q.qty || trade.qty;
    const after = afterWeight(side, id, useQty);
    const over = after.w > after.capW + 0.05 || after.b > after.capB + 0.05;
    const unit = q.unit || (useQty ? q.gold / useQty : 0);
    const linear = unit * useQty;
    const dim = Math.abs(linear - q.gold) > 0.6;
    const dimNote = !dim
      ? ""
      : side === "buy"
        ? "Чем больше забираете, тем дороже последующие меры: на весовой остаётся мало."
        : "Чем больше сгружаете, тем дешевле берут: ряды уже сыты этим товаром.";
    const st = S();
    const buyBtn = $("btn-buy-lot");
    const sellBtn = $("btn-sell-lot");
    if (buyBtn) buyBtn.disabled = !(q.qty > 0 && (st.gold || 0) >= q.gold && !over && tradeMax("buy", id) > 0);
    if (sellBtn) sellBtn.disabled = !(cargoQty(id) > 0 && quote("sell", id, trade.qty).qty > 0);
    box.innerHTML = `
      <div><b>${esc(g.name)}</b> · ${fmtQty(useQty)} ${plural(Math.round(useQty), "мера", "меры", "мер")}</div>
      <div>Партия обойдётся в <b>${esc(fmtCoins(q.gold))}</b>${unit ? ` <span class="muted">(${esc(fmtNum(unit))} за меру)</span>` : ""}.</div>
      ${dim ? `<div class="note warn">${esc(dimNote)}</div>` : `<div class="muted">Цена по первой мере держится — партия ещё не давит на рынок.</div>`}
      <div>После сделки воз потянет на <b>${esc(fmtNum(after.w))}</b> из ${esc(fmtNum(after.capW))} веса и <b>${esc(fmtNum(after.b))}</b> из ${esc(fmtNum(after.capB))} места.</div>
      ${over ? `<div class="warn">Телега не выдержит. Убавьте меру или сгрузите иное.</div>` : ""}
      ${(st.gold || 0) < q.gold && side === "buy" ? `<div class="warn">В кошеле не хватает. Не забудьте пошлину на мосту.</div>` : ""}
    `;
  }
  function marketRows(cid) {
    const st = S();
    const stock = (cid && st.cities && st.cities[cid] && st.cities[cid].stock) || {};
    const have = cargo();
    const rows = [];
    for (const id of VT.GOOD_ORDER || Object.keys(VT.GOODS || {})) {
      const g = VT.GOODS[id];
      if (!g) continue;
      const q1 = quote("buy", id, 1);
      const onHand = (have.items.find((x) => x.id === id) || {}).qty || 0;
      const avail = stock[id] != null ? stock[id] : q1.qty > 0 ? "есть" : 0;
      const pick = trade.good === id && trade.side === "buy" ? " pick" : "";
      rows.push(`<tr class="pick${pick}" data-ui="pick-buy" data-good="${esc(id)}">
        <td>${esc(g.name)}</td>
        <td>${typeof avail === "number" ? esc(fmtQty(avail)) : esc(avail)}</td>
        <td>${q1.gold ? esc(fmtNum(q1.unit || q1.gold)) : "—"}</td>
        <td class="muted">${onHand ? esc(fmtQty(onHand)) : "—"}</td>
      </tr>`);
    }
    return rows.join("");
  }
  function wagonRows() {
    const have = cargo();
    if (!have.items.length) {
      return `<tr><td colspan="3" class="muted">В возу пусто. Первая закупка ещё впереди.</td></tr>`;
    }
    return have.items.map((it) => {
      const g = VT.GOODS[it.id] || { name: it.id };
      const q1 = quote("sell", it.id, 1);
      const pick = trade.good === it.id && trade.side === "sell" ? " pick" : "";
      return `<tr class="pick${pick}" data-ui="pick-sell" data-good="${esc(it.id)}">
        <td>${esc(g.name)}</td>
        <td>${esc(fmtQty(it.qty))}</td>
        <td>${q1.gold ? esc(fmtNum(q1.unit || q1.gold)) : "—"}</td>
      </tr>`;
    }).join("");
  }
  UI.renderTrade = function () {
    const el = $("panel-trade");
    if (!el) return;
    const info = near();
    const cid = cityIdOf(info.city);
    const city = cityOf(info.city) || (cid && VT.CITIES[cid]);
    const st = S();
    if (!info.canTrade && !cid) {
      el.innerHTML = `${closeX()}<h2>Весовая</h2>
        <p class="note">Дойдите до торговых рядов. На тракте купец считает ветер, а не меры.</p>
        <p class="muted">Карта, груз и книга купца по-прежнему у вас под рукой.</p>`;
      return;
    }
    const name = city ? city.name : info.placeName || "Ряды";
    const closed = st.marketsOpen === false;
    const extra = [];
    if (info.canHire) extra.push(`<button class="btn ghost" data-ui="open" data-panel="hire">Наём стражи</button>`);
    if (info.canProperty || info.canMine) extra.push(`<button class="btn ghost" data-ui="open" data-panel="prop">Двор и лавки</button>`);
    if (info.canTalk) extra.push(`<button class="btn ghost" data-ui="open" data-panel="talk">Беседа</button>`);
    const max = Math.max(1, tradeMax(trade.side, trade.good));
    trade.qty = Math.max(1, Math.min(trade.qty || 1, max));
    el.innerHTML = `${closeX()}
      <h2>Весовая · ${esc(name)}</h2>
      <p class="note">${city && city.why ? esc(city.why) : "Сверьте цену, вес и пошлину, пока воз ещё стоит."}</p>
      <p class="muted">В кошеле <b id="trade-gold">${esc(fmtCoins(st.gold || 0))}</b>. <span id="trade-open">${closed ? "Ряды заперты до утра. Писец считает, стража зевает." : "Весовая принимает товар."}</span></p>
      ${extra.length ? `<div class="row" style="margin-bottom:8px">${extra.join("")}</div>` : ""}
      <div class="row">
        <div class="col">
          <h3>Рынок</h3>
          <table class="grid">
            <thead><tr><th>Товар</th><th>На весовой</th><th>Мера</th><th>У вас</th></tr></thead>
            <tbody>${marketRows(cid)}</tbody>
          </table>
        </div>
        <div class="col">
          <h3>Воз</h3>
          <table class="grid">
            <thead><tr><th>Товар</th><th>Мер</th><th>Скупят по</th></tr></thead>
            <tbody>${wagonRows()}</tbody>
          </table>
        </div>
      </div>
      <div class="lot">
        <div class="muted">Сколько положить в сделку</div>
        <input type="range" id="trade-qty" min="1" max="${max}" step="1" value="${trade.qty}" />
        <div class="muted" id="trade-qty-label">Мера: ${trade.qty}</div>
        <div id="lot-box"></div>
        <div class="row" style="margin-top:10px">
          <button class="btn" id="btn-buy-lot" data-ui="buy">Купить</button>
          <button class="btn ghost" id="btn-sell-lot" data-ui="sell">Продать</button>
        </div>
      </div>`;
    const rng = $("trade-qty");
    if (rng) {
      rng.addEventListener("input", () => {
        trade.qty = Number(rng.value) || 1;
        const lab = $("trade-qty-label");
        if (lab) lab.textContent = "Мера: " + trade.qty;
        fillLot();
      });
    }
    fillLot();
  };
  function pickGood(id, side) {
    trade.good = id;
    trade.side = side;
    trade.qty = 1;
    UI.renderTrade();
  }
  function doBuy() {
    const id = trade.good;
    const q = quote("buy", id, trade.qty);
    if (!q.qty) {
      UI.toast("На весовой этого не отпустят — либо нет товара, либо ряды заперты.");
      return;
    }
    const after = afterWeight("buy", id, q.qty);
    if (after.w > after.capW + 0.05 || after.b > after.capB + 0.05) {
      UI.toast("Телега не выдержит такую кладь. Убавьте меру.");
      return;
    }
    if ((S().gold || 0) < q.gold) {
      UI.toast("Не хватит на партию. Оставьте на пошлину.");
      return;
    }
    call("buy", id, q.qty);
    call("saveNow");
    coinSound();
    UI.toast("Взяли " + fmtQty(q.qty) + " мер («" + goodName(id) + "») за " + fmtCoins(q.gold) + ".");
    UI.renderTrade();
    UI.refresh();
  }
  function doSell() {
    const id = trade.good;
    const have = cargoQty(id);
    if (have <= 0) {
      UI.toast("Этого в возу нет.");
      return;
    }
    const q = quote("sell", id, Math.min(trade.qty, have));
    if (!q.qty) {
      UI.toast("Здесь этот товар не берут — или ряды уже сыты, или заперты.");
      return;
    }
    call("sell", id, q.qty);
    call("saveNow");
    coinSound();
    UI.toast("Сдали " + fmtQty(q.qty) + " мер («" + goodName(id) + "»). В казне +" + fmtCoins(q.gold) + ".");
    afterSell();
    UI.renderTrade();
    UI.refresh();
  }

  /* ——— карта ——— */
  function cityMark(id, x, z, name) {
    const pal = (VT.CITIES[id] && VT.CITIES[id].palette) || { accent: "#c9a24a", plaster: "#d8c9a4" };
    const a = pal.accent || "#c9a24a";
    const p = pal.plaster || "#d8c9a4";
    const title = `<title>${esc(name)}</title>`;
    if (id === "khleb") {
      return `<g class="map-node" data-ui="dest" data-node="${id}" transform="translate(${x},${z})" style="cursor:pointer">${title}
        <circle r="3.6" fill="${p}" stroke="#5a3a22" stroke-width="0.45"/>
        <rect x="-0.5" y="-2.6" width="1" height="2.4" fill="#5a3a22"/>
        <g stroke="#5a3a22" stroke-width="0.35" fill="none">
          <line x1="-2.2" y1="-2.4" x2="2.2" y2="-2.4"/>
          <line x1="0" y1="-4.4" x2="0" y2="-0.4"/>
        </g></g>`;
    }
    if (id === "salt") {
      return `<g class="map-node" data-ui="dest" data-node="${id}" transform="translate(${x},${z})" style="cursor:pointer">${title}
        <polygon points="0,-3.6 3.1,0 0,3.6 -3.1,0" fill="#f2eee4" stroke="#8a7a60" stroke-width="0.45"/></g>`;
    }
    if (id === "port") {
      return `<g class="map-node" data-ui="dest" data-node="${id}" transform="translate(${x},${z})" style="cursor:pointer">${title}
        <circle r="3.4" fill="#c8b8a0" stroke="#4a3828" stroke-width="0.45"/>
        <path d="M0,-2.2 L0,2.2 M-1.6,0.6 Q0,2.4 1.6,0.6" fill="none" stroke="#3a4a58" stroke-width="0.55"/>
        <path d="M-1.8,-0.4 L1.8,-0.4 L0,-2.1 Z" fill="#6a8aa0"/></g>`;
    }
    if (id === "forest") {
      return `<g class="map-node" data-ui="dest" data-node="${id}" transform="translate(${x},${z})" style="cursor:pointer">${title}
        <polygon points="0,-4 3.2,2.2 -3.2,2.2" fill="#3d5a38" stroke="#2a3818" stroke-width="0.4"/>
        <rect x="-0.4" y="1.6" width="0.8" height="1.6" fill="#5a3a22"/></g>`;
    }
    if (id === "mine") {
      return `<g class="map-node" data-ui="dest" data-node="${id}" transform="translate(${x},${z})" style="cursor:pointer">${title}
        <polygon points="-3.4,2.2 0,-3.4 3.4,2.2" fill="#8a6a58" stroke="#4a3020" stroke-width="0.45"/>
        <path d="M-1.6,0.6 L1.8,-1.4 M1.8,-1.4 L2.4,-0.2" stroke="#3a2418" stroke-width="0.5" fill="none"/></g>`;
    }
    if (id === "forge") {
      return `<g class="map-node" data-ui="dest" data-node="${id}" transform="translate(${x},${z})" style="cursor:pointer">${title}
        <rect x="-3" y="-2.4" width="6" height="4.8" rx="0.4" fill="#b09078" stroke="#6a3030" stroke-width="0.45"/>
        <path d="M-1.6,0.6 L1.8,-1.6 L2.2,-0.6 L-0.6,1.4 Z" fill="#c45a38"/></g>`;
    }
    if (id === "vele") {
      return `<g class="map-node" data-ui="dest" data-node="${id}" transform="translate(${x},${z})" style="cursor:pointer">${title}
        <rect x="-3.4" y="-2.6" width="6.8" height="5.2" fill="#d0c4b0" stroke="#6a2838" stroke-width="0.5"/>
        <rect x="-1.1" y="-0.2" width="2.2" height="2.8" fill="#4a3828"/>
        <rect x="-3.4" y="-4.2" width="1.2" height="1.8" fill="#6a2838"/>
        <rect x="2.2" y="-4.2" width="1.2" height="1.8" fill="#6a2838"/></g>`;
    }
    return `<g class="map-node" data-ui="dest" data-node="${id}" transform="translate(${x},${z})" style="cursor:pointer">${title}
      <circle r="3" fill="${a}" stroke="#5a3a22" stroke-width="0.4"/></g>`;
  }
  function smallMark(n, knownWheel) {
    const t = n.t;
    const title = `<title>${esc(n.name || n.id)} · ${esc(nodeKindRu(t))}</title>`;
    const g0 = `<g class="map-node" data-ui="dest" data-node="${esc(n.id)}" transform="translate(${n.x},${n.z})" style="cursor:pointer">${title}`;
    if (t === "village") return g0 + `<rect x="-1.4" y="-1.4" width="2.8" height="2.8" fill="#c4a070" stroke="#5a3a22" stroke-width="0.3"/></g>`;
    if (t === "inn") return g0 + `<rect x="-1.6" y="-1.2" width="3.2" height="2.4" fill="#ead8b8" stroke="#7a2830" stroke-width="0.35"/><rect x="-0.5" y="-2.2" width="1" height="1.1" fill="#7a2830"/></g>`;
    if (t === "ford") {
      const wheel = knownWheel
        ? `<circle r="1.5" fill="none" stroke="#5a3a22" stroke-width="0.35"/><line x1="-1.5" y1="0" x2="1.5" y2="0" stroke="#5a3a22" stroke-width="0.3"/><line x1="0" y1="-1.5" x2="0" y2="1.5" stroke="#5a3a22" stroke-width="0.3"/>`
        : "";
      return g0 + `<ellipse rx="2.6" ry="1.3" fill="#8aa8b0" stroke="#4a6a70" stroke-width="0.3"/>${wheel}</g>`;
    }
    if (t === "ferry") return g0 + `<rect x="-2.2" y="-0.7" width="4.4" height="1.4" rx="0.5" fill="#6a5038" stroke="#3a2818" stroke-width="0.3"/></g>`;
    if (t === "bridge") return g0 + `<rect x="-2.8" y="-0.7" width="5.6" height="1.4" fill="#8a6a40" stroke="#4a3020" stroke-width="0.3"/><rect x="-3" y="-1.4" width="0.7" height="2.8" fill="#6a6a60"/><rect x="2.3" y="-1.4" width="0.7" height="2.8" fill="#6a6a60"/></g>`;
    if (t === "meadow") return g0 + `<circle r="1.6" fill="#c4b05a" stroke="#6a6030" stroke-width="0.25"/></g>`;
    if (t === "forest") return g0 + `<polygon points="0,-2.2 1.8,1.4 -1.8,1.4" fill="#4a6a38" stroke="#2a3818" stroke-width="0.25"/></g>`;
    if (t === "pass") return g0 + `<polygon points="-2.4,1.6 -0.6,-2.2 1.2,1.6" fill="#8a8478" stroke="#4a4038" stroke-width="0.3"/><polygon points="-0.4,1.6 1.4,-1.6 2.8,1.6" fill="#7a746c"/></g>`;
    if (t === "ruins") return g0 + `<rect x="-1.6" y="-1.2" width="3.2" height="2.4" fill="#8a8070" stroke="#4a4038" stroke-width="0.3" transform="rotate(-18)"/></g>`;
    if (t === "camp") return g0 + `<polygon points="0,-2.2 2,1.6 -2,1.6" fill="#a07050" stroke="#7a2830" stroke-width="0.35"/></g>`;
    return g0 + `<circle r="1.3" fill="#6a5030"/></g>`;
  }
  function houseMark(x, z, id) {
    return `<g id="map-trader-${esc(id)}" transform="translate(${x},${z})">
      <polygon points="0,-2.4 2.2,0.2 1.5,0.2 1.5,2.2 -1.5,2.2 -1.5,0.2 -2.2,0.2" fill="#ead8b8" stroke="#5a3a22" stroke-width="0.3"/>
      <path d="M-1.6,-0.6 Q0,-2.8 1.6,-0.6" fill="none" stroke="#c9a24a" stroke-width="0.55"/>
    </g>`;
  }
  function edgeColor(kind) {
    return { forest: "#5a6a40", ford: "#6a8aa0", ferry: "#4a6a78", bridge: "#8a6a40", pass: "#7a746c", meadow: "#b8a058" }[kind] || "#6b5340";
  }
  function captionFor(id, md) {
    const n = VT.NODES[id];
    if (!n) return "Поставьте перст на город или двор — возница пойдёт знакомым трактом.";
    const bits = [`${n.name} — ${nodeKindRu(n.t)}.`];
    if (n.toll) bits.push("Пошлина " + fmtCoins(n.toll) + ".");
    if (n.note) bits.push(n.note);
    if (n.hazard === "wheel" && hazardKnown(md.hazards, id)) {
      bits.push(n.note || "После дождя здесь легко сорвать колесо тяжёлому возу.");
    } else if (n.hazard === "wheel") {
      bits.push("О броде ходят речи, но сами вы тут колесо ещё не считали.");
    }
    if (n.hazard === "ferry") bits.push("Паром берёт свою долю и не спорит с рекой.");
    if (n.hazard === "weight") bits.push("Луговая прямая коварна для перегруза.");
    if (n.hazard === "tight") bits.push("Тесная колея: широкий воз трётся о корни.");
    if (n.hazard === "pass") bits.push("Перевал не любит ночь и ливень.");
    bits.push("Возница повёл бы сюда по знакомым трактам, если прикажете.");
    return bits.join(" ");
  }
  UI.renderMap = function () {
    const el = $("panel-map");
    if (!el) return;
    const md = mapData();
    const W = (VT.MAP && VT.MAP.w) || 240;
    const D = (VT.MAP && VT.MAP.d) || 170;
    const dest = destId(md.dest) || mapPick;
    const roads = (VT.EDGES || []).map((e) => {
      const a = VT.NODES[e[0]], b = VT.NODES[e[1]];
      if (!a || !b) return "";
      return `<line x1="${a.x}" y1="${a.z}" x2="${b.x}" y2="${b.z}" stroke="${edgeColor(e[2])}" stroke-width="${e[2] === "forest" ? 0.7 : 1.15}" stroke-linecap="round" opacity="0.85"/>`;
    }).join("");
    const nodes = listNodes(md.nodes);
    const marks = [];
    for (const n of nodes) {
      if (n.t === "city" || n.city) {
        const id = n.city || n.id;
        marks.push(cityMark(id, n.x, n.z, n.name || cityName(id)));
      } else {
        marks.push(smallMark(n, n.hazard === "wheel" && hazardKnown(md.hazards, n.id)));
      }
    }
    const labels = nodes.filter((n) => n.t === "city" || n.t === "inn").map((n) => {
      return `<text x="${n.x}" y="${n.z - 5.2}" text-anchor="middle" font-size="3.2" fill="#2a2118" font-family="CinzelVT, serif">${esc(n.name)}</text>`;
    }).join("");
    let destRing = "";
    if (dest && VT.NODES[dest]) {
      const n = VT.NODES[dest];
      destRing = `<circle cx="${n.x}" cy="${n.z}" r="6.2" fill="none" stroke="#7a2830" stroke-width="0.55" stroke-dasharray="1.6 1.1"/>`;
    }
    const px = md.player && md.player.x != null ? md.player.x : 86;
    const pz = md.player && md.player.z != null ? md.player.z : 26;
    let path = "";
    if (dest && VT.NODES[dest]) {
      path = `<line x1="${px}" y1="${pz}" x2="${VT.NODES[dest].x}" y2="${VT.NODES[dest].z}" stroke="#7a2830" stroke-width="0.4" stroke-dasharray="1.4 1.1" opacity="0.7"/>`;
    }
    const traders = (Array.isArray(md.traders) ? md.traders : []).map((t, i) => {
      if (t.x == null) return "";
      return houseMark(t.x, t.z, t.id || i);
    }).join("");
    const knownNotes = [];
    for (const n of nodes) {
      if (n.hazard === "wheel" && hazardKnown(md.hazards, n.id)) {
        knownNotes.push(`${n.name}: колесо на броду.`);
      }
    }
    el.innerHTML = `${closeX()}
      <h2>Карта Ярской дуги</h2>
      <p class="note">Поставьте перст на город, двор или брод — возница пойдёт знакомым трактом. Управление можно перехватить в любой миг.</p>
      <svg class="map-svg" viewBox="-6 -8 ${W + 12} ${D + 16}" xmlns="http://www.w3.org/2000/svg">
        <rect x="-6" y="-8" width="${W + 12}" height="${D + 16}" fill="#d8c49a"/>
        <text x="${W / 2}" y="-2.5" text-anchor="middle" font-size="3" fill="#5a4030">север</text>
        ${roads}${path}${destRing}${marks.join("")}${traders}
        <circle id="map-player" cx="${px}" cy="${pz}" r="2.3" fill="#c9a24a" stroke="#2a1c10" stroke-width="0.45"/>
        ${labels}
      </svg>
      <p class="note" id="map-caption">${esc(captionFor(dest, md))}</p>
      <p class="muted">Знак дома «Ярская дуга» — золотая дуга над избой: так отмечены ваши приказчики. ${knownNotes.length ? esc(knownNotes.join(" ")) : "Опасности бродов откроются, когда сами проедете или услышите от возчика."}</p>
      <p class="muted">Мельница — Хлебный Яр, кристалл — Солеварск, якорь — Пристань, ель — Чернолесье, шпиль — Рудный Дол, молот — Кузнечный Брод, ворота — Велеград.</p>`;
  };
  function setMapDest(nodeId) {
    if (!nodeId || !VT.NODES[nodeId]) {
      UI.toast("С этой точки тракта не видно.");
      return;
    }
    mapPick = nodeId;
    call("setDestination", nodeId);
    call("requestAutopilot");
    UI.toast("Возница повёл на «" + nodeName(nodeId) + "». Можете перехватить вожжи.");
    UI.renderMap();
  }

  /* ——— груз ——— */
  UI.renderCargo = function () {
    const el = $("panel-cargo");
    if (!el) return;
    const cs = cargo();
    const st = S();
    dump.good = dump.good || (cs.items[0] && cs.items[0].id) || null;
    const have = dump.good ? cargoQty(dump.good) : 0;
    dump.qty = Math.max(1, Math.min(dump.qty || 1, Math.max(1, Math.floor(have))));
    const rows = cs.items.length
      ? cs.items.map((it) => {
        const g = VT.GOODS[it.id] || { name: it.id, w: 1, bulk: 1, perish: 0 };
        const pick = dump.good === it.id ? " pick" : "";
        const perish = g.perish > 0.05 ? `<span class="warn">скоро пропадёт</span>` : g.perish > 0 ? `<span class="muted">портится</span>` : "";
        return `<tr class="pick${pick}" data-ui="pick-dump" data-good="${esc(it.id)}">
          <td>${esc(g.name)}</td>
          <td>${esc(fmtQty(it.qty))}</td>
          <td>${esc(fmtNum(it.w != null ? it.w : it.qty * (g.w || 1)))}</td>
          <td>${esc(fmtNum(it.qty * (g.bulk || 1)))}</td>
          <td>${perish}</td>
        </tr>`;
      }).join("")
      : `<tr><td colspan="5" class="muted">Воз пуст. Одна подержанная телега и место под первую закупку.</td></tr>`;
    const g = dump.good && VT.GOODS[dump.good];
    el.innerHTML = `${closeX()}
      <h2>Кладь</h2>
      <p class="note">Вес ${esc(fmtNum(cs.weight))} из ${esc(fmtNum(cs.capW))}, места ${esc(fmtNum(cs.bulk))} из ${esc(fmtNum(cs.capB))}. Перегруз рвёт колёса на броду и на луговой прямой.</p>
      <table class="grid">
        <thead><tr><th>Товар</th><th>Мер</th><th>Вес</th><th>Место</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${g ? `<div class="lot">
        <div>Сбросить с воза: <b>${esc(g.name)}</b>. Товар пропадёт на обочине — ни серебра, ни доброй славы.</div>
        <input type="range" id="dump-qty" min="1" max="${Math.max(1, Math.floor(have))}" step="1" value="${Math.min(dump.qty, Math.max(1, Math.floor(have)))}" />
        <div class="muted" id="dump-label">Мера: ${dump.qty} из ${fmtQty(have)}</div>
        <button class="btn" data-ui="dump">Сбросить в кювет</button>
      </div>` : ""}
      <p class="muted">Стража и приказчики в расчёт клади не входят. Корм лошадям — отдельная статья в книге.</p>
      ${st.prisoners ? `<p class="warn">В обозе пленные. Это тяжесть не только для колёс.</p>` : ""}`;
    const rng = $("dump-qty");
    if (rng) {
      rng.addEventListener("input", () => {
        dump.qty = Number(rng.value) || 1;
        const lab = $("dump-label");
        if (lab) lab.textContent = "Мера: " + dump.qty + " из " + fmtQty(have);
      });
    }
  };
  function doDump() {
    const id = dump.good;
    if (!id) return;
    const q = Math.max(1, Math.min(dump.qty, Math.floor(cargoQty(id))));
    if (q <= 0) {
      UI.toast("Нечего сбрасывать.");
      return;
    }
    call("dumpCargo", id, q);
    call("saveNow");
    clickSound();
    UI.toast("Сбросили " + fmtQty(q) + " мер («" + goodName(id) + "») в кювет. Дорога это примет, казна — нет.");
    UI.renderCargo();
    UI.refresh();
  }

  /* ——— книга ——— */
  function freshnessLabel(rec) {
    const st = S();
    if (VT.Sim && typeof VT.Sim.freshness === "function") {
      const f = VT.Sim.freshness(st, rec);
      return (f && f.label) || "нет сведений";
    }
    if (!rec) return "нет сведений";
    const h = (st.time - rec.t) / 60;
    if (rec.source === "clerk" && h < 8) return "сообщил мой приказчик утром";
    if (h < 3) return "видел сегодня";
    if (h < 14) return "видел вчера";
    if (rec.source === "driver" || h < 30) return "со слов встречного возчика";
    return "слухи";
  }
  function priceCell(prices, cityId, goodId) {
    const city = prices[cityId] || {};
    let rec = city[goodId];
    if (rec == null) return `<td class="muted" title="нет сведений">—</td>`;
    if (typeof rec === "number") rec = { p: rec, t: S().time, source: "saw" };
    const p = rec.p != null ? rec.p : rec.price != null ? rec.price : rec.gold;
    const label = freshnessLabel(rec);
    return `<td title="${esc(label)}">${esc(fmtNum(p))}<div class="muted">${esc(label)}</div></td>`;
  }
  function mineCard(m) {
    const ore = m.oreLeft != null ? m.oreLeft : m.ore != null ? m.ore : 0;
    const storage = m.storage || 0;
    const timber = m.timber != null ? m.timber : 0;
    const tpd = m.timberPerDay || 1;
    const timberDays = m.timberDays != null ? m.timberDays : timber / Math.max(0.01, tpd);
    const haul = m.nextHaul != null ? m.nextHaul : m.lastYield != null ? m.lastYield : m.yield;
    const net = m.net != null ? m.net : (m.gold || 0) - (m.wagesDue || 0);
    const wages = m.wagesDue || 0;
    return `<div class="lot">
      <b>${esc(m.name || "Копи")}</b>
      <div>Руда в закромах: ${esc(fmtQty(ore))}${storage ? " из " + fmtQty(storage) : ""}.</div>
      <div>Крепежа хватит на ${esc(fmtNum(timberDays))} ${plural(Math.round(timberDays), "день", "дня", "дней")}.</div>
      <div>Следующий подъём: ${esc(fmtQty(haul))} руды, если люди и лес не кончатся.</div>
      <div>Чистыми с копи: <b>${esc(fmtCoins(net))}</b>. Жалованье к выдаче: ${esc(fmtCoins(wages))}.</div>
      ${m.slaves ? `<div class="warn">На копи ${esc(fmtQty(m.slaves))} невольников. Бегут, когда надсмотр слаб.</div>` : ""}
      <div class="row" style="margin-top:8px">
        <button class="btn" data-ui="pay-mine" data-id="${esc(m.id)}">Выдать жалованье</button>
      </div>
      <div class="muted">Подвоз: лес, инструмент, провиант — из клади, пока стоите у копи.</div>
      <div class="row">
        ${["timber", "tools", "provisions"].map((gid) => {
          const have = cargoQty(gid);
          if (have < 0.2) return "";
          return `<button class="btn ghost" data-ui="supply-mine" data-id="${esc(m.id)}" data-good="${gid}">Оставить ${esc(goodShort(gid))} (${esc(fmtQty(have))})</button>`;
        }).join("")}
      </div>
    </div>`;
  }
  UI.renderBook = function () {
    const el = $("panel-book");
    if (!el) return;
    const bd = bookData();
    const st = S();
    const house = VT.HOUSE || { name: "Дом", motto: "" };
    const cities = VT.CITY_IDS || Object.keys(VT.CITIES || {});
    const goods = VT.GOOD_ORDER || Object.keys(VT.GOODS || {});
    const prices = bd.prices || {};
    const head = cities.map((id) => `<th>${esc(cityName(id))}</th>`).join("");
    const body = goods.map((gid) => {
      const cells = cities.map((cid) => priceCell(prices, cid, gid)).join("");
      return `<tr><td>${esc(goodName(gid))}</td>${cells}</tr>`;
    }).join("");
    const traders = Array.isArray(bd.traders) ? bd.traders : [];
    const traderHtml = traders.length
      ? traders.map((t) => {
        const report = t.report || t.lastReport || t.note || t.message || "Ещё не прислал донесения.";
        const at = t.at || t.city || t.from;
        const gold = t.gold != null ? t.gold : t.purse;
        return `<div class="lot"><b>${esc(t.name || "Приказчик")}</b>
          <div class="muted">${at ? "Видели у " + cityName(at) + "." : "На тракте."} ${gold != null ? "Казна воза: " + fmtCoins(gold) + "." : ""}</div>
          <div class="note">${esc(report)}</div></div>`;
      }).join("")
      : `<p class="muted">Своих приказчиков пока нет. На дворе можно нанять купца — и тогда сюда придут его письма.</p>`;
    const props = Array.isArray(bd.properties) ? bd.properties : [];
    const propHtml = props.length
      ? props.map((p) => {
        const stock = p.stock || {};
        const stockLine = Object.keys(stock).filter((k) => stock[k] > 0.05).map((k) => goodShort(k) + " " + fmtQty(stock[k])).join(", ");
        return `<div class="lot"><b>${esc(kindName(p.kind))}</b> · ${esc(cityName(p.city))}
          <div>Выручка в ларце: <b>${esc(fmtCoins(p.gold || 0))}</b>${p.soldToday ? ". Сегодня ушло " + fmtQty(p.soldToday) + " мер." : ""}</div>
          <div class="muted">${stockLine ? "Остаток: " + stockLine : "Полки пусты — приказчик смотрит в стол."}</div>
          <div class="row" style="margin-top:6px">
            <button class="btn" data-ui="collect" data-id="${esc(p.id)}">Снять выручку</button>
          </div></div>`;
      }).join("")
      : `<p class="muted">Своих лавок нет. Двор покупают у городской думы, и дума читает вашу славу прежде договора.</p>`;
    const mines = Array.isArray(bd.mines) ? bd.mines : [];
    const mineHtml = mines.length ? mines.map(mineCard).join("") : `<p class="muted">Копей нет. У Рудного Дола продают жилы — если хватит казны и стыда.</p>`;
    const notes = Array.isArray(bd.notes) ? bd.notes : [];
    const noteHtml = notes.length
      ? `<ul class="note">${notes.slice(0, 14).map((n) => `<li>${esc(n.text || n)}</li>`).join("")}</ul>`
      : `<p class="muted">Дорожных заметок пока мало. Баржи, беглецы и поломки сами запишутся, когда случится.</p>`;
    const costs = bd.costs || {};
    let costHtml = "";
    if (Array.isArray(costs)) {
      costHtml = costs.map((c) => `<div>${esc(c.text || c.name || "расход")}: ${esc(fmtCoins(c.gold || c.n || 0))}</div>`).join("");
    } else if (typeof costs === "object") {
      const labels = { tolls: "Пошлины", fodder: "Корм лошадям", repairs: "Починка", ferry: "Паром", wages: "Жалованье", total: "Итого на дорогу", road: "Дорога" };
      costHtml = Object.keys(costs).filter((k) => typeof costs[k] === "number").map((k) => {
        return `<div>${esc(labels[k] || k)}: ${esc(fmtCoins(costs[k]))}</div>`;
      }).join("");
    }
    const slavery = (bd.reputation && bd.reputation.slavery) || (st.reputation && st.reputation.slavery) || 0;
    const slaveWarn = slavery > 0
      ? `<div class="lot warn"><b>Слава дома запятнана невольничьим возом.</b>
          <p>Хлебный Яр, Пристань и Велеград не сдадут лавки дому, чей знак видели на цепях. Чем дольше держите пленных, тем крепче память дум.</p></div>`
      : `<p class="muted">Слава дома пока чиста от невольничьего промысла. Три города это помнят заранее.</p>`;
    el.innerHTML = `${closeX()}
      <h2>Книга купца</h2>
      <p class="note">${esc(house.name)}${house.motto ? " — «" + esc(house.motto) + "»" : ""}. Сюда сходятся цены, письма приказчиков и счета дороги.</p>
      ${slaveWarn}
      <h3>Цены городов</h3>
      <p class="muted">Свежесть — как вы сами видели, а не как кричит глашатай. Наведите перст: откуда цифра.</p>
      <div style="overflow:auto">
        <table class="grid">
          <thead><tr><th>Товар</th>${head}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
      <h3>Донесения приказчиков</h3>
      ${traderHtml}
      <h3>Дворы и лавки</h3>
      ${propHtml}
      <h3>Копи</h3>
      ${mineHtml}
      <h3>Дорожные заметки</h3>
      ${costHtml ? `<div class="lot"><b>Счёт тракта</b>${costHtml}</div>` : ""}
      ${noteHtml}`;
  };

  /* ——— беседа ——— */
  function talkOptions(talk) {
    if (!talk) return [];
    if (Array.isArray(talk.options)) return talk.options.map((o, i) => {
      if (typeof o === "string") return { key: String(i), label: o };
      return { key: o.key != null ? o.key : String(i), label: o.label || o.text || o.name || "Ответить" };
    });
    if (talk.options && typeof talk.options === "object") {
      return Object.keys(talk.options).map((k) => ({ key: k, label: talk.options[k] }));
    }
    return [];
  }
  function renderTalk() {
    const el = $("panel-talk");
    if (!el) return;
    const info = near();
    const st = S();
    const talk = st.talk || st.dialogue || {};
    const who = (typeof info.talkWho === "string" ? info.talkWho : (info.talkWho && info.talkWho.name)) || talk.who || talk.name || "Путник";
    const text = talk.text || talk.body || talk.line || (info.canTalk
      ? "Стоит, ждёт, пока вы заговорите первым. В этом краю молчание тоже цена."
      : "Подойдите ближе к вознице, хозяину двора или стражнику у ворот.");
    const opts = talkOptions(talk);
    const btns = opts.length
      ? opts.map((o) => `<button class="btn" data-ui="talk" data-key="${esc(o.key)}">${esc(o.label)}</button>`).join("")
      : (info.canTalk ? `<button class="btn" data-ui="talk" data-key="greet">Поклониться и спросить про тракт</button>` : "");
    el.innerHTML = `${closeX()}
      <h2>${esc(who)}</h2>
      <p class="note">${esc(text)}</p>
      <div class="row">${btns}</div>
      ${!info.canTalk ? `<p class="muted">Беседа сама не приходит. Подъедьте к человеку, не к полю.</p>` : ""}`;
  }

  /* ——— найм ——— */
  function hiredGuardIds(st) {
    const g = st.guards || st.hiredGuards || [];
    if (!Array.isArray(g)) return Object.keys(g);
    return g.map((x) => x.id || x);
  }
  function hiredTraderIds(st) {
    const t = st.traders || st.hiredTraders || [];
    if (!Array.isArray(t)) return Object.keys(t);
    return t.map((x) => x.hireId || x.id || x);
  }
  function citySelect(name, val) {
    const ids = VT.CITY_IDS || [];
    return `<select name="${name}">${ids.map((id) => `<option value="${esc(id)}"${val === id ? " selected" : ""}>${esc(cityName(id))}</option>`).join("")}</select>`;
  }
  function goodSelect(name, val) {
    const ids = VT.GOOD_ORDER || [];
    return `<select name="${name}">${ids.map((id) => `<option value="${esc(id)}"${val === id ? " selected" : ""}>${esc(goodName(id))}</option>`).join("")}</select>`;
  }
  function renderHire() {
    const el = $("panel-hire");
    if (!el) return;
    const info = near();
    const st = S();
    const hiredG = hiredGuardIds(st);
    const hiredT = hiredTraderIds(st);
    const guards = (VT.GUARDS || []).map((g) => {
      const hired = hiredG.includes(g.id);
      return `<div class="lot">
        <b>${esc(g.name)}</b> · ${esc(roleName(g.role))} · ${esc(fmtCoins(g.wage))} в день
        <p class="note">${esc(g.terms)}</p>
        ${hired
          ? `<button class="btn ghost" data-ui="fire-guard" data-id="${esc(g.id)}">Отпустить</button>`
          : `<div class="row">
              <button class="btn" data-ui="hire-guard" data-id="${esc(g.id)}" data-mode="trip">На рейс</button>
              <button class="btn ghost" data-ui="hire-guard" data-id="${esc(g.id)}" data-mode="retain">На содержание</button>
            </div>`}
      </div>`;
    }).join("");
    const pool = VT.TRADER_HIRE || [];
    const hireTraders = pool.map((t) => {
      const hired = hiredT.includes(t.id);
      return `<div class="lot">
        <b>${esc(t.name)}</b> · ${esc(fmtCoins(t.wage))} в день
        <p class="note">${esc(t.note)}</p>
        ${hired
          ? `<p class="ok">Уже ведёт ваш воз. Приказ — ниже.</p>`
          : `<button class="btn" data-ui="hire-trader" data-id="${esc(t.id)}">Нанять в дом</button>`}
      </div>`;
    }).join("");
    const live = Array.isArray(st.traders || st.hiredTraders) ? (st.traders || st.hiredTraders) : [];
    const orders = live.map((t) => {
      const o = t.orders || {};
      const id = t.id || t.hireId;
      return `<div class="lot">
        <b>Приказ · ${esc(t.name || id)}</b>
        <div class="row" style="align-items:center;margin-top:6px">
          <label class="muted">Откуда ${citySelect("from", o.from || "khleb")}</label>
          <label class="muted">Куда ${citySelect("to", o.to || "vele")}</label>
        </div>
        <div class="row">
          <label class="muted">Купить ${goodSelect("buyGood", o.buyGood || "grain")}</label>
          <label class="muted">Продать ${goodSelect("sellGood", o.sellGood || "grain")}</label>
        </div>
        <div class="row">
          <label class="muted">Казна на закуп <input type="number" name="budget" min="0" step="10" value="${esc(o.budget || 80)}" style="width:90px"></label>
          <label class="muted">Резерв на пошлину <input type="number" name="reserve" min="0" step="5" value="${esc(o.reserve || 20)}" style="width:90px"></label>
        </div>
        <label class="muted"><input type="checkbox" name="escort"${o.escort ? " checked" : ""}> Сопровождение стражей</label>
        <div><label class="muted">Коль ряды заперты
          <select name="ifClosed">
            <option value="wait"${o.ifClosed === "wait" ? " selected" : ""}>ждать у ворот</option>
            <option value="return"${o.ifClosed === "return" ? " selected" : ""}>вернуть воз</option>
            <option value="local"${o.ifClosed === "local" || o.ifClosed === "sell" ? " selected" : ""}>сбыть на месте</option>
          </select>
        </label></div>
        <button class="btn" data-ui="trader-orders" data-id="${esc(id)}">Скрепить приказ</button>
      </div>`;
    }).join("");
    el.innerHTML = `${closeX()}
      <h2>Наём</h2>
      <p class="note">${info.canHire ? "На постоялом дворе ещё есть люди, которым нечем платить корчмарю." : "Стражу и купцов нанимают у стойки двора. Дойдите до вывески."}</p>
      <h3>Стража</h3>
      ${guards || `<p class="muted">Нет вольных клинков.</p>`}
      <h3>Приказчики</h3>
      ${hireTraders}
      ${orders ? `<h3>Приказы обозам</h3>${orders}` : ""}
      <p class="muted">Дороже — не всегда надёжнее. Дешевле — не всегда предаст. Смотрите условие, не только плату.</p>`;
  }

  /* ——— двор / рабство до покупки ——— */
  function slaveryBox(city) {
    if (!city) return "";
    const rule = city.slavery;
    const tone = rule === "forbid" || rule === "warn" ? "warn" : "";
    const head = rule === "forbid" ? "Дума откажет дому с невольниками." : rule === "warn" ? "Волость смотрит косо." : "Здешний обычай шире городских.";
    return `<div class="lot ${tone}">
      <b>Прежде договора — обычай места.</b>
      <p>${esc(city.rentNote || slaveryRule(rule))}</p>
      <p class="${tone}">${esc(slaveryRule(rule))}</p>
      <p class="muted">${esc(head)} Это читают до того, как возьмут ваши деньги, а не после.</p>
    </div>`;
  }
  function renderProp() {
    const el = $("panel-prop");
    if (!el) return;
    const info = near();
    const st = S();
    const cid = cityIdOf(info.city);
    const city = cityOf(info.city) || (cid && VT.CITIES[cid]);
    const owned = Array.isArray(st.properties) ? st.properties : [];
    const ownedHere = owned.filter((p) => p.city === cid);
    const kinds = ["stall", "shop", "warehouse", "yard"];
    const buyHtml = kinds.map((k) => {
      const def = VT.PROPERTIES[k];
      if (!def) return "";
      const have = ownedHere.some((p) => p.kind === k);
      return `<div class="lot">
        <b>${esc(def.name)}</b> · ${esc(fmtCoins(def.price))}
        <p class="note">${esc(def.desc)}</p>
        ${have
          ? `<p class="ok">Уже ваше в этом городе.</p>`
          : `<button class="btn" data-ui="buy-prop" data-city="${esc(cid || "")}" data-kind="${k}">Заключить договор</button>`}
      </div>`;
    }).join("");
    const manage = owned.map((p) => {
      const stock = p.stock || {};
      const goodsBtns = (VT.GOOD_ORDER || []).map((gid) => {
        const have = cargoQty(gid);
        if (have < 0.2) return "";
        return `<button class="btn ghost" data-ui="stock-prop" data-id="${esc(p.id)}" data-good="${gid}">Оставить ${esc(goodShort(gid))} (${esc(fmtQty(Math.min(have, 8)))})</button>`;
      }).join("");
      const priceRow = Object.keys(stock).filter((k) => stock[k] > 0.05).map((gid) => {
        const pr = (p.prices && p.prices[gid]) || "";
        return `<div class="row" style="align-items:center">
          <span>${esc(goodName(gid))} · ${esc(fmtQty(stock[gid]))}</span>
          <input type="number" min="1" step="1" value="${esc(pr)}" data-price-good="${esc(gid)}" data-prop="${esc(p.id)}" style="width:80px" />
          <button class="btn ghost" data-ui="set-price" data-id="${esc(p.id)}" data-good="${esc(gid)}">Цена</button>
        </div>`;
      }).join("");
      return `<div class="lot">
        <b>${esc(kindName(p.kind))}</b> · ${esc(cityName(p.city))}
        <div>В ларце ${esc(fmtCoins(p.gold || 0))}.</div>
        <button class="btn" data-ui="collect" data-id="${esc(p.id)}">Снять выручку</button>
        <div class="muted" style="margin-top:6px">Оставить товар из воза:</div>
        <div class="row">${goodsBtns || `<span class="muted">В возу нечего ставить на полку.</span>`}</div>
        ${priceRow ? `<div class="muted">Цена для горожан</div>${priceRow}` : ""}
      </div>`;
    }).join("");
    const minesSale = (VT.MINES_FOR_SALE || []).map((m) => {
      const have = (st.mines || []).some((x) => x.id === m.id);
      return `<div class="lot">
        <b>${esc(m.name)}</b> · ${esc(fmtCoins(m.price))}
        <p class="note">${esc(m.path)} Добыча ${esc(fmtQty(m.yield))} в день, крепежа ${esc(fmtQty(m.timberPerDay))}, закром на ${esc(fmtQty(m.storage))}.</p>
        ${have ? `<p class="ok">Жила уже ваша.</p>` : `<button class="btn" data-ui="buy-mine" data-id="${esc(m.id)}">Купить копи</button>`}
      </div>`;
    }).join("");
    const pris = st.prisoners;
    const nPris = typeof pris === "number" ? pris : Array.isArray(pris) ? pris.length : pris ? 1 : 0;
    const mineOpts = (st.mines || []).map((m) => `<button class="btn ghost" data-ui="prisoner" data-act="mine" data-mine="${esc(m.id)}">На копи «${esc(m.name)}»</button>`).join("");
    const prisHtml = nPris
      ? `<div class="lot warn">
          <b>Пленные в обозе: ${esc(fmtQty(nPris))}.</b>
          <p>Отпустить — честь. Сдать городу — деньги и память дум. Послать на копи — добыча и пятно на знамени дома.</p>
          <div class="row">
            <button class="btn" data-ui="prisoner" data-act="release">Отпустить на волю</button>
            <button class="btn ghost" data-ui="prisoner" data-act="city">Сдать в город</button>
            ${mineOpts}
          </div>
        </div>`
      : "";
    el.innerHTML = `${closeX()}
      <h2>Двор${city ? " · " + esc(city.name) : ""}</h2>
      ${city ? slaveryBox(city) : `<p class="note">Дойдите до города, чтобы дума выслушала дом.</p>`}
      <h3>Купить у думы</h3>
      ${cid ? buyHtml : `<p class="muted">Без города договора не будет.</p>`}
      ${info.canMine || cid === "mine" ? `<h3>Жилы у Рудного Дола</h3>${minesSale}` : ""}
      ${owned.length ? `<h3>Ваши дворы</h3>${manage}` : ""}
      ${prisHtml}
      <p class="muted">Лавка кормит, если в ней есть товар и цена не жаднее рынка. Пустые полки — пустой ларец.</p>`;
  }

  /* ——— итог схватки ——— */
  function renderAftermath() {
    const el = $("panel-combat");
    if (!el) return;
    const st = S();
    const a = st.aftermath || st.combatAftermath || st.lastCombat || {};
    const title = a.title || (a.won === false ? "Обоз устоял не весь" : "Схватка стихла");
    const body = a.body || a.text || "Пыль осела. Посчитайте людей, товар и стыд — пока воз ещё на дороге.";
    const loot = a.loot
      ? (typeof a.loot === "string"
        ? a.loot
        : Object.keys(a.loot).map((k) => goodName(k) + " " + fmtQty(a.loot[k])).join(", "))
      : "";
    const pris = a.prisoners != null ? a.prisoners : st.prisoners;
    const nPris = typeof pris === "number" ? pris : Array.isArray(pris) ? pris.length : pris ? 1 : 0;
    const mines = st.mines || [];
    const prisBtns = nPris
      ? `<div class="lot warn">
          <b>Пленных: ${esc(fmtQty(nPris))}.</b>
          <p>Решите сейчас. Цепи в обозе видит вся дорога.</p>
          <div class="row">
            <button class="btn" data-ui="prisoner" data-act="release">Отпустить</button>
            <button class="btn ghost" data-ui="prisoner" data-act="city">Сдать в город</button>
            ${mines.map((m) => `<button class="btn ghost" data-ui="prisoner" data-act="mine" data-mine="${esc(m.id)}">На копи «${esc(m.name)}»</button>`).join("")}
          </div>
        </div>`
      : "";
    el.innerHTML = `${closeX()}
      <h2>${esc(title)}</h2>
      <p class="note">${esc(body)}</p>
      ${a.gold ? `<p>Подобрали ${esc(fmtCoins(a.gold))}.</p>` : ""}
      ${loot ? `<p>С воза шайки: ${esc(loot)}.</p>` : ""}
      ${a.losses ? `<p class="warn">${esc(a.losses)}</p>` : ""}
      ${prisBtns}
      <button class="btn" data-ui="close">Убрать пергамент</button>`;
  }

  /* ——— действия панелей ——— */
  function onHudClick(e) {
    const t = e.target.closest("[data-ui]");
    if (!t) return;
    const act = t.getAttribute("data-ui");
    resumeAudio();
    if (act === "close") {
      closeTopUi();
      return;
    }
    if (act === "open") {
      UI.openPanel(t.getAttribute("data-panel"));
      return;
    }
    if (act === "pick-buy") {
      pickGood(t.getAttribute("data-good"), "buy");
      return;
    }
    if (act === "pick-sell") {
      pickGood(t.getAttribute("data-good"), "sell");
      return;
    }
    if (act === "buy") {
      doBuy();
      return;
    }
    if (act === "sell") {
      doSell();
      return;
    }
    if (act === "dest") {
      setMapDest(t.getAttribute("data-node"));
      return;
    }
    if (act === "pick-dump") {
      dump.good = t.getAttribute("data-good");
      dump.qty = 1;
      UI.renderCargo();
      return;
    }
    if (act === "dump") {
      doDump();
      return;
    }
    if (act === "talk") {
      call("talkOption", t.getAttribute("data-key"));
      clickSound();
      renderTalk();
      UI.refresh();
      return;
    }
    if (act === "hire-guard") {
      call("hireGuard", t.getAttribute("data-id"), t.getAttribute("data-mode"));
      call("saveNow");
      clickSound();
      UI.toast(t.getAttribute("data-mode") === "trip" ? "Страж возьмёт этот рейс. Дальше — новый торг." : "Страж на содержании. Жалованье капает, даже когда воз стоит.");
      renderHire();
      UI.refresh();
      return;
    }
    if (act === "fire-guard") {
      call("fireGuard", t.getAttribute("data-id"));
      clickSound();
      UI.toast("Отпустили с расчётом. Дорога его ещё позовёт — или нет.");
      renderHire();
      return;
    }
    if (act === "hire-trader") {
      call("hireTrader", t.getAttribute("data-id"));
      call("saveNow");
      clickSound();
      UI.toast("Купец принят в дом. Дайте приказ, иначе он будет пить на дворе за ваши деньги.");
      renderHire();
      UI.refresh();
      return;
    }
    if (act === "trader-orders") {
      const box = t.closest(".lot") || t.parentElement;
      const val = (name) => {
        const n = box.querySelector(`[name="${name}"]`);
        if (!n) return null;
        if (n.type === "checkbox") return n.checked;
        if (n.type === "number") return Number(n.value) || 0;
        return n.value;
      };
      call("setTraderOrders", t.getAttribute("data-id"), {
        from: val("from"),
        to: val("to"),
        buyGood: val("buyGood"),
        sellGood: val("sellGood"),
        budget: val("budget"),
        reserve: val("reserve"),
        escort: val("escort"),
        ifClosed: val("ifClosed")
      });
      call("saveNow");
      clickSound();
      UI.toast("Приказ скреплён. Приказчик оставит на пошлину то, что вы ему указали.");
      renderHire();
      return;
    }
    if (act === "buy-prop") {
      const city = t.getAttribute("data-city");
      const kind = t.getAttribute("data-kind");
      call("buyProperty", city, kind);
      call("saveNow");
      coinSound();
      UI.toast("Писец занёс дом в книги. Теперь смотрите, не закроет ли дума ряды за вашу славу.");
      renderProp();
      UI.refresh();
      return;
    }
    if (act === "buy-mine") {
      call("buyMine", t.getAttribute("data-id"));
      call("saveNow");
      coinSound();
      UI.toast("Жила ваша. Без крепежа, провианта и жалования она снова станет ямой.");
      renderProp();
      UI.refresh();
      return;
    }
    if (act === "collect") {
      call("collectShopGold", t.getAttribute("data-id"));
      coinSound();
      UI.toast("Выручку сняли. Пустой ларец приказчика не обижает — его обижает пустая полка.");
      if (panelId === "book") UI.renderBook();
      else renderProp();
      UI.refresh();
      return;
    }
    if (act === "stock-prop") {
      const gid = t.getAttribute("data-good");
      const q = Math.min(8, Math.max(1, Math.floor(cargoQty(gid))));
      call("stockProperty", t.getAttribute("data-id"), gid, q);
      clickSound();
      UI.toast("Оставили «" + goodName(gid) + "» на полке. " + fmtQty(q) + " мер.");
      renderProp();
      UI.refresh();
      return;
    }
    if (act === "set-price") {
      const box = t.closest(".lot");
      const gid = t.getAttribute("data-good");
      const inp = box && box.querySelector(`[data-price-good="${gid}"]`);
      const price = inp ? Number(inp.value) : 0;
      call("setShopPrice", t.getAttribute("data-id"), gid, price);
      clickSound();
      UI.toast("Цену для горожан поставили: " + fmtCoins(price) + " за меру.");
      return;
    }
    if (act === "pay-mine") {
      call("payMineWages", t.getAttribute("data-id"));
      coinSound();
      UI.toast("Жалованье выдано. Свободные руки остаются, пока серебро не кончилось.");
      UI.renderBook();
      UI.refresh();
      return;
    }
    if (act === "supply-mine") {
      const gid = t.getAttribute("data-good");
      const q = Math.min(10, Math.max(1, Math.floor(cargoQty(gid))));
      call("supplyMine", t.getAttribute("data-id"), gid, q);
      clickSound();
      UI.toast("Сгрузили «" + goodName(gid) + "» к копи.");
      UI.renderBook();
      UI.refresh();
      return;
    }
    if (act === "prisoner") {
      const a = t.getAttribute("data-act");
      const mine = t.getAttribute("data-mine") || undefined;
      call("assignPrisoner", a, mine);
      call("saveNow");
      clickSound();
      const msg = {
        release: "Отпустили. Дорога это видела — и думы тоже.",
        city: "Сдали в город. Серебро, быть может, придёт. Слава — уже нет, если город это помнит.",
        mine: "Погнали на копи. Добыча будет, а Хлебный Яр и Велеград закроют вам лавки."
      };
      UI.toast(msg[a] || "Решение записано.");
      if (panelId === "prop") renderProp();
      if (panelId === "combat") renderAftermath();
      UI.refresh();
    }
  }

  function onAuto() {
    resumeAudio();
    clickSound();
    const r = call("requestAutopilot");
    const md = mapData();
    if (!destId(md.dest) && r !== true) UI.openPanel("map");
    else UI.toast("Возница держит курс. Вожжи можно взять в любой миг.");
  }

  function onKey(e, down) {
    if (typingTarget(e.target)) return;
    const code = e.code;
    const bit = down ? 1 : 0;
    let used = false;
    if (code === "KeyW" || code === "ArrowUp") { keys.n = bit; used = true; }
    if (code === "KeyS" || code === "ArrowDown") { keys.s = bit; used = true; }
    if (code === "KeyD" || code === "ArrowRight") { keys.e = bit; used = true; }
    if (code === "KeyA" || code === "ArrowLeft") { keys.w = bit; used = true; }
    if (used && playing()) {
      applyStickFromKeys();
      e.preventDefault();
    }
    if (!down) return;
    resumeAudio();
    if (code === "Space") {
      if (playing()) {
        call("stopCaravan");
        keys.n = keys.s = keys.e = keys.w = 0;
        writeStick(0, 0, false);
        UI.setStickKnob(0, 0);
        UI.toast("Воз стал.");
        e.preventDefault();
      }
      return;
    }
    if (code === "Escape") {
      closeTopUi();
      e.preventDefault();
      return;
    }
    if (code === "Tab") {
      if (playing()) {
        call("combatOrder", "slow");
        UI.toast("Время густеет. Стража ещё может перестроиться.");
        e.preventDefault();
      }
      return;
    }
    if (!playing()) return;
    if (code === "KeyE") { doInteract(); e.preventDefault(); }
    else if (code === "KeyM") { UI.openPanel("map"); e.preventDefault(); }
    else if (code === "KeyI") { UI.openPanel("cargo"); e.preventDefault(); }
    else if (code === "KeyL") { UI.openPanel("book"); e.preventDefault(); }
  }

  UI.bind = function () {
    if (bound) {
      syncContinue();
      if (S().time != null) UI.hideLoad();
      UI.refresh();
      return;
    }
    bound = true;
    writeStick(0, 0, false);
    UI.setStickKnob(0, 0);

    const first = () => resumeAudio();
    document.addEventListener("pointerdown", first, { passive: true });
    document.addEventListener("keydown", first);

    const bn = $("btn-new");
    if (bn) bn.addEventListener("click", () => startNew(false));
    const bs = $("btn-skip-title");
    if (bs) bs.addEventListener("click", () => startNew(true));
    const bc = $("btn-cont");
    if (bc) bc.addEventListener("click", continuePath);

    const stop = $("btn-stop");
    if (stop) stop.addEventListener("click", () => {
      resumeAudio();
      clickSound();
      call("stopCaravan");
      writeStick(0, 0, false);
      UI.setStickKnob(0, 0);
    });
    const auto = $("btn-auto");
    if (auto) auto.addEventListener("click", onAuto);
    const bt = $("btn-trade");
    if (bt) bt.addEventListener("click", () => { resumeAudio(); doInteract(); });
    const bm = $("btn-map");
    if (bm) bm.addEventListener("click", () => { resumeAudio(); UI.openPanel("map"); });
    const bg = $("btn-cargo");
    if (bg) bg.addEventListener("click", () => { resumeAudio(); UI.openPanel("cargo"); });
    const bb = $("btn-book");
    if (bb) bb.addEventListener("click", () => { resumeAudio(); UI.openPanel("book"); });

    const tn = $("tut-next");
    if (tn) tn.addEventListener("click", tutNext);
    const ts = $("tut-skip");
    if (ts) ts.addEventListener("click", tutSkip);

    const orders = $("combat-orders");
    if (orders) {
      orders.addEventListener("click", (e) => {
        const b = e.target.closest("[data-order]");
        if (!b) return;
        resumeAudio();
        clickSound();
        const order = b.getAttribute("data-order");
        call("combatOrder", order);
        const say = {
          cover: "Стража прикрывает возницу.",
          hold: "Держать строй. Возу не метаться.",
          retreat: "Сопровождать отход. Живые дороже клади.",
          slow: "Время густеет — успеете передумать."
        };
        if (say[order]) UI.toast(say[order]);
      });
    }

    const stick = $("stick-area");
    if (stick) {
      stick.addEventListener("pointerdown", onStickDown);
      stick.addEventListener("pointermove", onStickMove);
      stick.addEventListener("pointerup", onStickUp);
      stick.addEventListener("pointercancel", onStickUp);
      stick.addEventListener("lostpointercapture", onStickUp);
    }

    const hud = $("hud");
    if (hud) hud.addEventListener("click", onHudClick);

    window.addEventListener("keydown", (e) => onKey(e, true));
    window.addEventListener("keyup", (e) => onKey(e, false));
    window.addEventListener("blur", () => {
      keys.n = keys.s = keys.e = keys.w = 0;
      if (pointerId == null) {
        writeStick(0, 0, false);
        UI.setStickKnob(0, 0);
      }
    });

    syncContinue();
    if (S().time != null) UI.hideLoad();
    UI.refresh();
    if (hudTimer) clearInterval(hudTimer);
    hudTimer = setInterval(() => UI.refresh(), 250);
  };

  UI._ready = true;
  VT.UI = UI;
})();
