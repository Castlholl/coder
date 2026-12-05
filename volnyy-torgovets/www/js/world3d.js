/* Живописный край: двускатные крыши, плоская река, карта-земля, детальная телега */
window.VT = window.VT || {};

VT.World3D = {
  init(renderer, opts) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#8eb4c4");
    this.scene.fog = new THREE.Fog("#8eb4c4", 36, 95);

    const aspect = innerWidth / innerHeight;
    this.frustum = 6.6;
    const fr = this.frustum;
    this.camera = new THREE.OrthographicCamera(-fr * aspect, fr * aspect, fr, -fr, 0.1, 260);
    this.camera.position.set(0, 9.4, 12.6);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0.55, 0);
    this.camTarget = new THREE.Vector3();

    this.sun = new THREE.DirectionalLight(0xffe6c0, 1.7);
    this.sun.position.set(-22, 34, 16);
    const shadows = !!(VT.quality && VT.quality.shadows);
    this.sun.castShadow = shadows;
    if (shadows) {
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.camera.near = 2;
      this.sun.shadow.camera.far = 90;
      this.sun.shadow.camera.left = -20;
      this.sun.shadow.camera.right = 20;
      this.sun.shadow.camera.top = 20;
      this.sun.shadow.camera.bottom = -20;
      this.sun.shadow.bias = -0.0007;
      this.sun.shadow.normalBias = 0.035;
    }
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xeaf4fb, 0x6e5a40, 0.95);
    this.scene.add(this.hemi);
    this.amb = new THREE.AmbientLight(0x8a7a62, shadows ? 0.28 : 0.48);
    this.scene.add(this.amb);
    this.fill = new THREE.DirectionalLight(0xb8cce0, shadows ? 0.32 : 0.55);
    this.fill.position.set(20, 12, -16);
    this.scene.add(this.fill);

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.dyn = new THREE.Group();
    this.scene.add(this.dyn);

    this._clock = 0;
    this.roadWays = {};
    if (!(opts && opts.defer)) {
      this.buildStep("tex");
      this.buildStep("terrain");
      this.buildStep("water");
      this.buildStep("nature");
      this.buildStep("cities");
      this.buildStep("roads");
      this.buildStep("life");
      this.buildStep("wagon");
    }
    return this;
  },

  buildStep(name) {
    if (name === "tex") {
      this.T = VT.TEX.build();
      this.mats = this._mats();
      return;
    }
    if (name === "terrain") { this._terrain(); return; }
    if (name === "water") { this._water(); return; }
    if (name === "nature") { this._nature(); return; }
    if (name === "cities") { this._cities(); return; }
    if (name === "roads") { if (this._roads) this._roads(); return; }
    if (name === "life") { if (this._life) this._life(); return; }
    if (name === "wagon") {
      this.wagonProto = this._makeWagon(true);
      this.wagonProto.visible = false;
      this.scene.add(this.wagonProto);
    }
  },

  _mats() {
    const T = this.T;
    const std = (map, color, rough, metal, bumpScale) => {
      const opts = {
        map, color: color || 0xffffff, roughness: rough == null ? 0.84 : rough, metalness: metal == null ? 0.02 : metal
      };
      if (map && map.userData && map.userData.bump) {
        opts.bumpMap = map.userData.bump;
        opts.bumpScale = bumpScale == null ? 0.06 : bumpScale;
      }
      return new THREE.MeshStandardMaterial(opts);
    };
    return {
      wood: std(T.wood, 0xffffff, 0.72, 0.02, 0.08),
      plaster: std(T.plaster, 0xffffff, 0.88, 0.0, 0.05),
      thatch: std(T.thatch, 0xffffff, 0.95, 0.0, 0.1),
      tile: std(T.tile, 0xffffff, 0.55, 0.04, 0.07),
      stone: std(T.stone, 0xffffff, 0.76, 0.03, 0.09),
      canvas: std(T.canvas, 0xffffff, 0.86, 0.0, 0.04),
      bark: std(T.bark, 0xffffff, 0.95, 0.0, 0.12),
      leaf: std(T.leaf, 0xffffff, 0.78, 0.0, 0.08),
      pine: std(T.pine, 0xffffff, 0.82, 0.0, 0.08),
      sack: std(T.sack, 0xffffff, 0.9, 0.0, 0.06),
      cobble: std(T.cobble, 0xffffff, 0.82, 0.02, 0.08),
      mark: std(T.mark, 0xffffff, 0.55, 0.18, 0.02),
      leather: std(T.leather, 0xffffff, 0.78, 0.02, 0.07),
      dirt: std(T.cobble, 0x9a7a50, 0.96, 0.0, 0.05),
      rut: std(T.cobble, 0x5a4030, 0.98, 0.0, 0.04),
      skin: new THREE.MeshStandardMaterial({ color: 0xe8c4a4, roughness: 0.55, metalness: 0.02 }),
      shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false })
    };
  },

  _cast(obj) {
    if (!(VT.quality && VT.quality.shadows)) return obj;
    obj.traverse((m) => {
      if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
    });
    return obj;
  },

  _roundedBox(w, h, d, r, mat) {
    r = Math.min(r || 0.08, w * 0.22, d * 0.22);
    const hw = w / 2, hd = d / 2;
    const s = new THREE.Shape();
    s.moveTo(-hw + r, -hd);
    s.lineTo(hw - r, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + r);
    s.lineTo(hw, hd - r);
    s.quadraticCurveTo(hw, hd, hw - r, hd);
    s.lineTo(-hw + r, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - r);
    s.lineTo(-hw, -hd + r);
    s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: h,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 3
    });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  },

  height(x, z) {
    let h = 0;
    if (z > 118) h += (z - 118) * 0.07 + Math.sin(x * 0.08) * 0.45;
    if (x > 170 && z > 110) h += 0.9;
    const riverZ = 76 + Math.sin(x * 0.04) * 4;
    const rd = Math.abs(z - riverZ);
    if (rd < 8) h -= (8 - rd) * 0.05;
    if (x < 40 && z > 58 && z < 90) h = Math.min(h, 0.04);
    return Math.max(0, h);
  },

  _terrain() {
    const w = VT.MAP.w, d = VT.MAP.d;
    const q = VT.quality || {};
    const geo = new THREE.PlaneGeometry(w, d, q.terrainW || 200, q.terrainD || 142);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + w / 2;
      const z = pos.getZ(i) + d / 2;
      pos.setY(i, this.height(x, z));
      uv.setXY(i, x / w, z / d);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: this.T.realm, roughness: 0.94, metalness: 0.0
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(w / 2, 0, d / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.ground = mesh;
  },

  _waterMat() {
    return new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        deep: { value: new THREE.Color("#1c4a54") },
        shallow: { value: new THREE.Color("#4e8a8e") }
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 vW;
        varying vec3 vV;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vV = cameraPosition - w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float time;
        uniform vec3 deep;
        uniform vec3 shallow;
        varying vec3 vW;
        varying vec3 vV;
        void main() {
          float w1 = sin(vW.x * 0.55 + time * 0.7);
          float w2 = sin(vW.z * 0.8 + time * 0.5);
          float mixv = 0.5 + 0.5 * (w1 * 0.6 + w2 * 0.4);
          vec3 col = mix(deep, shallow, mixv);
          float fres = pow(1.0 - abs(normalize(vV).y), 2.2);
          col = mix(col, vec3(0.78, 0.88, 0.92), fres * 0.45);
          gl_FragColor = vec4(col, 0.78);
        }`
    });
  },

  _water() {
    this.waterMat = this._waterMat();
    const segs = 140, hw = 3.35;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const x = -6 + (VT.MAP.w + 12) * (i / segs);
      const z = 76 + Math.sin(x * 0.04) * 4 + Math.sin(x * 0.11) * 1.2;
      const tx = 1, tz = Math.cos(x * 0.04) * 0.16;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len, nz = tx / len;
      const y = 0.08;
      pos.push(x + nx * hw, y, z + nz * hw, x - nx * hw, y, z - nz * hw);
      uv.push(0, i / 8, 1, i / 8);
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
    const river = new THREE.Mesh(geo, this.waterMat);
    this.root.add(river);
    this.riverMesh = river;

    for (const p of [[18, 70, 6.4], [30, 80, 4.8], [14, 82, 3.6]]) {
      const g = new THREE.CircleGeometry(p[2], 48);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, this.waterMat);
      m.position.set(p[0], 0.07, p[1]);
      this.root.add(m);
    }
  },

  graphPath(fromId, toId) {
    const adj = {};
    for (const id of Object.keys(VT.NODES)) adj[id] = [];
    for (const e of VT.EDGES) {
      const a = VT.NODES[e[0]], b = VT.NODES[e[1]];
      const dist = Math.hypot(a.x - b.x, a.z - b.z) * (e[3] || 1);
      adj[e[0]].push({ to: e[1], dist, kind: e[2] });
      adj[e[1]].push({ to: e[0], dist, kind: e[2] });
    }
    const dist = { [fromId]: 0 }, prev = {}, edgeKind = {};
    const pq = [{ id: fromId, d: 0 }];
    const seen = new Set();
    while (pq.length) {
      pq.sort((a, b) => a.d - b.d);
      const cur = pq.shift();
      if (seen.has(cur.id)) continue;
      seen.add(cur.id);
      if (cur.id === toId) break;
      for (const n of adj[cur.id]) {
        const nd = cur.d + n.dist;
        if (nd < (dist[n.to] == null ? 1e9 : dist[n.to])) {
          dist[n.to] = nd; prev[n.to] = cur.id; edgeKind[n.to] = n.kind;
          pq.push({ id: n.to, d: nd });
        }
      }
    }
    if (dist[toId] == null) return null;
    const ids = [];
    let c = toId;
    while (c) { ids.push(c); c = prev[c]; }
    ids.reverse();
    const pts = ids.map((id) => {
      const n = VT.NODES[id];
      return { x: n.x, z: n.z, id, kind: edgeKind[id] || "tract", node: n };
    });
    return { ids, pts, dist: dist[toId] };
  },

  nearestNode(x, z) {
    let best = "khleb", bd = 1e9;
    for (const [id, n] of Object.entries(VT.NODES)) {
      const d = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  },

  _box(w, h, d, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.y = h / 2;
    return m;
  },

  _gable(w, d, rh, mat) {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2 - 0.12, 0);
    sh.lineTo(w / 2 + 0.12, 0);
    sh.lineTo(0, rh);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: d + 0.2, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.04, bevelSegments: 3
    });
    geo.translate(0, 0, -(d + 0.2) / 2);
    const m = new THREE.Mesh(geo, mat);
    m.userData.hideable = true;
    return m;
  },

  _house(x, z, opt) {
    const g = new THREE.Group();
    const w = opt.w || 2.2, d = opt.d || 1.8, h = opt.h || 1.55;
    const y = this.height(x, z);
    const wallMat = (opt.stone ? this.mats.stone : this.mats.plaster).clone();
    if (opt.color) wallMat.color = new THREE.Color(opt.color);
    const found = this._roundedBox(w + 0.2, 0.2, d + 0.2, 0.06, this.mats.stone);
    g.add(found);
    const body = this._roundedBox(w, h, d, 0.07, wallMat);
    body.position.y = 0.2;
    g.add(body);
    const timber = this.mats.wood;
    const beam = (bw, bh, bd, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), timber);
      m.position.set(px, py, pz); g.add(m);
    };
    beam(0.09, h, d * 0.98, -w / 2, 0.2 + h / 2, 0);
    beam(0.09, h, d * 0.98, w / 2, 0.2 + h / 2, 0);
    beam(w, 0.08, 0.08, 0, 0.2 + h * 0.55, d / 2);
    beam(w, 0.08, 0.08, 0, 0.2 + h * 0.55, -d / 2);
    if (!opt.plain) {
      beam(0.07, h * 0.9, 0.07, 0, 0.2 + h / 2, d / 2 + 0.01);
    }
    const glass = new THREE.MeshStandardMaterial({ color: 0x8eb8c8, roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.55 });
    const win = (px, pz) => {
      const dark = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.04), glass);
      dark.position.set(px, 0.2 + h * 0.55, pz);
      g.add(dark);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.03), timber);
      fr.position.copy(dark.position); fr.position.z += pz > 0 ? 0.01 : -0.01;
      g.add(fr);
    };
    win(-w * 0.22, d / 2 + 0.02);
    win(w * 0.22, d / 2 + 0.02);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.05), timber);
    door.position.set(0, 0.2 + 0.36, d / 2 + 0.03);
    g.add(door);
    const roofMat = (opt.tile ? this.mats.tile : this.mats.thatch).clone();
    roofMat.transparent = true;
    const roof = this._gable(w, d, h * 0.62, roofMat);
    roof.position.y = 0.2 + h - 0.02;
    g.add(roof);
    if (opt.chimney !== false) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.22), this.mats.stone);
      ch.position.set(w * 0.28, 0.2 + h + h * 0.35, -d * 0.15);
      g.add(ch);
    }
    const sh = new THREE.Mesh(new THREE.CircleGeometry(Math.max(w, d) * 0.7, 12), this.mats.shadow);
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
    g.position.set(x, y, z);
    g.rotation.y = opt.rot || 0;
    this._cast(g);
    this.root.add(g);
    return g;
  },

  _stall(x, z, rot) {
    const g = new THREE.Group();
    const y = this.height(x, z);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.85), this.mats.wood);
    table.position.y = 0.72; g.add(table);
    for (const s of [-0.55, 0.55]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), this.mats.wood);
      leg.position.set(s, 0.36, 0.3); g.add(leg);
      const leg2 = leg.clone(); leg2.position.z = -0.3; g.add(leg2);
    }
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 10), this.mats.wood);
    poleL.position.set(-0.6, 1.3, 0); g.add(poleL);
    const poleR = poleL.clone(); poleR.position.x = 0.6; g.add(poleR);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 1.0), this.mats.canvas);
    cloth.position.y = 1.95; cloth.rotation.x = -0.12; g.add(cloth);
    const goods = [
      [this.mats.sack, 0.22, -0.35, 0.82, 0.1],
      [this.mats.wood, 0.18, 0.2, 0.8, -0.12],
      [this.mats.sack, 0.16, 0.45, 0.78, 0.18]
    ];
    goods.forEach((q, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(q[1], 14, 10), q[0]);
      m.position.set(q[2], q[3], q[4]);
      m.scale.y = 0.72 + i * 0.05;
      g.add(m);
    });
    g.position.set(x, y, z); g.rotation.y = rot || 0;
    this._cast(g);
    this.root.add(g);
    return g;
  },

  _windmill(x, z) {
    const g = new THREE.Group();
    const y = this.height(x, z);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, 3.6, 24), this.mats.plaster);
    tower.position.y = 1.8; g.add(tower);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 20), this.mats.wood);
    band.rotation.x = Math.PI / 2; band.position.y = 2.4; g.add(band);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.05, 20), this.mats.thatch);
    cap.position.y = 4.05; g.add(cap);
    const hub = new THREE.Group(); hub.position.set(0.72, 2.85, 0);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.7, 0.08), this.mats.wood);
      spar.position.y = 1.35; arm.add(spar);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 0.55), this.mats.canvas);
      sail.position.set(0, 1.4, 0.18); arm.add(sail);
      hub.add(arm);
    }
    g.add(hub); g.userData.hub = hub;
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1.1, 12), this.mats.shadow);
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; g.add(sh);
    g.position.set(x, y, z);
    this._cast(g);
    this.root.add(g);
    this.mills = this.mills || []; this.mills.push(g);
    return g;
  },

  _oak(s) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 1.4 * s, 12), this.mats.bark);
    trunk.position.y = 0.7 * s; g.add(trunk);
    const places = [
      [0, 1.45, 0, 0.72], [-0.28, 1.28, 0.12, 0.52], [0.26, 1.32, -0.14, 0.5],
      [0.08, 1.62, 0.18, 0.46], [-0.12, 1.68, -0.16, 0.42]
    ];
    places.forEach((p) => {
      const det = (VT.quality && VT.quality.leafDetail != null) ? VT.quality.leafDetail : 2;
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(p[3] * s, det), this.mats.leaf);
      leaf.position.set(p[0] * s, p[1] * s, p[2] * s);
      leaf.rotation.set(p[0] * 0.4, p[1], p[2] * 0.3);
      g.add(leaf);
    });
    return this._cast(g);
  },

  _pine(s) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.12 * s, 1.7 * s, 10), this.mats.bark);
    trunk.position.y = 0.85 * s; g.add(trunk);
    for (let i = 0; i < 4; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry((0.72 - i * 0.12) * s, 0.78 * s, 14), this.mats.pine);
      cone.position.y = (1.05 + i * 0.48) * s; g.add(cone);
    }
    return this._cast(g);
  },

  _nature() {
    const rng = mulberry32(2024);
    const oaks = new THREE.Group();
    const pines = new THREE.Group();
    const oakN = Math.round(160 * ((VT.quality && VT.quality.oakScale) || 1));
    const pineN = Math.round(70 * ((VT.quality && VT.quality.pineScale) || 1));
    for (let i = 0; i < oakN; i++) {
      const x = 148 + rng() * 88, z = 38 + rng() * 88;
      if (this._nearCity(x, z, 11)) continue;
      const riverZ = 76 + Math.sin(x * 0.04) * 4;
      if (Math.abs(z - riverZ) < 7) continue;
      const t = this._oak(0.75 + rng() * 0.7);
      t.position.set(x, this.height(x, z), z);
      t.rotation.y = rng() * 6;
      oaks.add(t);
    }
    for (let i = 0; i < Math.round(70 * ((VT.quality && VT.quality.oakScale) || 1)); i++) {
      const x = 12 + rng() * 220, z = 6 + rng() * 38;
      if (this._nearCity(x, z, 10)) continue;
      const t = this._oak(0.55 + rng() * 0.5);
      t.position.set(x, this.height(x, z), z);
      oaks.add(t);
    }
    for (const id of VT.CITY_IDS) {
      const c = VT.CITIES[id];
      const ringN = Math.max(3, Math.round(8 * ((VT.quality && VT.quality.oakScale) || 1)));
      for (let i = 0; i < ringN; i++) {
        const a = rng() * 6.28, r = 9 + rng() * 7;
        const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
        if (this._nearCity(x, z, 8)) continue;
        const t = this._oak(0.6 + rng() * 0.5);
        t.position.set(x, this.height(x, z), z);
        oaks.add(t);
      }
    }
    for (let i = 0; i < pineN; i++) {
      const x = 160 + rng() * 75, z = 118 + rng() * 45;
      const t = this._pine(0.8 + rng() * 0.6);
      t.position.set(x, this.height(x, z), z);
      pines.add(t);
    }
    this.root.add(oaks); this.root.add(pines);

    for (const p of [[190, 142], [202, 146], [188, 150]]) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), this.mats.stone);
      m.position.set(p[0], this.height(p[0], p[1]) + 1.0, p[1]);
      m.scale.set(1.4, 0.85, 1.2);
      this.root.add(m);
    }
  },

  _nearCity(x, z, r) {
    for (const id of VT.CITY_IDS) {
      const c = VT.CITIES[id];
      if ((c.x - x) ** 2 + (c.z - z) ** 2 < r * r) return true;
    }
    return false;
  },

  _cities() {
    this._khleb(); this._saltTown(); this._portTown();
    this._forestTown(); this._mineTown(); this._forgeTown(); this._vele();
    for (const [id, n] of Object.entries(VT.NODES)) {
      if (n.t === "city") continue;
      this._placeNode(id, n);
    }
  },

  _khleb() {
    const c = VT.CITIES.khleb;
    this._windmill(c.x - 6.2, c.z + 2.4);
    this._windmill(c.x - 9.4, c.z - 2.8);
    this._windmill(c.x + 7.2, c.z + 3.6);
    const lay = [
      [-3.2, -2.2, 0.2], [-1.4, -2.6, -0.1], [0.6, -2.0, 0.15],
      [2.4, -2.5, 0], [4.2, -1.8, 0.3], [-2.6, 0.6, 1.1],
      [3.4, 0.2, -0.4], [1.2, 1.4, 0.5]
    ];
    lay.forEach((p, i) => this._house(c.x + p[0], c.z + p[1], {
      w: 1.9 + (i % 3) * 0.15, d: 1.55, h: 1.45 + (i % 2) * 0.15,
      rot: p[2], tile: i % 4 === 0
    }));
    this._house(c.x + 0.2, c.z + 2.2, { w: 3.4, d: 2.3, h: 1.85, tile: true, rot: 0.05 });
    this._stall(c.x - 1.2, c.z + 4.4, 0.2);
    this._stall(c.x + 1.6, c.z + 4.1, -0.15);
    const hayMat = new THREE.MeshStandardMaterial({ color: 0xd8bc68, roughness: 0.95 });
    for (let i = 0; i < 4; i++) {
      const x = c.x - 14 + i * 2.5, z = c.z + 10.5;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.85, 18, 14), hayMat);
      m.scale.set(1.15, 0.62, 1.05);
      m.position.set(x, this.height(x, z) + 0.48, z);
      this.root.add(m);
    }
    this._label(c.x, c.z + 6.4, c.name);
  },

  _saltTown() {
    const c = VT.CITIES.salt;
    for (let i = 0; i < 6; i++) {
      this._house(c.x - 3 + i * 1.5, c.z - 2.4, {
        w: 1.6, d: 1.4, h: 1.25, color: "#efe6d6", rot: i * 0.08, chimney: false
      });
    }
    for (let i = 0; i < 6; i++) {
      const x = c.x - 4 + i * 1.6, z = c.z + 2.6;
      const shed = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 1.0), this.mats.wood);
      shed.position.set(x, this.height(x, z) + 0.45, z);
      this.root.add(shed);
      const pile = new THREE.Mesh(new THREE.SphereGeometry(0.42, 7, 5), new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.85 }));
      pile.position.set(x + 0.55, this.height(x, z) + 0.32, z + 0.7);
      this.root.add(pile);
    }
    this._label(c.x, c.z + 6, c.name);
  },

  _portTown() {
    const c = VT.CITIES.port;
    const bank = c.z - 5.2;
    for (let i = 0; i < 8; i++) {
      this._house(c.x - 5.2 + i * 1.55, bank - 1.1, {
        w: 1.7, d: 1.55, h: 1.5, tile: true, rot: (i % 2) * 0.08
      });
    }
    const dock = new THREE.Mesh(new THREE.BoxGeometry(11, 0.1, 2.4), this.mats.wood);
    dock.position.set(c.x, 0.16, c.z - 1.2);
    this.root.add(dock);
    for (let i = 0; i < 3; i++) this._barge(c.x - 4 + i * 4, c.z + 2.4);
    const crane = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3.4, 6), this.mats.wood);
    pole.position.y = 1.7; crane.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.12), this.mats.wood);
    arm.position.set(1.3, 3.15, 0); crane.add(arm);
    crane.position.set(c.x + 2.4, 0.12, c.z - 0.4);
    this.root.add(crane);
    this._stall(c.x - 2, bank + 1.6, 0);
    this._label(c.x, bank - 4.5, c.name);
  },

  _barge(x, z) {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 1.25), this.mats.wood);
    hull.position.set(x, 0.22, z); this.root.add(hull);
    const tent = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.05), this.mats.canvas);
    tent.position.set(x, 0.72, z); this.root.add(tent);
  },

  _forestTown() {
    const c = VT.CITIES.forest;
    for (let i = 0; i < 6; i++) {
      this._house(c.x - 3.4 + i * 1.55, c.z - 2.2, {
        w: 1.8, d: 1.5, h: 1.4, color: "#c4ae84", rot: i * 0.1
      });
    }
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.28, 14), this.mats.wood);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(c.x - 6.2, 1.35, c.z + 2.4);
    this.root.add(wheel); this.waterwheel = wheel;
    for (let i = 0; i < 7; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.9, 7), this.mats.wood);
      log.rotation.z = Math.PI / 2;
      log.position.set(c.x - 8 + i * 0.72, 0.22, c.z + 5.4);
      this.root.add(log);
    }
    this._label(c.x, c.z + 6.2, c.name);
  },

  _mineTown() {
    const c = VT.CITIES.mine;
    for (let i = 0; i < 5; i++) {
      this._house(c.x - 2.6 + i * 1.5, c.z - 3.0, { w: 1.55, d: 1.4, h: 1.25, stone: true });
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 0.16), this.mats.wood);
    frame.position.set(c.x + 3.2, this.height(c.x, c.z) + 1.5, c.z + 1.6);
    this.root.add(frame);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), this.mats.wood);
    beam.position.set(c.x + 3.2, this.height(c.x, c.z) + 2.85, c.z + 1.6);
    this.root.add(beam);
    this._label(c.x, c.z - 6.2, c.name);
  },

  _forgeTown() {
    const c = VT.CITIES.forge;
    for (let i = 0; i < 7; i++) {
      this._house(c.x - 4.4 + i * 1.55, c.z - 2.4, {
        w: 1.85, d: 1.6, h: 1.5, tile: true, color: "#c4a088", rot: i * 0.05
      });
    }
    const dam = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.5, 1.3), this.mats.stone);
    dam.position.set(c.x - 6.2, 0.85, c.z + 3.2);
    this.root.add(dam);
    this.forgeFires = [];
    for (let i = 0; i < 4; i++) {
      const glow = new THREE.PointLight(0xff7038, 1.6, 9);
      glow.position.set(c.x - 2 + i * 1.5, 1.15, c.z + 0.2);
      this.scene.add(glow);
      this.forgeFires.push(glow);
    }
    this._label(c.x, c.z + 6.2, c.name);
  },

  _vele() {
    const c = VT.CITIES.vele;
    const gateL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.6, 1.3), this.mats.stone);
    gateL.position.set(c.x - 3.1, 2.3, c.z - 6.4); this.root.add(gateL);
    const gateR = gateL.clone(); gateR.position.x = c.x + 3.1; this.root.add(gateR);
    const arch = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.1, 1.3), this.mats.stone);
    arch.position.set(c.x, 4.7, c.z - 6.4); this.root.add(arch);
    for (let i = 0; i < 10; i++) {
      this._house(c.x - 6.5 + i * 1.42, c.z - 2.2 + (i % 2) * 1.8, {
        w: 1.9, d: 1.75, h: 2.05, tile: true, stone: i % 3 === 0, rot: 0.04 * (i % 2)
      });
    }
    for (let i = 0; i < 6; i++) {
      this._house(c.x - 4.2 + i * 1.85, c.z + 3.4, {
        w: 2.35, d: 2.05, h: 2.35, tile: true
      });
    }
    this._stall(c.x - 1, c.z - 4.6, 0);
    this._stall(c.x + 1.4, c.z - 4.4, 0.2);
    this._label(c.x, c.z + 7.4, c.name);
  },

  _placeNode(id, n) {
    const y = this.height(n.x, n.z);
    if (n.t === "inn") {
      this._house(n.x, n.z, { w: 2.7, d: 2.1, h: 1.85, tile: true });
      this._house(n.x + 2.3, n.z + 0.5, { w: 1.6, d: 1.4, h: 1.25 });
    } else if (n.t === "village") {
      this._house(n.x, n.z, { w: 1.65, d: 1.4, h: 1.25 });
      this._house(n.x + 1.9, n.z - 0.55, { w: 1.45, d: 1.3, h: 1.15, rot: 0.3 });
    } else if (n.t === "bridge") {
      const br = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 1.7), this.mats.wood);
      br.position.set(n.x, 0.55, n.z); this.root.add(br);
      for (const s of [-2.6, 2.6]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.32), this.mats.stone);
        p.position.set(n.x + s, 0.75, n.z); this.root.add(p);
      }
    } else if (n.t === "ford") {
      const st = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 1.3), this.mats.stone);
      st.position.set(n.x, 0.1, n.z); this.root.add(st);
    } else if (n.t === "camp") {
      const tentMat = this.mats.canvas.clone();
      tentMat.color = new THREE.Color("#8a6a48");
      for (let i = 0; i < 3; i++) {
        const tent = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.35, 5), tentMat);
        tent.position.set(n.x - 1.1 + i, y + 0.67, n.z); this.root.add(tent);
      }
      if (this._campfire) this._campfire(n.x, n.z + 1.15);
    } else if (n.t === "ruins") {
      const r = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 1.6), this.mats.stone);
      r.position.set(n.x, y + 0.42, n.z); r.rotation.y = 0.35; this.root.add(r);
    } else if (n.t === "pass") {
      const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0, 0), this.mats.stone);
      r1.position.set(n.x - 3.1, y + 2.0, n.z); r1.scale.set(1.2, 2.2, 1.1); this.root.add(r1);
      const r2 = r1.clone(); r2.position.x = n.x + 3.1; r2.scale.set(1, 1.7, 1); this.root.add(r2);
    }
  },

  _label(x, z, text) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 96;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(32,22,12,0.55)";
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(40, 18, 432, 60, 8) : ctx.rect(40, 18, 432, 60);
    ctx.fill();
    ctx.font = "600 40px CinzelVT, serif";
    ctx.fillStyle = "#f3e6c8";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.position.set(x, this.height(x, z) + 3.6, z);
    sp.scale.set(5.4, 1.05, 1);
    this.root.add(sp);
  },

  _makeWagon(player) {
    const g = new THREE.Group();
    g.scale.set(1.22, 1.22, 1.22);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 2.05), this.mats.wood);
    bed.position.y = 0.58; g.add(bed);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 2.0), this.mats.wood);
    sideL.position.set(-0.54, 0.82, 0); g.add(sideL);
    const sideR = sideL.clone(); sideR.position.x = 0.54; g.add(sideR);
    const front = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.38, 0.08), this.mats.wood);
    front.position.set(0, 0.8, 1.02); g.add(front);
    const back = front.clone(); back.position.z = -1.02; g.add(back);
    const tarpMat = this.mats.canvas.clone();
    if (player) tarpMat.color = new THREE.Color("#d8c49a");
    else tarpMat.color = new THREE.Color("#c4b088");
    const tarp = new THREE.Mesh(new THREE.SphereGeometry(0.68, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), tarpMat);
    tarp.scale.set(0.82, 0.72, 1.22);
    tarp.position.set(0, 1.02, -0.08);
    g.add(tarp);
    g.userData.tarp = tarp;
    if (player) {
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), this.mats.mark);
      mark.position.set(0.56, 0.9, 0.15); mark.rotation.y = Math.PI / 2; g.add(mark);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.25, 6), this.mats.wood);
      pole.position.set(-0.42, 1.55, -0.85); g.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), this.mats.mark);
      flag.position.set(-0.18, 2.05, -0.85); g.add(flag);
    }
    const wheels = [];
    for (const p of [[-0.58, 0.36, 0.72], [0.58, 0.36, 0.72], [-0.58, 0.36, -0.72], [0.58, 0.36, -0.72]]) {
      const wh = this._wheel();
      wh.position.set(p[0], p[1], p[2]);
      g.add(wh); wheels.push(wh);
    }
    g.userData.wheels = wheels;
    const horses = new THREE.Group();
    for (let i = 0; i < 2; i++) {
      const h = this._horse(i === 0 ? 0xb07a44 : 0xd2b07a);
      h.position.set(-0.32 + i * 0.64, 0, 1.95);
      horses.add(h);
    }
    g.add(horses);
    g.userData.horses = horses;
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.07, 0.07), this.mats.wood);
    yoke.position.set(0, 0.95, 1.55); g.add(yoke);
    const cargo = new THREE.Group(); cargo.position.y = 0.78; g.add(cargo);
    g.userData.cargo = cargo;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.32), this.mats.wood);
    seat.position.set(0, 0.78, 0.62); g.add(seat);
    const driver = this.makePerson(player ? "hero" : "driver");
    driver.position.set(0, 0.78, 0.58);
    driver.scale.set(0.92, 0.92, 0.92);
    if (driver.userData.legL) {
      driver.userData.legL.rotation.x = 1.12;
      driver.userData.legR.rotation.x = 1.12;
      driver.userData.sitting = true;
    }
    g.add(driver);
    g.userData.driver = driver;
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1.05, 16), this.mats.shadow);
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.025; g.add(sh);
    this._cast(g);
    return g;
  },

  _wheel() {
    const g = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 24), this.mats.wood);
    rim.rotation.y = Math.PI / 2; g.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 12), this.mats.wood);
    hub.rotation.z = Math.PI / 2; g.add(hub);
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.64, 6), this.mats.wood);
      sp.rotation.x = i * Math.PI / 12;
      g.add(sp);
    }
    return g;
  },

  _horse(col) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: col || 0xb07a44, roughness: 0.62, metalness: 0.04,
      bumpMap: this.T.leather && this.T.leather.userData && this.T.leather.userData.bump,
      bumpScale: 0.04
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2c1c10, roughness: 0.88 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 6, 14), mat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.58; g.add(body);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), mat);
    chest.position.set(0, 0.56, 0.3); chest.scale.set(0.95, 0.9, 0.85); g.add(chest);
    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), mat);
    rump.position.set(0, 0.58, -0.32); rump.scale.set(1.05, 0.95, 0.9); g.add(rump);
    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 4, 12), mat);
    neck.position.set(0, 0.82, 0.36); neck.rotation.x = 0.55; g.add(neck);
    const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 12), mat);
    head.position.set(0, 0.98, 0.54); head.rotation.x = 1.15; g.add(head);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat);
    snout.scale.set(0.85, 0.7, 1.15); snout.position.set(0, 0.92, 0.66); g.add(snout);
    for (const sx of [-0.045, 0.045]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mat);
      ear.scale.set(0.7, 1.6, 0.55);
      ear.position.set(sx, 1.08, 0.46); g.add(ear);
    }
    const mane = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.22, 3, 8), dark);
    mane.position.set(0, 0.9, 0.3); mane.rotation.x = 0.5; g.add(mane);
    for (const p of [[-0.09, 0.28, -0.22], [0.09, 0.28, -0.22], [-0.09, 0.28, 0.22], [0.09, 0.28, 0.22]]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.36, 3, 8), mat);
      leg.position.set(p[0], p[1], p[2]); g.add(leg);
      const hoof = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), dark);
      hoof.scale.set(1, 0.6, 1.15);
      hoof.position.set(p[0], 0.04, p[2]); g.add(hoof);
    }
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.28, 3, 8), dark);
    tail.position.set(0, 0.52, -0.5); tail.rotation.x = 0.9; g.add(tail);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), this.mats.shadow);
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
    this._cast(g);
    return g;
  },

  spawnWagon(player) {
    const w = this._makeWagon(player);
    this.dyn.add(w);
    return w;
  },

  setCargoVisual(group, cargo) {
    const g = group.userData.cargo;
    while (g.children.length) g.remove(g.children[0]);
    const items = Object.entries(cargo || {}).filter(([, n]) => n > 0.05);
    if (!items.length) { group.userData.tarp.visible = true; return; }
    const useTarp = items.some(([id]) => {
      const k = VT.GOODS[id].cargo;
      return k === "tarp" || id === "cloth" || id === "flax";
    });
    group.userData.tarp.visible = useTarp;
    for (const [id, n] of items) {
      const def = VT.GOODS[id];
      const kind = def.cargo;
      const count = Math.min(6, Math.ceil(n / 4));
      for (let k = 0; k < count; k++) {
        let mesh;
        if (kind === "timber") {
          mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.7, 6), this.mats.wood);
          mesh.rotation.z = Math.PI / 2;
          mesh.position.set(-0.28 + (k % 3) * 0.28, 0.28, 0.15);
        } else if (kind === "barrels") {
          mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.38, 8), this.mats.wood);
          mesh.rotation.z = Math.PI / 2;
          mesh.position.set(-0.3 + (k % 3) * 0.3, 0.28, -0.15 + Math.floor(k / 3) * 0.4);
        } else if (kind === "ore" || kind === "ingots") {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.28), new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.45, metalness: 0.4 }));
          mesh.position.set(-0.32 + (k % 3) * 0.32, 0.22, -0.25 + Math.floor(k / 3) * 0.42);
        } else {
          mesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), this.mats.sack.clone());
          mesh.material.color = new THREE.Color(def.color);
          mesh.position.set(-0.32 + (k % 3) * 0.32, 0.22 + (k % 2) * 0.08, -0.3 + Math.floor(k / 3) * 0.42);
        }
        g.add(mesh);
      }
    }
  },

  makePerson(color) {
    const g = new THREE.Group();
    const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.82 });
    const bod = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.42, 4, 7), cloth);
    bod.position.y = 0.68; g.add(bod);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 7), new THREE.MeshStandardMaterial({ color: 0xe2c4a0, roughness: 0.65 }));
    head.position.y = 1.08; g.add(head);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.1, 8), this.mats.leather);
    hat.position.y = 1.2; g.add(hat);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.26, 10), this.mats.shadow);
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
    return g;
  },

  updateTime(S) {
    const sun = VT.Sim.sun(S);
    const e = sun.elev;
    this.sun.intensity = 0.5 + e * 1.15;
    this.sun.color.setHSL(0.09, 0.32 + (1 - e) * 0.22, 0.84);
    const t = this.camTarget || new THREE.Vector3();
    this.sun.position.set(t.x - 18 * Math.cos(sun.az), 12 + 28 * e, t.z + 14 * Math.sin(sun.az));
    this.sun.target.position.set(t.x, 0, t.z);
    this.sun.target.updateMatrixWorld();
    this.hemi.intensity = 0.35 + e * 0.4;
    const skyCol = new THREE.Color().setHSL(0.55, sun.night ? 0.22 : 0.32, sun.night ? 0.07 : 0.62 - S.weather.rain * 0.18);
    if (!sun.night) skyCol.offsetHSL(0.02, 0, 0.06 * e);
    this.scene.background.copy(skyCol);
    this.scene.fog.color.copy(skyCol);
    if (this.mills) for (const m of this.mills) m.userData.hub.rotation.z += 0.008;
    if (this.waterwheel) this.waterwheel.rotation.x += 0.018;
    if (this.waterMat) this.waterMat.uniforms.time.value = S.time * 0.04;
    if (this.forgeFires) {
      const pulse = 1.2 + Math.sin(S.time * 0.4) * 0.3;
      this.forgeFires.forEach((l) => { l.intensity = pulse; });
    }
    if (this.fires) {
      this.fires.forEach((f, i) => {
        const k = 0.85 + 0.2 * Math.sin(S.time * 0.7 + i);
        if (f.userData.flame) f.userData.flame.scale.set(k, 0.8 + k * 0.4, k);
        if (f.userData.light) f.userData.light.intensity = 1.6 + k;
      });
    }
  },

  follow(x, z, dt) {
    if (this._lock) return;
    const dest = new THREE.Vector3(x, 0, z);
    if (this.camTarget.distanceTo(dest) > 40) this.camTarget.copy(dest);
    this.camTarget.lerp(dest, Math.min(1, dt * 5));
    const v = this._view || { y: 9.4, z: 12.6, lookY: 0.55, x: 0.4 };
    const cam = this.camera;
    cam.position.x = this.camTarget.x + (v.x == null ? 1.8 : v.x);
    cam.position.y = v.y;
    cam.position.z = this.camTarget.z + v.z;
    cam.lookAt(this.camTarget.x, v.lookY, this.camTarget.z);
  },

  snapCam(x, z) {
    this.camTarget.set(x, 0, z);
    this.follow(x, z, 1);
  },

  resize() {
    const a = innerWidth / innerHeight;
    const fr = this.frustum;
    this.camera.left = -fr * a; this.camera.right = fr * a;
    this.camera.top = fr; this.camera.bottom = -fr;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  },

  hideRoofsNear(x, z) {
    this.root.traverse((obj) => {
      if (!obj.userData || !obj.userData.hideable || !obj.material) return;
      let p = obj.parent;
      while (p && p !== this.root && p.position && p.position.x === 0 && p.position.z === 0) p = p.parent;
      const ox = (p && p.position) ? p.position.x : 0;
      const oz = (p && p.position) ? p.position.z : 0;
      const d = (ox - x) ** 2 + (oz - z) ** 2;
      obj.material.opacity = d < 22 ? 0.32 : 1;
      obj.material.depthWrite = d >= 22;
    });
  }
};

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
