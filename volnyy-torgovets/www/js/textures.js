/* Живописные канвасные текстуры — не лоу-поли, не пиксель-арт */
window.VT = window.VT || {};
VT.TEX = {};

function mulberry32(a) {
  return function() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function lerpC(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = ((pa>>16)&255) + (((pb>>16)&255)-((pa>>16)&255))*t;
  const g = ((pa>>8)&255) + (((pb>>8)&255)-((pa>>8)&255))*t;
  const bch = (pa&255) + ((pb&255)-(pa&255))*t;
  return `rgb(${r|0},${g|0},${bch|0})`;
}

function dabs(ctx, w, h, colors, n, size, rng) {
  for (let i = 0; i < n; i++) {
    const c = colors[(rng() * colors.length) | 0];
    ctx.fillStyle = c;
    ctx.globalAlpha = 0.08 + rng() * 0.22;
    ctx.beginPath();
    const x = rng() * w, y = rng() * h;
    ctx.ellipse(x, y, size * (0.4 + rng()), size * (0.25 + rng() * 0.6), rng() * Math.PI, 0, Math.PI * 2);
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
    d[i+1] = Math.max(0, Math.min(255, d[i+1] + n));
    d[i+2] = Math.max(0, Math.min(255, d[i+2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function make(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

VT.TEX.build = function() {
  const T = {};
  T.grass = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(11);
    ctx.fillStyle = "#4a6a38"; ctx.fillRect(0,0,w,h);
    dabs(ctx, w, h, ["#3d5a30","#5a7a40","#6a8448","#3a4e28","#708850","#2f4a24"], 900, 28, rng);
    grain(ctx, w, h, 18, rng);
  });
  T.grass.repeat.set(18, 12);

  T.field = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(22);
    ctx.fillStyle = "#c4a45a"; ctx.fillRect(0,0,w,h);
    for (let y = 0; y < h; y += 6) {
      ctx.strokeStyle = `rgba(140,110,40,${0.15+rng()*0.2})`;
      ctx.lineWidth = 2 + rng()*2;
      ctx.beginPath();
      ctx.moveTo(0, y + rng()*3);
      ctx.lineTo(w, y + rng()*3);
      ctx.stroke();
    }
    dabs(ctx, w, h, ["#d8b868","#b89040","#e0c878","#9a7838"], 400, 18, rng);
  });
  T.field.repeat.set(8, 8);

  T.dirt = make(512, 512, (ctx, w, h) => {
    const rng = mulberry32(33);
    ctx.fillStyle = "#6b5340"; ctx.fillRect(0,0,w,h);
    dabs(ctx, w, h, ["#5a4434","#7a6048","#4a382c","#8a6a50","#3a2c22"], 700, 22, rng);
    // колея — продавленные края
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#3a2a20";
    ctx.fillRect(w*0.28, 0, w*0.09, h);
    ctx.fillRect(w*0.62, 0, w*0.09, h);
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = "#8a7058";
    ctx.fillRect(w*0.26, 0, 6, h);
    ctx.fillRect(w*0.70, 0, 6, h);
    ctx.globalAlpha = 1;
    grain(ctx, w, h, 22, rng);
  });
  T.dirt.repeat.set(2, 8);

  T.salt = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(44);
    ctx.fillStyle = "#d8d0c4"; ctx.fillRect(0,0,w,h);
    dabs(ctx, w, h, ["#f0ece4","#c8c0b4","#e8e0d4","#b8b0a4","#fffaf0"], 500, 20, rng);
  });
  T.salt.repeat.set(6, 6);

  T.stone = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(55);
    ctx.fillStyle = "#8a8078"; ctx.fillRect(0,0,w,h);
    dabs(ctx, w, h, ["#9a9088","#7a7068","#6a6058","#aaa098","#5a5048"], 280, 24, rng);
    for (let i=0;i<40;i++) {
      ctx.strokeStyle = `rgba(40,30,24,${0.12+rng()*0.2})`;
      ctx.lineWidth = 1+rng()*2;
      const x=rng()*w,y=rng()*h;
      ctx.strokeRect(x,y,20+rng()*40,12+rng()*24);
    }
    grain(ctx, w, h, 16, rng);
  });
  T.stone.repeat.set(2, 2);

  T.wood = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(66);
    ctx.fillStyle = "#6a4a30"; ctx.fillRect(0,0,w,h);
    for (let x=0;x<w;x++) {
      const n = Math.sin(x*0.2)*4 + Math.sin(x*0.07)*8;
      ctx.strokeStyle = lerpC("#5a3a22", "#8a6240", rng());
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x+n, h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    grain(ctx, w, h, 14, rng);
  });
  T.wood.repeat.set(1, 1);

  T.plaster = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(77);
    ctx.fillStyle = "#d4c4a8"; ctx.fillRect(0,0,w,h);
    dabs(ctx, w, h, ["#e0d2b8","#c8b898","#dccab0","#bca888","#efe4cc"], 360, 22, rng);
    grain(ctx, w, h, 12, rng);
  });

  T.thatch = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(88);
    ctx.fillStyle = "#8a6a38"; ctx.fillRect(0,0,w,h);
    for (let y=0;y<h;y+=3) {
      ctx.strokeStyle = rng()>0.5 ? "#7a5a30" : "#9a7a44";
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(0,y); ctx.lineTo(w,y+rng()*4-2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });

  T.tile = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(99);
    ctx.fillStyle = "#7a3a38"; ctx.fillRect(0,0,w,h);
    for (let y=0;y<h;y+=10) {
      for (let x=0;x<w;x+=18) {
        const ox = (y/10|0)%2 ? 9 : 0;
        ctx.fillStyle = lerpC("#6a3030", "#9a5048", rng());
        ctx.fillRect(x+ox, y, 16, 8);
        ctx.strokeStyle = "rgba(40,10,10,0.35)";
        ctx.strokeRect(x+ox, y, 16, 8);
      }
    }
  });

  T.canvas = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(111);
    ctx.fillStyle = "#c8b894"; ctx.fillRect(0,0,w,h);
    dabs(ctx, w, h, ["#d4c4a0","#b8a878","#e0d4b0","#a09070"], 200, 18, rng);
    for (let i=0;i<8;i++) {
      ctx.strokeStyle = "rgba(80,60,40,0.15)";
      ctx.beginPath(); ctx.moveTo(i*32,0); ctx.lineTo(i*32+8,h); ctx.stroke();
    }
  });

  T.water = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(122);
    ctx.fillStyle = "#3a5a62"; ctx.fillRect(0,0,w,h);
    dabs(ctx, w, h, ["#4a6a72","#2a4a52","#5a7a80","#1a3a44","#6a8a88"], 400, 26, rng);
  });
  T.water.repeat.set(10, 4);
  T.water.wrapS = T.water.wrapT = THREE.RepeatWrapping;

  T.bark = make(128, 256, (ctx, w, h) => {
    const rng = mulberry32(133);
    ctx.fillStyle = "#4a3428"; ctx.fillRect(0,0,w,h);
    for (let y=0;y<h;y++) {
      ctx.fillStyle = rng()>0.5?"#3a281c":"#5a4434";
      ctx.fillRect(rng()*w, y, 3+rng()*8, 1);
    }
  });

  T.leaf = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(144);
    ctx.fillStyle = "#2d4a28"; ctx.fillRect(0,0,w,h);
    dabs(ctx, w, h, ["#3d6a34","#245020","#4a7a3a","#1a3818","#5a8a44"], 500, 16, rng);
  });

  T.cobble = make(256, 256, (ctx, w, h) => {
    const rng = mulberry32(155);
    ctx.fillStyle = "#7a746c"; ctx.fillRect(0,0,w,h);
    for (let i=0;i<80;i++) {
      ctx.fillStyle = lerpC("#6a645c", "#9a948c", rng());
      ctx.beginPath();
      ctx.ellipse(rng()*w, rng()*h, 8+rng()*14, 6+rng()*10, rng(), 0, 6.28);
      ctx.fill();
    }
    grain(ctx, w, h, 10, rng);
  });

  T.sack = make(128, 128, (ctx, w, h) => {
    const rng = mulberry32(166);
    ctx.fillStyle = "#b89a68"; ctx.fillRect(0,0,w,h);
    dabs(ctx, w, h, ["#c8aa78","#a88a58","#d4b888"], 80, 14, rng);
  });

  T.mark = make(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#6a3a22"; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = "#d4b070";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(w/2, h/2+8, 36, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w/2, 28); ctx.lineTo(w/2, h-20);
    ctx.stroke();
  });

  VT.TEX.maps = T;
  return T;
};
