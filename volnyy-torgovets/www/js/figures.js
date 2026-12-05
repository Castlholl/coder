/* Фигуры, животные, дороги и живой край — без героя города всё равно ходят */
(function () {
  const W = VT.World3D;
  const SKINS = [0xe8c4a0, 0xd4a878, 0xc49870, 0xefd0b4, 0xc8a070];
  const HAIR = [0x1a120c, 0x3a2418, 0x5a3a22, 0x6a4a28, 0x8a8a88, 0x2a1810];

  const KINDS = {
    hero:     { cloth: 0x6b3a1e, hat: "brim",  hair: 0x2a1810, belt: true, satchel: true, weapon: "sword", accent: 0xc9a24a },
    driver:   { cloth: 0x5a4030, hat: "cap",   hair: 0x3a2818 },
    woman:    { cloth: 0x6a4a58, hat: "scarf", hair: 0x1a1210, skirt: true },
    peasant:  { cloth: 0x6a5a38, hat: "cap",   hair: 0x3a2418 },
    merchant: { cloth: 0x3e3458, hat: "beret", hair: 0x2a1a10, belt: true },
    bandit:   { cloth: 0x8a6848, hat: "cap",  hair: 0x1a1210, weapon: "axe" },
    slave:    { cloth: 0x8a8070, hat: "none",  hair: 0x2a2018, rope: true, hunch: true },
    scout:    { cloth: 0x3d5a38, hat: "hood",  hair: 0x2a2010, cloak: 0x2a4a28, weapon: "spear" },
    shield:   { cloth: 0x4a5560, hat: "helm",  hair: 0x1a1816, weapon: "sword", kite: true },
    rider:    { cloth: 0x6a4428, hat: "cap",   hair: 0x3a2410, weapon: "spear" },
    miner:    { cloth: 0x5a4a40, hat: "none",  hair: 0x2a2018, dirty: true, weapon: "pick" },
    child:    { cloth: 0x7a5a40, hat: "none",  hair: 0x3a2418, scale: 0.62 },
    overseer: { cloth: 0x4a3020, hat: "brim",  hair: 0x4a4a48, weapon: "staff" }
  };

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  W._col = function (hex, map, rough) {
    return new THREE.MeshStandardMaterial({
      color: hex, map: map || null, roughness: rough == null ? 0.82 : rough, metalness: 0.03,
      bumpMap: map && map.userData && map.userData.bump, bumpScale: map ? 0.045 : 0
    });
  };

  W.makePerson = function (kind, opt) {
    opt = opt || {};
    const def = KINDS[kind] || KINDS.peasant;
    const g = new THREE.Group();
    g.userData.kind = kind;
    g.userData.def = def;
    const rng = mulberry32(((opt.seed || 1) * 9973 + (kind || "p").length * 13) | 0);
    const skinC = opt.skin || SKINS[(rng() * SKINS.length) | 0];
    const hairC = def.hair || HAIR[(rng() * HAIR.length) | 0];
    const clothC = opt.cloth || def.cloth;
    const skin = this._col(skinC, null, 0.52);
    const cloth = this._col(clothC, this.T.canvas, 0.82);
    const leather = this._col(0x5a3a24, this.T.leather, 0.74);
    const hairM = this._col(hairC, null, 0.92);

    const hips = new THREE.Group();
    hips.position.y = 0.48;
    g.add(hips);

    const mkLeg = (x) => {
      const leg = new THREE.Group();
      leg.position.set(x, 0, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 4, 10), cloth);
      thigh.position.y = -0.18;
      leg.add(thigh);
      const boot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), leather);
      boot.scale.set(1, 0.55, 1.25);
      boot.position.set(0, -0.4, 0.02);
      leg.add(boot);
      hips.add(leg);
      return leg;
    };
    g.userData.legL = mkLeg(-0.08);
    g.userData.legR = mkLeg(0.08);

    if (def.skirt) {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.5, 16), cloth);
      skirt.position.y = 0.38;
      g.add(skirt);
    }

    const hipsBall = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), cloth);
    hipsBall.scale.set(1.15, 0.7, 0.85);
    hipsBall.position.y = 0.5;
    g.add(hipsBall);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.26, 6, 14), cloth);
    torso.position.y = 0.76;
    g.add(torso);
    g.userData.torso = torso;

    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), cloth);
    shoulders.scale.set(1.55, 0.52, 0.78);
    shoulders.position.y = 0.96;
    g.add(shoulders);

    if (def.belt) {
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16), leather);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.56;
      g.add(belt);
    }
    if (def.satchel) {
      const bag = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), leather);
      bag.scale.set(0.85, 1.1, 0.55);
      bag.position.set(0.18, 0.64, 0.04);
      g.add(bag);
    }
    if (def.cloak) {
      const cl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.4), this._col(def.cloak, this.T.canvas, 0.88));
      cl.position.set(0, 0.78, -0.1);
      cl.scale.set(1.15, 1.3, 0.7);
      g.add(cl);
    }

    const mkArm = (x, rot) => {
      const arm = new THREE.Group();
      arm.position.set(x, 0.94, 0);
      const u = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.26, 4, 10), cloth);
      u.position.y = -0.16;
      arm.add(u);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skin);
      hand.position.y = -0.34;
      arm.add(hand);
      arm.rotation.z = rot;
      g.add(arm);
      return arm;
    };
    g.userData.armL = mkArm(-0.2, 0.14);
    g.userData.armR = mkArm(0.2, -0.14);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 14), skin);
    head.position.y = 1.14;
    g.add(head);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), skin);
    nose.scale.set(0.7, 0.7, 1.15);
    nose.position.set(0, 1.12, 0.12);
    g.add(nose);
    const eyeM = this._col(0x2a2218, null, 0.45);
    for (const sx of [-0.04, 0.04]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), eyeM);
      eye.position.set(sx, 1.16, 0.11);
      g.add(eye);
    }
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 10), hairM);
    hair.position.y = 1.2;
    hair.scale.set(1.05, 0.72, 1.08);
    g.add(hair);

    this._hat(g, def.hat, leather, cloth, hairM);

    if (def.weapon) this._weapon(g, def.weapon);
    if (def.kite) this._kite(g);
    if (def.rope) {
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 12), this._col(0x8a7048, null, 0.9));
      rope.position.set(0, 0.58, 0.12);
      rope.rotation.x = 1.2;
      g.add(rope);
    }
    if (def.hunch) {
      torso.rotation.x = 0.28;
      head.position.z = 0.06;
    }
    if (def.dirty) cloth.color.offsetHSL(0, -0.05, -0.08);
    if (def.accent) {
      const sash = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 14), this._col(def.accent, this.T.canvas, 0.65));
      sash.rotation.z = 0.6;
      sash.position.y = 0.78;
      g.add(sash);
    }

    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), this.mats.shadow);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    g.add(sh);

    if (def.scale) g.scale.setScalar(def.scale);
    else g.scale.setScalar(1.12);
    g.userData.walk = 0;
    if (this._cast) this._cast(g);
    return g;
  };

  W._hat = function (g, type, leather, cloth, hairM) {
    if (!type || type === "none") return;
    if (type === "brim") {
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), leather);
      crown.position.y = 1.24;
      g.add(crown);
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 20), leather);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = 1.18;
      g.add(brim);
    } else if (type === "cap") {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), cloth);
      cap.position.y = 1.2;
      g.add(cap);
    } else if (type === "scarf") {
      const sc = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), cloth);
      sc.position.y = 1.18;
      g.add(sc);
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.18, 4, 8), cloth);
      tail.position.set(0.12, 1.02, -0.02);
      g.add(tail);
    } else if (type === "hood") {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), leather);
      hood.position.set(0, 1.22, -0.03);
      g.add(hood);
    } else if (type === "beret") {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), cloth);
      b.scale.set(1.15, 0.35, 1.15);
      b.position.set(0.02, 1.26, 0);
      b.rotation.z = 0.18;
      g.add(b);
    } else if (type === "helm") {
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), this._col(0x8a8a90, null, 0.32));
      helm.position.y = 1.2;
      helm.scale.y = 0.78;
      g.add(helm);
      const nasal = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.08, 3, 6), this._col(0x6a6a70, null, 0.32));
      nasal.position.set(0, 1.12, 0.12);
      g.add(nasal);
    }
  };

  W._weapon = function (g, type) {
    const hold = g.userData.armR;
    if (!hold) return;
    let w;
    if (type === "sword") {
      w = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.55, 0.06), this._col(0xb0b4bc, null, 0.28));
      blade.position.y = -0.55;
      w.add(blade);
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.04), this._col(0x4a3020, this.T.leather, 0.7));
      hilt.position.y = -0.28;
      w.add(hilt);
    } else if (type === "axe") {
      w = new THREE.Group();
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.7, 5), this.mats.wood);
      haft.position.y = -0.5;
      w.add(haft);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.04), this._col(0x8a8a90, null, 0.32));
      blade.position.set(0.1, -0.72, 0);
      w.add(blade);
    } else if (type === "spear") {
      w = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.45, 5), this.mats.wood);
      shaft.position.y = -0.55;
      w.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 5), this._col(0xb0b4bc, null, 0.3));
      tip.position.y = -1.28;
      w.add(tip);
    } else if (type === "pick") {
      w = new THREE.Group();
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.7, 5), this.mats.wood);
      haft.position.y = -0.48;
      w.add(haft);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.05), this._col(0x5a5a60, null, 0.35));
      head.position.y = -0.78;
      w.add(head);
    } else if (type === "staff") {
      w = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.2, 5), this.mats.wood);
      w.position.y = -0.5;
    }
    if (w) {
      w.position.y = -0.02;
      w.rotation.x = 0.15;
      hold.add(w);
      g.userData.weapon = w;
    }
  };

  W._kite = function (g) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.42);
    sh.lineTo(0.26, 0.12);
    sh.lineTo(0.16, -0.32);
    sh.lineTo(0, -0.48);
    sh.lineTo(-0.16, -0.32);
    sh.lineTo(-0.26, 0.12);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 });
    const m = new THREE.Mesh(geo, this._col(0x5a3030, this.T.canvas, 0.7));
    m.position.set(-0.28, 0.7, 0.12);
    m.rotation.y = 0.4;
    g.add(m);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), this._col(0xc9a24a, null, 0.35));
    boss.position.set(-0.26, 0.78, 0.16);
    g.add(boss);
  };

  W.makeMounted = function (kind, opt) {
    const g = new THREE.Group();
    const horse = this._horse(opt && opt.horse || 0x4a3020);
    g.add(horse);
    const p = this.makePerson(kind || "rider", opt);
    p.position.set(0, 0.72, 0.05);
    p.scale.setScalar(0.88);
    if (p.userData.legL) {
      p.userData.legL.rotation.x = 0.95;
      p.userData.legR.rotation.x = 0.95;
      p.userData.sitting = true;
    }
    g.add(p);
    g.userData.rider = p;
    g.userData.horse = horse;
    g.userData.mounted = true;
    return g;
  };

  W.animatePerson = function (g, t, moving) {
    if (!g || !g.userData || g.userData.sitting) return;
    const swing = moving ? Math.sin(t * 7.5) * 0.55 : Math.sin(t * 1.4) * 0.04;
    if (g.userData.legL) g.userData.legL.rotation.x = swing;
    if (g.userData.legR) g.userData.legR.rotation.x = -swing;
    if (g.userData.armL) g.userData.armL.rotation.x = -swing * 0.65;
    if (g.userData.armR) g.userData.armR.rotation.x = swing * 0.65;
  };

  W._cow = function (s) {
    s = s || 1;
    const g = new THREE.Group();
    const mat = this._col(0xc49a68, null, 0.72);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2 * s, 0.42 * s, 5, 12), mat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.48 * s;
    g.add(body);
    const spots = new THREE.Mesh(new THREE.SphereGeometry(0.12 * s, 10, 8), this._col(0xf4ece0, null, 0.88));
    spots.position.set(0.1 * s, 0.58 * s, 0.08 * s);
    g.add(spots);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 12, 10), mat);
    head.scale.set(0.9, 0.85, 1.15);
    head.position.set(0, 0.58 * s, 0.52 * s);
    g.add(head);
    for (const sx of [-0.1, 0.1]) {
      const hn = new THREE.Mesh(new THREE.CapsuleGeometry(0.018 * s, 0.1 * s, 3, 6), this._col(0xefe4d0, null, 0.45));
      hn.position.set(sx * s, 0.72 * s, 0.48 * s);
      hn.rotation.z = sx > 0 ? -0.55 : 0.55;
      g.add(hn);
    }
    for (const p of [[-0.12, 0.22, -0.24], [0.12, 0.22, -0.24], [-0.12, 0.22, 0.24], [0.12, 0.22, 0.24]]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.045 * s, 0.28 * s, 3, 8), mat);
      leg.position.set(p[0] * s, p[1] * s, p[2] * s);
      g.add(leg);
    }
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.42 * s, 12), this.mats.shadow);
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
    if (this._cast) this._cast(g);
    return g;
  };

  W._sheep = function () {
    const g = new THREE.Group();
    const wool = this._col(0xf4f0e8, this.T.canvas, 0.95);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), wool);
    body.position.y = 0.32; body.scale.set(1, 0.85, 1.3); g.add(body);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), wool);
    puff.position.set(0, 0.4, -0.08); g.add(puff);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), this._col(0x3a322c, null, 0.75));
    head.position.set(0, 0.38, 0.28); g.add(head);
    for (const p of [[-0.08, 0.12, -0.12], [0.08, 0.12, -0.12], [-0.08, 0.12, 0.12], [0.08, 0.12, 0.12]]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.12, 3, 6), this._col(0x2a2420, null, 0.8));
      leg.position.set(p[0], p[1], p[2]); g.add(leg);
    }
    if (this._cast) this._cast(g);
    return g;
  };

  W._pig = function () {
    const g = new THREE.Group();
    const mat = this._col(0xe0b0a0, null, 0.62);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mat);
    body.position.y = 0.22; body.scale.set(1, 0.78, 1.45); g.add(body);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat);
    snout.scale.set(1, 0.8, 1.1); snout.position.set(0, 0.22, 0.28); g.add(snout);
    for (const p of [[-0.07, 0.1, -0.1], [0.07, 0.1, -0.1], [-0.07, 0.1, 0.1], [0.07, 0.1, 0.1]]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.1, 3, 6), mat);
      leg.position.set(p[0], p[1], p[2]); g.add(leg);
    }
    if (this._cast) this._cast(g);
    return g;
  };

  W._chicken = function () {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), this._col(0xf6f2ea, null, 0.75));
    body.position.y = 0.14; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), this._col(0xf6f2ea, null, 0.75));
    head.position.set(0, 0.22, 0.06); g.add(head);
    const comb = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), this._col(0xc03028, null, 0.65));
    comb.scale.set(0.6, 1.4, 0.7);
    comb.position.set(0, 0.27, 0.06); g.add(comb);
    const beak = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), this._col(0xe0a030, null, 0.45));
    beak.scale.set(0.6, 0.5, 1.4); beak.position.set(0, 0.21, 0.1); g.add(beak);
    return g;
  };

  W._dog = function () {
    const g = new THREE.Group();
    const mat = this._col(0xa06a38, null, 0.72);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.18, 4, 10), mat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.2; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat);
    head.scale.set(0.9, 0.85, 1.2);
    head.position.set(0, 0.24, 0.18); g.add(head);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.1, 3, 6), mat);
    tail.position.set(0, 0.26, -0.18); tail.rotation.x = 0.9; g.add(tail);
    for (const p of [[-0.05, 0.1, -0.08], [0.05, 0.1, -0.08], [-0.05, 0.1, 0.08], [0.05, 0.1, 0.08]]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.08, 3, 6), mat);
      leg.position.set(p[0], p[1], p[2]); g.add(leg);
    }
    if (this._cast) this._cast(g);
    return g;
  };

  W._mule = function () {
    const h = this._horse(0xb89a70);
    h.scale.set(0.82, 0.78, 0.85);
    return h;
  };

  W._campfire = function (x, z) {
    const g = new THREE.Group();
    const y = this.height(x, z);
    for (let i = 0; i < 7; i++) {
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), this.mats.stone);
      const a = i * Math.PI * 2 / 7;
      st.position.set(Math.cos(a) * 0.38, 0.08, Math.sin(a) * 0.38);
      g.add(st);
    }
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), this.mats.wood);
    log.rotation.z = 1.1; log.position.y = 0.1; g.add(log);
    const log2 = log.clone(); log2.rotation.y = 1.2; g.add(log2);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.48, 5),
      new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.88 })
    );
    flame.position.y = 0.38; g.add(flame);
    const glow = new THREE.PointLight(0xff7030, 2.1, 9);
    glow.position.y = 0.5; g.add(glow);
    g.userData.flame = flame;
    g.userData.light = glow;
    g.position.set(x, y, z);
    this.root.add(g);
    this.fires = this.fires || [];
    this.fires.push(g);
    return g;
  };

  W._roads = function () {
    const seen = new Set();
    const dirt = this.mats.dirt;
    const rut = this.mats.rut;
    for (const e of VT.EDGES) {
      const a = VT.NODES[e[0]], b = VT.NODES[e[1]];
      if (!a || !b) continue;
      const key = e[0] < e[1] ? e[0] + "|" + e[1] : e[1] + "|" + e[0];
      if (seen.has(key)) continue;
      seen.add(key);
      const kind = e[2];
      if (kind === "bridge" || kind === "ferry") continue;
      const hw = kind === "forest" || kind === "pass" ? 0.52 : kind === "ford" ? 0.95 : kind === "meadow" ? 0.7 : 0.78;
      this._strip(a.x, a.z, b.x, b.z, hw, dirt, 0.04);
      this._strip(a.x, a.z, b.x, b.z, hw * 0.18, rut, 0.055);
    }
  };

  W._strip = function (ax, az, bx, bz, hw, mat, yoff) {
    const len = Math.hypot(bx - ax, bz - az);
    const segs = Math.max(3, (len / 2.4) | 0);
    const pos = [], idx = [], uv = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const dx = bx - ax, dz = bz - az;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l;
      const y = this.height(x, z) + yoff;
      pos.push(x + nx * hw, y, z + nz * hw, x - nx * hw, y, z - nz * hw);
      uv.push(0, t * len * 0.35, 1, t * len * 0.35);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.root.add(new THREE.Mesh(geo, mat));
  };

  W._addLife = function (mesh, x, z, kind, waypoints, speed) {
    mesh.position.set(x, this.height(x, z), z);
    this.dyn.add(mesh);
    this.life = this.life || [];
    this.life.push({
      mesh, kind, x, z,
      heading: Math.random() * 6,
      waypoints: waypoints || [],
      i: 0,
      speed: speed || 0.45,
      wait: Math.random() * 3,
      phase: 0
    });
    return mesh;
  };

  W._orbit = function (cx, cz, r, n) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
      pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
    }
    return pts;
  };

  W._life = function () {
    this.life = [];
    const rng = mulberry32(404);
    const folk = ["peasant", "woman", "merchant", "child", "peasant", "woman"];

    const cityFolk = (id, n, r, ox, oz) => {
      const c = VT.CITIES[id];
      const cx = c.x + (ox || 0), cz = c.z + (oz || 0);
      for (let i = 0; i < n; i++) {
        const kind = folk[(rng() * folk.length) | 0];
        const ang = rng() * 6.28;
        const rad = 1.2 + rng() * r;
        const x = cx + Math.cos(ang) * rad, z = cz + Math.sin(ang) * rad;
        this._addLife(this.makePerson(kind, { seed: i + id.length * 17 }), x, z, kind, this._orbit(cx, cz, 1.6 + rng() * r, 5 + ((rng() * 3) | 0)), 0.35 + rng() * 0.25);
      }
    };

    const folkN = function (n) {
      const s = (VT.quality && VT.quality.folkScale) || 1;
      return Math.max(2, Math.round(n * s));
    };
    cityFolk("khleb", folkN(14), 3.4, 0, 4.6);
    cityFolk("salt", folkN(7), 3.2, 0, 1.5);
    cityFolk("port", folkN(10), 3.6, 0, -3.2);
    cityFolk("forest", folkN(8), 3.2, 0, 1.2);
    cityFolk("mine", folkN(5), 2.8, -1, -2);
    cityFolk("forge", folkN(8), 3.2, 0, -1);
    cityFolk("vele", folkN(16), 3.8, 0, -5.2);

    const kh = VT.CITIES.khleb;
    for (let i = 0; i < 5; i++) {
      const x = kh.x - 12 + i * 2.4, z = kh.z + 8 + (i % 2) * 1.6;
      this._addLife(this._cow(0.9 + rng() * 0.25), x, z, "cow", this._orbit(x, z, 2.4, 4), 0.18);
    }
    for (let i = 0; i < 7; i++) {
      const x = kh.x + 8 + rng() * 6, z = kh.z + 6 + rng() * 5;
      this._addLife(this._sheep(), x, z, "sheep", this._orbit(x, z, 1.8, 4), 0.22);
    }
    for (let i = 0; i < 8; i++) {
      const x = kh.x - 2 + rng() * 5, z = kh.z + 3.5 + rng() * 3;
      this._addLife(this._chicken(), x, z, "chicken", this._orbit(x, z, 1.2, 5), 0.4);
    }
    this._addLife(this._dog(), kh.x + 1.2, kh.z + 4.2, "dog", this._orbit(kh.x, kh.z + 4, 3, 6), 0.7);
    this._addLife(this._pig(), kh.x - 4.2, kh.z - 3.4, "pig", this._orbit(kh.x - 4, kh.z - 3, 1.6, 4), 0.2);

    const mine = VT.CITIES.mine;
    for (let i = 0; i < 7; i++) {
      const x = mine.x + 2.2 + (i % 3) * 1.1, z = mine.z + 0.6 + Math.floor(i / 3) * 1.3;
      this._addLife(this.makePerson("slave", { seed: 40 + i }), x, z, "slave", [
        { x: mine.x + 3.2, z: mine.z + 1.6 },
        { x: mine.x + 5.4, z: mine.z + 3.2 },
        { x: mine.x + 3.4, z: mine.z + 4.4 },
        { x: mine.x + 1.6, z: mine.z + 2.2 }
      ], 0.28);
    }
    this._addLife(this.makePerson("overseer", { seed: 9 }), mine.x + 2.4, mine.z + 2.0, "overseer", this._orbit(mine.x + 3, mine.z + 2, 2, 4), 0.32);
    for (let i = 0; i < 3; i++) {
      this._addLife(this._mule(), mine.x - 3 + i * 1.5, mine.z + 3.4, "mule", this._orbit(mine.x - 2, mine.z + 3.5, 2.2, 4), 0.3);
    }

    for (const id of ["camp_west", "camp_forest", "camp_pass"]) {
      const n = VT.NODES[id];
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2;
        this._addLife(this.makePerson("bandit", { seed: 70 + i + id.length }), n.x + Math.cos(a) * 1.4, n.z + Math.sin(a) * 1.4, "bandit", this._orbit(n.x, n.z, 1.6, 4), 0.2);
      }
    }

    const port = VT.CITIES.port;
    for (let i = 0; i < 4; i++) {
      this._addLife(this.makePerson("peasant", { seed: 120 + i, cloth: 0x4a5a68 }), port.x - 3 + i * 1.6, port.z - 1.4, "docker", [
        { x: port.x - 4 + i, z: port.z - 1.2 },
        { x: port.x - 4 + i, z: port.z + 1.6 }
      ], 0.4);
    }

    const forge = VT.CITIES.forge;
    for (let i = 0; i < 3; i++) {
      this._addLife(this.makePerson("miner", { seed: 200 + i, cloth: 0x5a4038 }), forge.x - 1 + i, forge.z + 0.4, "smith", this._orbit(forge.x, forge.z, 2, 4), 0.22);
    }

    const ways = [
      ["khleb", "inn_bridge"], ["port", "vele"], ["vele", "forest"],
      ["khleb", "v_west"], ["forge", "vele"], ["salt", "inn_salt"]
    ];
    ways.forEach((pair, i) => {
      const a = VT.NODES[pair[0]], b = VT.NODES[pair[1]];
      const t = 0.35 + (i % 3) * 0.12;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const kind = i % 2 ? "merchant" : "peasant";
      this._addLife(this.makePerson(kind, { seed: 300 + i }), x, z, "wayfarer", [
        { x: a.x, z: a.z }, { x: b.x, z: b.z }
      ], 0.42);
    });
  };

  W.tickLife = function (dt) {
    if (!this.life) return;
    this._animT = (this._animT || 0) + dt;
    const t = this._animT;
    for (const a of this.life) {
      if (a.wait > 0) {
        a.wait -= dt;
        this.animatePerson(a.mesh, t + a.x, false);
        continue;
      }
      const pts = a.waypoints;
      if (!pts.length) {
        this.animatePerson(a.mesh, t, false);
        continue;
      }
      const p = pts[a.i % pts.length];
      const dx = p.x - a.x, dz = p.z - a.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d < 0.35) {
        a.i++;
        a.wait = a.kind === "chicken" ? 0.2 : 0.6 + Math.random() * 1.8;
        continue;
      }
      const spd = a.speed;
      a.x += (dx / d) * spd * dt;
      a.z += (dz / d) * spd * dt;
      a.heading = Math.atan2(dx, dz);
      a.mesh.position.set(a.x, this.height(a.x, a.z), a.z);
      a.mesh.rotation.y = a.heading;
      this.animatePerson(a.mesh, t + a.x, true);
      if (a.kind === "chicken") a.mesh.position.y += Math.abs(Math.sin(t * 10 + a.x)) * 0.04;
    }
  };

  W.setView = function (mode, x, z) {
    const modes = {
      world:    { fr: 6.6,  y: 9.4,  z: 12.6, lookY: 0.55, x: 0.4 },
      mid:      { fr: 4.6,  y: 7.2,  z: 9.4,  lookY: 0.6,  x: 0.3 },
      close:    { fr: 2.6,  y: 3.8,  z: 5.4,  lookY: 0.75, x: 0.8 },
      portrait: { fr: 1.7,  y: 1.65, z: 2.55, lookY: 0.95, x: 1.35 },
      wide:     { fr: 15,   y: 22,   z: 26,   lookY: 0.4,  x: 2 }
    };
    const v = modes[mode] || modes.world;
    this._view = v;
    this.frustum = v.fr;
    this.resize();
    if (this.scene && this.scene.fog) {
      if (mode === "portrait" || mode === "close") {
        this.scene.fog.near = 8; this.scene.fog.far = 28;
      } else if (mode === "wide") {
        this.scene.fog.near = 48; this.scene.fog.far = 140;
      } else {
        this.scene.fog.near = 36; this.scene.fog.far = 95;
      }
    }
    if (x != null) {
      this.camTarget.set(x, 0, z);
      this.camera.position.set(x + v.x, v.y, z + v.z);
      this.camera.lookAt(x, v.lookY, z);
    }
  };

  W.lockCam = function (x, z, mode) {
    this._lock = true;
    this.setView(mode || "mid", x, z);
  };
  W.unlockCam = function () {
    this._lock = false;
    this.setView("world");
  };
})();
