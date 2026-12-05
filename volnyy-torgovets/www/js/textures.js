/* Живописные канвасные карты: земля края, дерево, штукатурка, черепица */
window.VT = window.VT || {};
VT.TEX = {};

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lerpC(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${(A[0]+(B[0]-A[0])*t)|0},${(A[1]+(B[1]-A[1])*t)|0},${(A[2]+(B[2]-A[2])*t)|0})`;
}

function dabs(ctx, w, h, colors, n, size, rng) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[(rng() * colors.length) | 0];
    ctx.globalAlpha = 0.07 + rng() * 0.28;
    ctx.beginPath();
    ctx.ellipse(rng() * w, rng() * h, size * (0.35 + rng()), size * (0.2 + rng() * 0.55), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function grain(ctx, w, h, amt, rng) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * amt;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function bumpFrom(c) {
  const b = document.createElement("canvas");
  b.width = c.width; b.height = c.height;
  const ctx = b.getContext("2d");
  ctx.drawImage(c, 0, 0);
  const img = ctx.getImageData(0, 0, b.width, b.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    const v = Math.min(255, Math.max(0, (l - 128) * 1.85 + 128));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(b);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function make(w, h, paint, repeat) {
  const q = VT.quality || {};
  if (q.low) {
    w = Math.max(64, w >> 1);
    h = Math.max(64, h >> 1);
  }
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  paint(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = q.anisotropy || 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  if (repeat) tex.repeat.set(repeat[0], repeat[1]);
  if (q.bump !== false) {
    tex.userData.bump = bumpFrom(c);
    if (repeat) tex.userData.bump.repeat.set(repeat[0], repeat[1]);
  }
  return tex;
}

VT.TEX.build = function () {
  const T = {};

  T.wood = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(66);
    ctx.fillStyle = "#6a4630"; ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const n = Math.sin(x * 0.11) * 10 + Math.sin(x * 0.031) * 18;
      ctx.strokeStyle = lerpC("#4a2e1c", "#8a6244", rng());
      ctx.globalAlpha = 0.22 + rng() * 0.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + n, h);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = "#3a2418";
      ctx.fillRect(0, (h / 9) * i + rng() * 4, w, 2 + rng() * 3);
    }
    ctx.globalAlpha = 1;
    grain(ctx, w, h, 14, rng);
  });

  T.plaster = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(77);
    ctx.fillStyle = "#e4d4b8"; ctx.fillRect(0, 0, w, h);
    dabs(ctx, w, h, ["#efe4cc", "#d8c4a0", "#cbb490", "#f2e6ce", "#bca888"], 520, 34, rng);
    grain(ctx, w, h, 10, rng);
  });

  T.thatch = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(88);
    ctx.fillStyle = "#9a7440"; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      ctx.strokeStyle = rng() > 0.5 ? "#7a5a30" : "#c49a58";
      ctx.globalAlpha = 0.35 + rng() * 0.3;
      ctx.lineWidth = 1 + rng() * 1.6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + rng() * 5 - 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });

  T.tile = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(99);
    ctx.fillStyle = "#6a3030"; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 14) {
      for (let x = 0; x < w; x += 22) {
        const ox = ((y / 14) | 0) % 2 ? 11 : 0;
        ctx.fillStyle = lerpC("#5a2428", "#a05048", rng());
        ctx.beginPath();
        ctx.moveTo(x + ox + 11, y);
        ctx.lineTo(x + ox + 21, y + 7);
        ctx.lineTo(x + ox + 11, y + 14);
        ctx.lineTo(x + ox + 1, y + 7);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(40,8,8,0.35)";
        ctx.stroke();
      }
    }
  });

  T.stone = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(55);
    ctx.fillStyle = "#8a8278"; ctx.fillRect(0, 0, w, h);
    dabs(ctx, w, h, ["#9a9288", "#7a7268", "#6a6258", "#aaa298", "#5a5248"], 240, 36, rng);
    for (let i = 0; i < 55; i++) {
      const x = rng() * w, y = rng() * h, bw = 22 + rng() * 50, bh = 14 + rng() * 28;
      ctx.fillStyle = lerpC("#6e6860", "#b0a89e", rng());
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, bw, bh, 3) : ctx.rect(x, y, bw, bh);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(30,24,20,0.35)";
      ctx.stroke();
    }
    grain(ctx, w, h, 12, rng);
  });

  T.canvas = make(512, 256, (ctx, w, h) => {
    const rng = mulberry32(111);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#d8c9a4");
    g.addColorStop(0.5, "#c4b088");
    g.addColorStop(1, "#d8c9a4");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    dabs(ctx, w, h, ["#e8d8b0", "#b8a070", "#d4c49a"], 180, 22, rng);
    ctx.strokeStyle = "rgba(80,60,30,0.18)";
    for (let i = 0; i < 10; i++) {
      ctx.beginPath(); ctx.moveTo(i * 52, 0); ctx.lineTo(i * 52 + 10, h); ctx.stroke();
    }
  });

  T.bark = make(256, 512, (ctx, w, h) => {
    const rng = mulberry32(133);
    ctx.fillStyle = "#4a3428"; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      ctx.fillStyle = rng() > 0.5 ? "#3a281c" : "#5c4434";
      ctx.fillRect(rng() * w, y, 4 + rng() * 10, 1);
    }
  });

  T.leaf = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(144);
    ctx.fillStyle = "#2c4e28"; ctx.fillRect(0, 0, w, h);
    dabs(ctx, w, h, ["#3d6a34", "#245020", "#5a8a44", "#1a3818", "#4a7a3a", "#6a9a50"], 700, 22, rng);
  });

  T.pine = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(145);
    ctx.fillStyle = "#1e3a24"; ctx.fillRect(0, 0, w, h);
    dabs(ctx, w, h, ["#2a4a30", "#163022", "#3a5a38"], 200, 18, rng);
  });

  T.sack = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(166);
    ctx.fillStyle = "#c4a06a"; ctx.fillRect(0, 0, w, h);
    dabs(ctx, w, h, ["#d4b078", "#b89058", "#e0c490"], 120, 20, rng);
    ctx.strokeStyle = "rgba(80,50,20,0.25)";
    ctx.strokeRect(20, 20, w - 40, h - 40);
  });

  T.cobble = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(155);
    ctx.fillStyle = "#7a746c"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = lerpC("#5e5850", "#c0b8ae", rng());
      ctx.beginPath();
      ctx.ellipse(rng() * w, rng() * h, 10 + rng() * 16, 7 + rng() * 12, rng(), 0, 6.28);
      ctx.fill();
      ctx.strokeStyle = "rgba(30,24,20,0.25)";
      ctx.stroke();
    }
  });

  T.mark = make(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#5a2e18"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#e2c070";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 + 10, 38, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 2, 22); ctx.lineTo(w / 2, h - 18);
    ctx.stroke();
  });

  T.leather = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(201);
    ctx.fillStyle = "#5a3a22"; ctx.fillRect(0, 0, w, h);
    dabs(ctx, w, h, ["#6a4a2c", "#4a2e18", "#7a5a38"], 80, 20, rng);
  });

  VT.TEX.maps = T;
  T.realm = VT.TEX.paintRealm(VT.MAP.w, VT.MAP.d);
  return T;
};

VT.TEX.paintRealm = function (mapW, mapD) {
  const W = (VT.quality && VT.quality.realm) || 1536, H = Math.round(W * mapD / mapW);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  const rng = mulberry32(2026);

  const px = (x) => (x / mapW) * W;
  const py = (z) => (1 - z / mapD) * H;

  function stamp(x, z, r, color, alpha) {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.beginPath();
    ctx.ellipse(px(x), py(z), r * (W / mapW), r * (H / mapD) * 0.85, 0, 0, 6.28);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = "#4a6a3a";
  ctx.fillRect(0, 0, W, H);
  dabs(ctx, W, H, ["#3d5c32", "#5a7844", "#6a8850", "#2f4a28", "#4e703c", "#587848"], 2800, 16, rng);

  /* южные поля */
  ctx.fillStyle = "#c4a85a";
  ctx.globalAlpha = 0.42;
  ctx.fillRect(px(42), py(48), px(100) - px(42), py(6) - py(48));
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.globalAlpha = 0.28;
  for (let z = 8; z < 46; z += 1.4) {
    ctx.strokeStyle = rng() > 0.5 ? "#9a7838" : "#e0c878";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px(48), py(z));
    ctx.lineTo(px(138), py(z + rng() * 0.6));
    ctx.stroke();
  }
  ctx.restore();

  /* лес на востоке */
  for (let i = 0; i < 280; i++) {
    stamp(155 + rng() * 85, 35 + rng() * 95, 1.4 + rng() * 2.4, lerpC("#1e3a20", "#3a5a30", rng()), 0.4);
  }

  /* соль */
  for (let i = 0; i < 90; i++) {
    stamp(8 + rng() * 38, 58 + rng() * 34, 1.6 + rng() * 2.8, lerpC("#e8e0d4", "#f6f1e6", rng()), 0.55);
  }

  /* горы */
  for (let i = 0; i < 110; i++) {
    stamp(150 + rng() * 90, 118 + rng() * 50, 1.8 + rng() * 3.2, lerpC("#7a746c", "#9a948c", rng()), 0.45);
  }

  /* река */
  ctx.lineCap = "round";
  ctx.strokeStyle = "#2a5a62";
  ctx.lineWidth = 22;
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  for (let x = -6; x <= mapW + 6; x += 3) {
    const z = 76 + Math.sin(x * 0.04) * 4 + Math.sin(x * 0.11) * 1.2;
    if (x < 0) ctx.moveTo(px(x), py(z));
    else ctx.lineTo(px(x), py(z));
  }
  ctx.stroke();
  ctx.strokeStyle = "#4a8a90";
  ctx.lineWidth = 10;
  ctx.globalAlpha = 0.55;
  ctx.stroke();
  ctx.globalAlpha = 1;

  /* озёра */
  [[18, 70, 7], [30, 80, 5.2], [14, 82, 4]].forEach((p) => {
    stamp(p[0], p[1], p[2], "#3a6a72", 0.95);
    stamp(p[0], p[1], p[2] * 0.65, "#5a8a90", 0.4);
  });

  /* дороги — колея с продавленной серединой */
  const drawn = new Set();
  for (const e of VT.EDGES) {
    const a = VT.NODES[e[0]], b = VT.NODES[e[1]];
    const key = e[0] < e[1] ? e[0] + e[1] : e[1] + e[0];
    if (drawn.has(key) || !a || !b) continue;
    drawn.add(key);
    const kind = e[2];
    ctx.lineCap = "round";
    ctx.strokeStyle = kind === "forest" ? "#4a3a28" : kind === "meadow" ? "#6a5a38" : "#6b5340";
    ctx.lineWidth = kind === "forest" ? 4.5 : 7;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(px(a.x), py(a.z));
    ctx.lineTo(px(b.x), py(b.z));
    ctx.stroke();
    ctx.strokeStyle = "#3a2a20";
    ctx.lineWidth = kind === "forest" ? 1.4 : 2.2;
    ctx.globalAlpha = 0.55;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  /* площади городов — утоптанная земля */
  for (const id of VT.CITY_IDS) {
    const c = VT.CITIES[id];
    stamp(c.x, c.z, c.r * 0.85, "#8a7358", 0.55);
    stamp(c.x, c.z, c.r * 0.45, "#7a6550", 0.4);
  }

  grain(ctx, W, H, 8, rng);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
};
