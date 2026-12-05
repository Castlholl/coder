/* Средневековый край: ортографическая камера, объём домов, живописные материалы */
window.VT = window.VT || {};

VT.World3D = {
  init(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#7aa0a8");
    this.scene.fog = new THREE.FogExp2("#8a9aa0", 0.012);

    const aspect = innerWidth / innerHeight;
    const fr = 9;
    this.frustum = fr;
    this.camera = new THREE.OrthographicCamera(-fr * aspect, fr * aspect, fr, -fr, 0.1, 220);
    this.camera.position.set(0, 13.5, 11);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0, 0);
    this.camTarget = new THREE.Vector3();

    this.sun = new THREE.DirectionalLight(0xffe2b0, 1.15);
    this.sun.position.set(-40, 50, 20);
    this.scene.add(this.sun);
    this.hemi = new THREE.HemisphereLight(0xc8d8e8, 0x4a3a28, 0.55);
    this.scene.add(this.hemi);
    this.amb = new THREE.AmbientLight(0x403830, 0.25);
    this.scene.add(this.amb);

    this.T = VT.TEX.build();
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.dyn = new THREE.Group();
    this.scene.add(this.dyn);

    this.mats = this._mats();
    this._terrain();
    this._river();
    this._roads();
    this._nature();
    this._cities();
    this._props();
    this.wagonProto = this._makeWagon(true);
    this.wagonProto.visible = false;
    this.scene.add(this.wagonProto);

    this.roofHiders = [];
    this._clock = 0;
    return this;
  },

  _mats() {
    const T = this.T;
    const std = (map, color, rough, metal) => new THREE.MeshStandardMaterial({
      map, color: color || 0xffffff, roughness: rough ?? 0.86, metalness: metal ?? 0.02
    });
    return {
      grass: std(T.grass, 0xffffff, 0.92),
      field: std(T.field, 0xffffff, 0.9),
      dirt: std(T.dirt, 0xffffff, 0.95),
      salt: std(T.salt, 0xffffff, 0.7),
      stone: std(T.stone, 0xffffff, 0.8),
      wood: std(T.wood, 0xffffff, 0.78),
      plaster: std(T.plaster, 0xffffff, 0.88),
      thatch: std(T.thatch, 0xffffff, 0.95),
      tile: std(T.tile, 0xffffff, 0.7),
      canvas: std(T.canvas, 0xffffff, 0.85),
      water: new THREE.MeshStandardMaterial({
        map: T.water, color: 0x6aa0a8, roughness: 0.18, metalness: 0.12,
        transparent: true, opacity: 0.88
      }),
      bark: std(T.bark, 0xffffff, 0.95),
      leaf: std(T.leaf, 0xffffff, 0.9),
      cobble: std(T.cobble, 0xffffff, 0.82),
      sack: std(T.sack, 0xffffff, 0.9),
      mark: std(T.mark, 0xffffff, 0.6, 0.15),
      shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
    };
  },

  height(x, z) {
    const mx = VT.MAP.w, mz = VT.MAP.d;
    let h = 0;
    // северные горы
    if (z > 118) h += (z - 118) * 0.09 + Math.sin(x * 0.08) * 0.6;
    if (x > 170 && z > 110) h += 1.2;
    // речная долина
    const riverZ = 76 + Math.sin(x * 0.04) * 4;
    const rd = Math.abs(z - riverZ);
    if (rd < 10) h -= (10 - rd) * 0.08;
    // соляные плоские
    if (x < 40 && z > 58 && z < 90) h = Math.min(h, 0.05);
    return Math.max(-0.4, h);
  },

  _terrain() {
    const w = VT.MAP.w, d = VT.MAP.d;
    const geo = new THREE.PlaneGeometry(w, d, 120, 85);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const cGrass = new THREE.Color("#4d6a3c");
    const cField = new THREE.Color("#c4a45a");
    const cSalt = new THREE.Color("#ddd6c8");
    const cDirt = new THREE.Color("#6b5340");
    const cRock = new THREE.Color("#7a746c");
    const cMud = new THREE.Color("#5a4a38");
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + w / 2;
      const z = pos.getZ(i) + d / 2;
      const y = this.height(x, z);
      pos.setY(i, y);
      const riverZ = 76 + Math.sin(x * 0.04) * 4;
      let c = cGrass;
      if (z < 48 && x > 40 && x < 140) c = cField;
      if (x < 42 && z > 58 && z < 92) c = cSalt;
      if (z > 122 || (x > 180 && z > 112)) c = cRock;
      if (Math.abs(z - riverZ) < 9) c = cMud;
      tmp.copy(c);
      const n = (Math.sin(x * 1.7) + Math.cos(z * 1.3)) * 0.04;
      tmp.offsetHSL(0, 0, n);
      col[i*3] = tmp.r; col[i*3+1] = tmp.g; col[i*3+2] = tmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.95, metalness: 0.0,
      map: this.T.grass
    });
    mat.map.repeat.set(14, 10);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(w/2, 0, d/2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.ground = mesh;
  },

  _river() {
    const pts = [];
    for (let x = -8; x <= VT.MAP.w + 8; x += 4) {
      const z = 76 + Math.sin(x * 0.04) * 4 + Math.sin(x * 0.11) * 1.2;
      pts.push(new THREE.Vector3(x, 0.05, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 80, 5.2, 6, false);
    const mesh = new THREE.Mesh(geo, this.mats.water);
    this.root.add(mesh);
    this.riverMesh = mesh;
    // озёра Солеварска
    for (const p of [[18,70,7],[30,80,5.5],[14,82,4]]) {
      const g = new THREE.CylinderGeometry(p[2], p[2], 0.12, 20);
      const m = new THREE.Mesh(g, this.mats.water);
      m.position.set(p[0], 0.08, p[1]);
      this.root.add(m);
    }
  },

  _roads() {
    this.roadWays = {};
    const drawn = new Set();
    for (const e of VT.EDGES) {
      const a = VT.NODES[e[0]], b = VT.NODES[e[1]];
      const key = e[0] < e[1] ? e[0]+"|"+e[1] : e[1]+"|"+e[0];
      if (drawn.has(key)) continue;
      drawn.add(key);
      const mid = this._roadBend(a, b, e[2]);
      const pts = [new THREE.Vector3(a.x, 0.12, a.z), ...mid, new THREE.Vector3(b.x, 0.12, b.z)];
      pts.forEach(p => p.y = this.height(p.x, p.z) + 0.05);
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 18, e[2]==="forest"?0.11:0.16, 4, false);
      const mat = e[2]==="bridge" ? this.mats.wood : e[2]==="ford" ? this.mats.dirt : this.mats.dirt;
      const mesh = new THREE.Mesh(geo, mat);
      this.root.add(mesh);
      this.roadWays[key] = { curve, kind:e[2], a:e[0], b:e[1], toll: e[2]==="bridge" ? (VT.NODES[e[0]].toll||VT.NODES[e[1]].toll||8) : 0 };
    }
  },

  _roadBend(a, b, kind) {
    const mx = (a.x+b.x)/2, mz = (a.z+b.z)/2;
    const dx = b.x-a.x, dz = b.z-a.z;
    const nx = -dz*0.15, nz = dx*0.15;
    if (kind === "forest") return [new THREE.Vector3(mx+nx*0.4, 0.12, mz+nz*0.4)];
    if (kind === "meadow") return [];
    return [new THREE.Vector3(mx + nx*0.08, 0.12, mz + nz*0.08)];
  },

  graphPath(fromId, toId) {
    const adj = {};
    for (const id of Object.keys(VT.NODES)) adj[id] = [];
    for (const e of VT.EDGES) {
      const a = VT.NODES[e[0]], b = VT.NODES[e[1]];
      const dx = a.x-b.x, dz = a.z-b.z;
      const dist = Math.hypot(dx,dz) * (e[3] || 1);
      adj[e[0]].push({ to:e[1], dist, kind:e[2] });
      adj[e[1]].push({ to:e[0], dist, kind:e[2] });
    }
    const pq = [{ id:fromId, d:0 }];
    const dist = { [fromId]:0 }, prev = {}, edgeKind = {};
    const seen = new Set();
    while (pq.length) {
      pq.sort((a,b)=>a.d-b.d);
      const cur = pq.shift();
      if (seen.has(cur.id)) continue;
      seen.add(cur.id);
      if (cur.id === toId) break;
      for (const n of adj[cur.id]) {
        const nd = cur.d + n.dist;
        if (nd < (dist[n.to] ?? 1e9)) {
          dist[n.to] = nd; prev[n.to] = cur.id; edgeKind[n.to] = n.kind;
          pq.push({ id:n.to, d:nd });
        }
      }
    }
    if (dist[toId] == null) return null;
    const ids = [];
    let c = toId;
    while (c) { ids.push(c); c = prev[c]; }
    ids.reverse();
    const pts = [];
    for (let i=0;i<ids.length;i++) {
      const n = VT.NODES[ids[i]];
      pts.push({ x:n.x, z:n.z, id:ids[i], kind: edgeKind[ids[i]] || "tract", node:n });
    }
    return { ids, pts, dist: dist[toId] };
  },

  nearestNode(x, z) {
    let best = null, bd = 1e9;
    for (const [id,n] of Object.entries(VT.NODES)) {
      const d = (n.x-x)**2 + (n.z-z)**2;
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  },

  _box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h/2, z);
    return m;
  },

  _house(x, z, opt) {
    const g = new THREE.Group();
    const w = opt.w || 2.2, d = opt.d || 1.8, h = opt.h || 1.6;
    const y = this.height(x, z);
    const wall = opt.stone ? this.mats.stone : this.mats.plaster;
    const body = this._box(w, h, d, wall, 0, 0, 0);
    g.add(body);
    const timber = this.mats.wood;
    // фахверк
    for (const t of [[-w/2,h/2,0,0.08,h,d*0.98],[w/2,h/2,0,0.08,h,d*0.98]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(t[3], t[4], t[5]), timber);
      b.position.set(t[0], t[1], t[2]); g.add(b);
    }
    const roofMat = (opt.tile ? this.mats.tile : this.mats.thatch).clone();
    roofMat.transparent = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*0.78, h*0.7, 4), roofMat);
    roof.position.set(0, h + h*0.28, 0);
    roof.rotation.y = Math.PI/4;
    g.add(roof);
    roof.userData.hideable = true;
    const door = this._box(0.35, 0.7, 0.06, timber, 0, 0, d/2);
    g.add(door);
    g.position.set(x, y, z);
    g.rotation.y = opt.rot || 0;
    if (opt.color) body.material = body.material.clone(), body.material.color = new THREE.Color(opt.color);
    this.root.add(g);
    return g;
  },

  _windmill(x, z) {
    const g = new THREE.Group();
    const y = this.height(x, z);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 3.2, 8), this.mats.plaster);
    tower.position.y = 1.6; g.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.9, 8), this.mats.thatch);
    cap.position.y = 3.55; g.add(cap);
    const hub = new THREE.Group(); hub.position.set(0.55, 2.6, 0);
    for (let i=0;i<4;i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.35), this.mats.wood);
      blade.position.y = 1.1;
      const arm = new THREE.Group(); arm.rotation.z = i*Math.PI/2; arm.add(blade); hub.add(arm);
    }
    g.add(hub); g.userData.hub = hub;
    g.position.set(x, y, z);
    this.root.add(g);
    this.mills = this.mills || []; this.mills.push(g);
    return g;
  },

  _tree(x, z, s) {
    const g = new THREE.Group();
    const y = this.height(x, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12*s, 0.18*s, 1.2*s, 5), this.mats.bark);
    trunk.position.y = 0.6*s; g.add(trunk);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.7*s, 6, 5), this.mats.leaf);
    leaf.position.y = 1.4*s; leaf.scale.y = 1.15; g.add(leaf);
    g.position.set(x, y, z);
    return g;
  },

  _nature() {
    const trees = new THREE.Group();
    const rng = mulberry32(2024);
    for (let i=0;i<280;i++) {
      const x = 150 + rng()*90, z = 40 + rng()*90;
      if (this._nearCity(x,z,10)) continue;
      const riverZ = 76 + Math.sin(x*0.04)*4;
      if (Math.abs(z-riverZ)<6) continue;
      trees.add(this._tree(x, z, 0.7+rng()*0.8));
    }
    for (let i=0;i<60;i++) {
      const x = 10+rng()*220, z = 8+rng()*30;
      if (this._nearCity(x,z,8)) continue;
      trees.add(this._tree(x, z, 0.5+rng()*0.4));
    }
    this.root.add(trees);
    // южные поля уже окрашены в terrain; отдельные колосья с ортокамеры читаются как «дождь»
    // терриконы Рудного Дола
    for (const p of [[190,142],[202,146],[188,150]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.4, 7), this.mats.stone);
      m.position.set(p[0], this.height(p[0],p[1])+1.1, p[1]);
      this.root.add(m);
    }
    // выпарные дворы
    for (let i=0;i<8;i++) {
      const x = 16+i*3.2, z = 68+(i%2)*4;
      const pan = this._box(2.4, 0.08, 1.6, this.mats.salt, x, this.height(x,z), z);
      pan.position.y = this.height(x,z)+0.06;
      this.root.add(pan);
    }
  },

  _nearCity(x,z,r) {
    for (const id of VT.CITY_IDS) {
      const c = VT.CITIES[id];
      if ((c.x-x)**2+(c.z-z)**2 < r*r) return true;
    }
    return false;
  },

  _cities() {
    this.cityGroups = {};
    this._khleb();
    this._saltTown();
    this._portTown();
    this._forestTown();
    this._mineTown();
    this._forgeTown();
    this._vele();
    for (const [id,n] of Object.entries(VT.NODES)) {
      if (n.t === "city") continue;
      this._placeNode(id, n);
    }
  },

  _khleb() {
    const c = VT.CITIES.khleb;
    this._windmill(c.x-5, c.z+3);
    this._windmill(c.x-8, c.z-2);
    this._windmill(c.x+6, c.z+4);
    for (let i=0;i<7;i++) this._house(c.x-3+i*1.6, c.z-2+(i%3)*1.4, { w:1.8, d:1.5, h:1.4, rot: i*0.2 });
    // весовая
    const hall = this._house(c.x+1, c.z+1.5, { w:3.2, d:2.2, h:1.8, tile:true });
    this._label(c.x, c.z+6, c.name);
    // гумна
    for (let i=0;i<4;i++) {
      const x=c.x-6+i*2, z=c.z-5;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,0.7,10), this.mats.thatch);
      m.position.set(x, this.height(x,z)+0.4, z); this.root.add(m);
    }
  },
  _saltTown() {
    const c = VT.CITIES.salt;
    for (let i=0;i<6;i++) this._house(c.x-2+i*1.4, c.z-1, { w:1.6, d:1.4, h:1.2, color:"#e8e0d0" });
    for (let i=0;i<5;i++) {
      const x=c.x-3+i*1.5, z=c.z+3;
      const shed = this._box(1.4, 1.0, 1.0, this.mats.wood, x, this.height(x,z), z);
      shed.position.y = this.height(x,z)+0.5; this.root.add(shed);
      const bag = new THREE.Mesh(new THREE.SphereGeometry(0.35,6,5), this.mats.sack);
      bag.position.set(x+0.5, this.height(x,z)+0.35, z+0.7); this.root.add(bag);
    }
    this._label(c.x, c.z+6, c.name);
  },
  _portTown() {
    const c = VT.CITIES.port;
    for (let i=0;i<8;i++) this._house(c.x-4+i*1.5, c.z-2.5, { w:1.7, d:1.6, h:1.5, tile:true });
    // настил
    const dock = this._box(10, 0.12, 2.2, this.mats.wood, c.x, this.height(c.x,c.z+4), c.z+4.5);
    dock.position.y = 0.18; this.root.add(dock);
    for (let i=0;i<3;i++) this._barge(c.x-4+i*4, c.z+7.5);
    // кран
    const crane = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.12,3.2,6), this.mats.wood);
    pole.position.y = 1.6; crane.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3,0.12,0.12), this.mats.wood);
    arm.position.set(1.2, 3.0, 0); crane.add(arm);
    crane.position.set(c.x+2, 0.1, c.z+5); this.root.add(crane);
    this._label(c.x, c.z-6, c.name);
  },
  _barge(x,z) {
    const b = this._box(3.4, 0.5, 1.2, this.mats.wood, x, 0.05, z);
    b.position.y = 0.2; this.root.add(b);
    const tent = this._box(1.6, 0.6, 1.0, this.mats.canvas, x, 0.5, z);
    tent.position.set(x, 0.7, z); this.root.add(tent);
  },
  _forestTown() {
    const c = VT.CITIES.forest;
    for (let i=0;i<6;i++) this._house(c.x-3+i*1.5, c.z-1, { w:1.8, d:1.5, h:1.4, color:"#b8a078" });
    // водяное колесо
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.3,1.3,0.25,12), this.mats.wood);
    wheel.rotation.z = Math.PI/2;
    wheel.position.set(c.x-6, 1.3, c.z+3);
    this.root.add(wheel); this.waterwheel = wheel;
    for (let i=0;i<6;i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.18,2.8,6), this.mats.wood);
      log.rotation.z = Math.PI/2;
      log.position.set(c.x-8+i*0.7, 0.25, c.z+6); this.root.add(log);
    }
    this._label(c.x, c.z+6, c.name);
  },
  _mineTown() {
    const c = VT.CITIES.mine;
    for (let i=0;i<5;i++) this._house(c.x-2+i*1.4, c.z-2, { w:1.5, d:1.4, h:1.2, stone:true });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.15), this.mats.wood);
    frame.position.set(c.x+3, this.height(c.x,c.z)+1.3, c.z+2); this.root.add(frame);
    this._label(c.x, c.z-6, c.name);
  },
  _forgeTown() {
    const c = VT.CITIES.forge;
    for (let i=0;i<7;i++) this._house(c.x-4+i*1.5, c.z-1.5, { w:1.8, d:1.6, h:1.5, tile:true, color:"#b09078" });
    const dam = this._box(8, 1.4, 1.2, this.mats.stone, c.x-6, 0.2, c.z+3);
    dam.position.y = 0.8; this.root.add(dam);
    this.forgeFires = [];
    for (let i=0;i<4;i++) {
      const glow = new THREE.PointLight(0xff6a30, 1.4, 8);
      glow.position.set(c.x-2+i*1.6, 1.2, c.z+0.5);
      this.scene.add(glow);
      this.forgeFires.push(glow);
    }
    this._label(c.x, c.z+6, c.name);
  },
  _vele() {
    const c = VT.CITIES.vele;
    // ворота
    const gateL = this._box(1.2, 4.2, 1.2, this.mats.stone, c.x-3, 0, c.z-6);
    gateL.position.set(c.x-3, 2.1, c.z-6); this.root.add(gateL);
    const gateR = this._box(1.2, 4.2, 1.2, this.mats.stone, c.x+3, 0, c.z-6);
    gateR.position.set(c.x+3, 2.1, c.z-6); this.root.add(gateR);
    const arch = this._box(7.2, 1.0, 1.2, this.mats.stone, c.x, 4, c.z-6);
    arch.position.set(c.x, 4.4, c.z-6); this.root.add(arch);
    for (let i=0;i<10;i++) this._house(c.x-6+i*1.4, c.z-2+(i%2)*2, { w:1.9, d:1.8, h:2.1, tile:true, stone:i%3===0 });
    for (let i=0;i<6;i++) this._house(c.x-4+i*1.8, c.z+3, { w:2.4, d:2.0, h:2.4, tile:true });
    this._label(c.x, c.z+8, c.name);
  },

  _placeNode(id, n) {
    const y = this.height(n.x, n.z);
    if (n.t === "inn") {
      this._house(n.x, n.z, { w:2.6, d:2.0, h:1.8, tile:true });
      this._house(n.x+2.2, n.z+0.4, { w:1.6, d:1.4, h:1.2 });
    } else if (n.t === "village") {
      this._house(n.x, n.z, { w:1.6, d:1.4, h:1.2 });
      this._house(n.x+1.8, n.z-0.6, { w:1.4, d:1.3, h:1.1 });
    } else if (n.t === "bridge") {
      const br = this._box(6, 0.25, 1.6, this.mats.wood, n.x, 0.4, n.z);
      br.position.set(n.x, 0.55, n.z); this.root.add(br);
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.4, 0.25), this.mats.stone);
      p1.position.set(n.x-2.5, 0.7, n.z); this.root.add(p1);
      const p2 = p1.clone(); p2.position.x = n.x+2.5; this.root.add(p2);
    } else if (n.t === "ford") {
      const stones = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 1.2), this.mats.stone);
      stones.position.set(n.x, 0.12, n.z); this.root.add(stones);
    } else if (n.t === "camp") {
      for (let i=0;i<3;i++) {
        const tent = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.3, 5), this.mats.canvas);
        tent.position.set(n.x-1+i, y+0.65, n.z); this.root.add(tent);
      }
    } else if (n.t === "ruins") {
      const r = this._box(2, 0.8, 1.6, this.mats.stone, n.x, y, n.z);
      r.position.set(n.x, y+0.4, n.z); r.rotation.y = 0.3; this.root.add(r);
    } else if (n.t === "pass") {
      const r1 = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5, 6), this.mats.stone);
      r1.position.set(n.x-3, y+2.4, n.z); this.root.add(r1);
      const r2 = r1.clone(); r2.position.x = n.x+3; r2.scale.set(0.8,0.7,0.8); this.root.add(r2);
    }
  },

  _label(x, z, text) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(40,28,16,0.55)";
    ctx.fillRect(0,0,256,64);
    ctx.font = "600 28px CinzelVT, serif";
    ctx.fillStyle = "#f0e0c0";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.position.set(x, this.height(x,z)+4.2, z);
    sp.scale.set(6, 1.5, 1);
    this.root.add(sp);
  },

  _props() {
    // сломанные телеги появятся динамически
    this.broken = new THREE.Group(); this.dyn.add(this.broken);
  },

  _makeWagon(player) {
    const g = new THREE.Group();
    g.scale.set(1.35, 1.35, 1.35);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 2.1), this.mats.wood);
    bed.position.y = 0.62; g.add(bed);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 2.05), this.mats.wood);
    sideL.position.set(-0.55, 0.88, 0); g.add(sideL);
    const sideR = sideL.clone(); sideR.position.x = 0.55; g.add(sideR);
    const tarp = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.35, 1.5), this.mats.canvas);
    tarp.position.set(0, 1.18, -0.1);
    tarp.scale.y = 0.85; // провисание парусины — визуально сплюснутый верх
    g.add(tarp);
    g.userData.tarp = tarp;
    if (player) {
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), this.mats.mark);
      mark.position.set(0.58, 0.95, 0); mark.rotation.y = Math.PI/2; g.add(mark);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 5), this.mats.wood);
      pole.position.set(-0.4, 1.5, -0.9); g.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.38), this.mats.mark);
      flag.position.set(-0.15, 2.0, -0.9);
      g.add(flag);
    }
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.12, 12);
    const wheels = [];
    for (const p of [[-0.58,0.38,0.7],[0.58,0.38,0.7],[-0.58,0.38,-0.7],[0.58,0.38,-0.7]]) {
      const w = new THREE.Mesh(wheelGeo, this.mats.wood);
      w.rotation.z = Math.PI/2;
      w.position.set(p[0], p[1], p[2]);
      g.add(w); wheels.push(w);
    }
    g.userData.wheels = wheels;
    // лошади
    const horses = new THREE.Group();
    for (let i=0;i<2;i++) {
      const h = this._horse();
      h.position.set(-0.35+i*0.7, 0, 2.15);
      horses.add(h);
    }
    g.add(horses);
    g.userData.horses = horses;
    const cargo = new THREE.Group(); cargo.position.y = 0.85; g.add(cargo);
    g.userData.cargo = cargo;
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.9, 10), this.mats.shadow);
    sh.rotation.x = -Math.PI/2; sh.position.y = 0.03; g.add(sh);
    return g;
  },

  _horse() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.85), new THREE.MeshStandardMaterial({ color:0x5a3a22, roughness:0.9 }));
    body.position.y = 0.7; g.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.22), body.material);
    neck.position.set(0, 0.95, 0.42); neck.rotation.x = 0.4; g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.32), body.material);
    head.position.set(0, 1.12, 0.58); g.add(head);
    for (const p of [[-0.1,0,-0.28],[0.1,0,-0.28],[-0.1,0,0.28],[0.1,0,0.28]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), body.material);
      leg.position.set(p[0], 0.28, p[2]); g.add(leg);
    }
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
    const items = Object.entries(cargo || {}).filter(([,n])=>n>0.05);
    if (!items.length) { group.userData.tarp.visible = false; return; }
    group.userData.tarp.visible = items.some(([id]) => VT.GOODS[id].cargo === "tarp" || id==="cloth" || id==="flax");
    let i = 0;
    for (const [id, n] of items) {
      const def = VT.GOODS[id];
      const kind = def.cargo;
      const count = Math.min(6, Math.ceil(n / 4));
      for (let k=0;k<count;k++) {
        let mesh;
        if (kind === "timber") {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.6), this.mats.wood);
          mesh.position.set(-0.3 + (k%3)*0.3, 0.25, 0.2);
          // лес выступает за задний борт
        } else if (kind === "barrels") {
          mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 8), this.mats.wood);
          mesh.rotation.z = Math.PI/2;
          mesh.position.set(-0.3+(k%3)*0.3, 0.28, -0.2+Math.floor(k/3)*0.4);
        } else if (kind === "ore" || kind === "ingots") {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 0.3), new THREE.MeshStandardMaterial({ color: def.color, roughness:0.6, metalness:0.3 }));
          mesh.position.set(-0.35+(k%3)*0.35, 0.22, -0.3+Math.floor(k/3)*0.45);
        } else {
          mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), this.mats.sack);
          mesh.material = this.mats.sack.clone();
          mesh.material.color = new THREE.Color(def.color);
          mesh.position.set(-0.35+(k%3)*0.35, 0.2 + (k%2)*0.08, -0.35+Math.floor(k/3)*0.45);
        }
        g.add(mesh); i++;
      }
    }
  },

  makePerson(color) {
    const g = new THREE.Group();
    const bod = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.45, 3, 6), new THREE.MeshStandardMaterial({ color, roughness:0.85 }));
    bod.position.y = 0.7; g.add(bod);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshStandardMaterial({ color:0xe0c8a8, roughness:0.7 }));
    head.position.y = 1.12; g.add(head);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.28, 8), this.mats.shadow);
    sh.rotation.x = -Math.PI/2; sh.position.y = 0.02; g.add(sh);
    return g;
  },

  updateTime(S) {
    const sun = VT.Sim.sun(S);
    const e = sun.elev;
    this.sun.intensity = 0.35 + e * 1.1;
    this.sun.color.setHSL(0.08, 0.35 + (1-e)*0.25, 0.78);
    this.sun.position.set(-30 * Math.cos(sun.az), 8 + 50 * e, 20 * Math.sin(sun.az));
    this.hemi.intensity = 0.25 + e * 0.4;
    const sky = sun.night ? "#1a2230" : (S.weather.rain > 0.3 ? "#6a7880" : THREE.MathUtils.lerpColors
      ? null : null);
    const skyCol = new THREE.Color().setHSL(0.55, sun.night ? 0.25 : 0.28, sun.night ? 0.08 : 0.55 - S.weather.rain * 0.2);
    if (!sun.night) skyCol.offsetHSL(0.02, 0, 0.08 * e);
    this.scene.background.copy(skyCol);
    this.scene.fog.color.copy(skyCol);
    this.scene.fog.density = 0.01 + S.weather.rain * 0.01 + (sun.night ? 0.008 : 0);
    if (this.mills) for (const m of this.mills) m.userData.hub.rotation.z += 0.01;
    if (this.waterwheel) this.waterwheel.rotation.x += 0.02;
    if (this.T.water) this.T.water.offset.x += 0.001;
  },

  snapCam(x, z) {
    this.camTarget.set(x, 0, z);
    this.follow(x, z, 1);
  },

  follow(x, z, dt) {
    const dest = new THREE.Vector3(x, 0, z);
    if (this.camTarget.distanceTo(dest) > 40) this.camTarget.copy(dest);
    this.camTarget.lerp(dest, Math.min(1, dt * 5));
    const cam = this.camera;
    cam.position.x = this.camTarget.x + 0.2;
    cam.position.z = this.camTarget.z + 11;
    cam.position.y = 13.5;
    cam.lookAt(this.camTarget.x, 0.55, this.camTarget.z);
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
    this.root.traverse(obj => {
      if (!obj.userData || !obj.userData.hideable || !obj.material || !obj.parent) return;
      const dx = obj.parent.position.x - x, dz = obj.parent.position.z - z;
      const d = dx * dx + dz * dz;
      obj.material.opacity = d < 16 ? 0.18 : 1;
      obj.material.depthWrite = d >= 16;
    });
  }
};

function mulberry32(a) {
  return function() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
