/* Экономика, погода, время, сведения, баржи, конкуренты */
window.VT = window.VT || {};

VT.Sim = {
  init(S) {
    S.time = S.time || 6.2 * 60; // утро, минуты
    S.day = S.day || 1;
    S.weather = S.weather || { rain: 0, name: "ясно" };
    S.cities = S.cities || {};
    for (const id of VT.CITY_IDS) {
      const c = VT.CITIES[id];
      if (!S.cities[id]) {
        S.cities[id] = {
          stock: Object.assign({}, c.stock0),
          lastBarge: 0,
          forgeSlow: 0,
          salesLog: [],
          slaveBan: false
        };
      }
    }
    S.knowledge = S.knowledge || { prices: {}, hazards: {}, notes: [] };
    S.roadEvents = S.roadEvents || [];
    S.npcs = S.npcs || [];
    S.bandits = S.bandits || this._defaultBandits();
    S.barges = S.barges || { next: S.time + 40, atPort: false };
    S.marketsOpen = true;
  },

  _defaultBandits() {
    return {
      west: { name:"Соляники", camp:"camp_west", hp:28, max:28, size:3, want:"salt", loot:0.4, cool:0 },
      forest:{ name:"Чернолесская шайка", camp:"camp_forest", hp:40, max:40, size:5, want:"cloth", loot:0.55, cool:0 },
      pass: { name:"Перевальные", camp:"camp_pass", hp:36, max:36, size:4, want:"ore", loot:0.5, cool:0 }
    };
  },

  hour(S) { return (S.time / 60) % 24; },
  clock(S) {
    const h = Math.floor(this.hour(S));
    const m = Math.floor(S.time % 60);
    return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`;
  },
  isNight(S) { const h = this.hour(S); return h < 5.5 || h > 20.5; },

  tick(S, dt) {
    const speed = S.paused ? 0 : (S.combat ? S.slowMo : 1);
    const worldDt = dt * speed;
    S.time += worldDt * S.timeScale;
    const newDay = Math.floor(S.time / (24 * 60)) + 1;
    if (newDay !== S.day) {
      S.day = newDay;
      this._daily(S);
    }
    this._weather(S, worldDt);
    S._econAcc = (S._econAcc || 0) + worldDt;
    if (S._econAcc > 8) {
      this._economy(S, S._econAcc / 60);
      S._econAcc = 0;
    }
    this._barges(S);
    this._banditRegen(S, worldDt);
  },

  _weather(S, dt) {
    S._wacc = (S._wacc || 0) + dt;
    if (S._wacc > 20) {
      S._wacc = 0;
      const r = Math.random();
      if (S.weather.rain > 0.4) S.weather.rain = Math.max(0, S.weather.rain - 0.25);
      else if (r < 0.18) S.weather.rain = 0.55 + Math.random() * 0.4;
      else S.weather.rain *= 0.5;
      S.weather.name = S.weather.rain > 0.6 ? "ливень" : S.weather.rain > 0.25 ? "морось" : this.isNight(S) ? "ночь" : "ясно";
    }
  },

  _daily(S) {
    for (const id of VT.CITY_IDS) {
      const st = S.cities[id];
      if (st.salesLog.length > 12) st.salesLog = st.salesLog.slice(-8);
    }
    if (S.reputation && S.reputation.slavery > 0) {
      for (const id of VT.CITY_IDS) {
        if (VT.CITIES[id].slavery === "forbid" && S.reputation.slavery >= 1) {
          S.cities[id].slaveBan = true;
        }
      }
    }
  },

  _economy(S, hours) {
    for (const id of VT.CITY_IDS) {
      const def = VT.CITIES[id];
      const st = S.cities[id];
      let forgeMul = 1;
      if (id === "forge") {
        const ore = st.stock.ore || 0;
        const ch = st.stock.charcoal || 0;
        forgeMul = Math.min(1, ore / 8) * Math.min(1, ch / 6);
        st.forgeSlow = forgeMul < 0.45;
      }
      for (const g of VT.GOOD_ORDER) {
        const prod = (def.prod[g] || 0) * hours * (g === "iron" || g === "tools" ? forgeMul : 1);
        let cons = (def.cons[g] || 0) * hours;
        if (id === "port" && g === "salt") {
          cons *= Math.min(1.6, 0.4 + (st.stock.fish || 0) / 20);
        }
        st.stock[g] = Math.max(0, (st.stock[g] || 0) + prod - cons);
        const cap = (def.target[g] || 20) * 3;
        if (st.stock[g] > cap) st.stock[g] = cap;
      }
      // конкуренты в Велеграде снимают сливки
      if (id === "vele") {
        for (const g of ["fish","salted_fish","cloth","tools"]) {
          st.stock[g] = Math.max(4, (st.stock[g] || 0) - hours * 0.7);
        }
      }
    }
    this._propertiesConsume(S, hours);
    this._mines(S, hours);
  },

  _propertiesConsume(S, hours) {
    if (!S.properties) return;
    for (const p of S.properties) {
      const st = S.cities[p.city];
      if (!st) continue;
      if (p.kind === "shop" || p.kind === "stall") {
        const stock = p.stock || {};
        for (const g of Object.keys(stock)) {
          if (stock[g] <= 0) continue;
          const demand = (VT.CITIES[p.city].cons[g] || 0.2) * hours * (p.kind === "shop" ? 1.4 : 0.6);
          const sold = Math.min(stock[g], demand);
          const price = p.prices && p.prices[g] ? p.prices[g] : this.price(S, p.city, g) * 1.08;
          stock[g] -= sold;
          const gold = sold * price;
          p.gold = (p.gold || 0) + gold;
          p.soldToday = (p.soldToday || 0) + sold;
          st.stock[g] = (st.stock[g] || 0) + sold * 0.15;
        }
      }
    }
  },

  _mines(S, hours) {
    if (!S.mines) return;
    for (const m of S.mines) {
      const labor = (m.free || 0) + (m.slaves || 0) * 0.85;
      const staff = Math.max(0.15, labor / 8);
      const toolsOk = (m.tools || 0) > 0.2;
      const foodOk = (m.provisions || 0) > 0.2;
      const timberOk = (m.timber || 0) > m.timberPerDay * 0.3;
      let work = staff * (toolsOk ? 1 : 0.25) * (foodOk ? 1 : 0.4) * (timberOk ? 1 : 0.35);
      if (m.slaves > 0) {
        m.unrest = (m.unrest || 0) + hours * 0.04 * m.slaves / Math.max(1, m.overseers || 0);
        if (Math.random() < m.unrest * 0.02 * hours) {
          const run = Math.min(m.slaves, 1 + (Math.random()*2|0));
          m.slaves -= run;
          m.unrest *= 0.5;
          S.knowledge.notes.unshift({ t:S.time, text:`С копи «${m.name}» бежали ${run} невольник(а).` });
        }
      }
      const produced = m.yield * work * hours;
      m.ore = Math.min(m.storage, (m.ore || 0) + produced);
      m.timber = Math.max(0, (m.timber || 0) - m.timberPerDay * work * hours);
      m.provisions = Math.max(0, (m.provisions || 0) - 0.35 * labor * hours);
      m.tools = Math.max(0, (m.tools || 0) - 0.12 * work * hours);
      m.wagesDue = (m.wagesDue || 0) + (m.free || 0) * 1.4 * hours;
      m.lastYield = produced;
    }
  },

  _barges(S) {
    if (S.time > S.barges.next) {
      const st = S.cities.port;
      const kind = Math.random();
      if (kind < 0.45) {
        st.stock.fish = (st.stock.fish || 0) + 28 + Math.random() * 18;
        st.stock.salt = Math.max(2, (st.stock.salt || 0) - 8);
        S.knowledge.notes.unshift({ t:S.time, text:"К Пристани подошла баржа с рыбой. Дворы ищут соль." });
      } else if (kind < 0.75) {
        st.stock.grain = (st.stock.grain || 0) + 20;
        st.stock.cloth = (st.stock.cloth || 0) + 8;
        S.knowledge.notes.unshift({ t:S.time, text:"Баржа разгружает зерно и тюки ткани у кранов Пристани." });
      } else {
        st.stock.fish = Math.max(0, (st.stock.fish || 0) - 12);
        st.stock.salted_fish = (st.stock.salted_fish || 0) + 16;
        S.knowledge.notes.unshift({ t:S.time, text:"Рыбные дворы засолили улов. Солёной рыбы стало больше." });
      }
      S.barges.next = S.time + 35 + Math.random() * 50;
      S.barges.atPort = true;
      S.barges.until = S.time + 8;
    }
    if (S.barges.atPort && S.time > S.barges.until) S.barges.atPort = false;
  },

  _banditRegen(S, dt) {
    for (const k of Object.keys(S.bandits)) {
      const b = S.bandits[k];
      if (b.cool > 0) { b.cool -= dt / 60; continue; }
      if (b.hp < b.max) b.hp = Math.min(b.max, b.hp + dt * 0.015);
    }
  },

  price(S, cityId, good, qty) {
    const def = VT.CITIES[cityId];
    const st = S.cities[cityId].stock[good] || 0.01;
    const tgt = def.target[good] || 20;
    const base = def.base[good] || 12;
    const ratio = st / tgt;
    const p0 = base * (0.55 + 0.9 / Math.max(0.25, ratio));
    if (!qty || qty <= 1) return Math.max(1, Math.round(p0 * 10) / 10);
    // убывающая цена партии
    let total = 0;
    let s = st;
    const step = Math.max(0.25, qty / 12);
    let left = qty;
    while (left > 0.001) {
      const q = Math.min(step, left);
      const r = s / tgt;
      const p = base * (0.55 + 0.9 / Math.max(0.25, r));
      total += p * q;
      s += q; // покупка игроком увеличивает запас рынка при продаже — вызывающий инвертирует
      left -= q;
    }
    return total;
  },

  buyCost(S, cityId, good, qty) {
    const def = VT.CITIES[cityId];
    const st = S.cities[cityId].stock[good] || 0.01;
    const tgt = def.target[good] || 20;
    const base = def.base[good] || 12;
    const avail = Math.max(0, st - tgt * 0.08);
    const q = Math.min(qty, avail);
    if (q <= 0) return { gold:0, qty:0 };
    let total = 0, s = st, left = q;
    const step = Math.max(0.25, q / 12);
    while (left > 0.001) {
      const d = Math.min(step, left);
      const r = s / tgt;
      const p = base * (0.55 + 0.9 / Math.max(0.25, r));
      total += p * d;
      s -= d;
      left -= d;
    }
    return { gold: Math.round(total), qty: Math.round(q * 10) / 10 };
  },

  sellRevenue(S, cityId, good, qty) {
    const def = VT.CITIES[cityId];
    const st = S.cities[cityId].stock[good] || 0.01;
    const tgt = def.target[good] || 20;
    const base = def.base[good] || 12;
    let total = 0, s = st, left = qty;
    const step = Math.max(0.25, qty / 12);
    while (left > 0.001) {
      const d = Math.min(step, left);
      const r = s / tgt;
      const p = base * (0.55 + 0.9 / Math.max(0.25, r)) * 1.12;
      total += p * d;
      s += d;
      left -= d;
    }
    return Math.round(total);
  },

  applyBuy(S, cityId, good, qty) {
    const r = this.buyCost(S, cityId, good, qty);
    if (r.qty <= 0) return r;
    S.cities[cityId].stock[good] -= r.qty;
    this.notePrice(S, cityId, good, "saw");
    return r;
  },

  applySell(S, cityId, good, qty) {
    const gold = this.sellRevenue(S, cityId, good, qty);
    S.cities[cityId].stock[good] = (S.cities[cityId].stock[good] || 0) + qty;
    this.notePrice(S, cityId, good, "saw");
    S.cities[cityId].salesLog.push({ t:S.time, good, qty, gold });
    return gold;
  },

  notePrice(S, cityId, good, source) {
    if (!S.knowledge.prices[cityId]) S.knowledge.prices[cityId] = {};
    const p = this.buyCost(S, cityId, good, 1).gold || this.price(S, cityId, good, 1);
    S.knowledge.prices[cityId][good] = { p, t:S.time, source };
  },

  freshness(S, rec) {
    if (!rec) return { label:"нет сведений", age:999 };
    const h = (S.time - rec.t) / 60;
    if (rec.source === "clerk" && h < 8) return { label:"сообщил мой приказчик утром", age:h };
    if (h < 3) return { label:"видел сегодня", age:h };
    if (h < 14) return { label:"видел вчера", age:h };
    if (rec.source === "driver") return { label:"со слов встречного возчика", age:h };
    if (h < 30) return { label:"со слов встречного возчика", age:h };
    return { label:"слухи", age:h };
  },

  sun(S) {
    const h = this.hour(S);
    // 0 ночь .. 1 полдень
    const ang = ((h - 6) / 12) * Math.PI;
    const elev = Math.sin(Math.max(0.02, Math.sin(((h - 5) / 14) * Math.PI)));
    return { elev: Math.max(0.04, elev), az: ang, night: this.isNight(S), rain: S.weather.rain };
  }
};
