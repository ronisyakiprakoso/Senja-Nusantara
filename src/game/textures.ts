import * as THREE from 'three';

export interface ProceduralTextures {
  teakAlbedo: THREE.CanvasTexture;
  teakBump: THREE.CanvasTexture;
  sailAlbedo: THREE.CanvasTexture;
  candiAlbedo: THREE.CanvasTexture;
  candiBump: THREE.CanvasTexture;
  rockAlbedo: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  terrainMicroBump: THREE.CanvasTexture;
  terrainMicroAlbedo: THREE.CanvasTexture;
  frondAlbedo: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  foamSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createTeakTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5a3620';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let p = 0; p < 8; p++) {
    const y0 = p * plankH;
    const tone = (p % 2 === 0 ? 1 : -1) * 9 + Math.sin(p * 2.1) * 7;
    ctx.fillStyle = `rgb(${94 + tone}, ${56 + tone * 0.65}, ${33 + tone * 0.42})`;
    ctx.fillRect(0, y0, 512, plankH - 3);

    for (let i = 0; i < 60; i++) {
      const gy = y0 + (i / 60) * plankH;
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(28,14,6,0.28)' : 'rgba(170,114,68,0.18)';
      ctx.lineWidth = i % 5 === 0 ? 2.0 : 1.1;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 24) {
        const wy = gy + Math.sin(x * 0.028 + i * 0.8 + p) * 2.5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Subtle brass nail heads along plank joints
    ctx.fillStyle = '#24140a';
    ctx.fillRect(0, y0 + plankH - 3, 512, 3);
    ctx.fillStyle = 'rgba(205, 165, 85, 0.55)';
    for (let nx = 24; nx < 512; nx += 128) {
      ctx.beginPath();
      ctx.arc(nx, y0 + 10, 2.5, 0, Math.PI * 2);
      ctx.arc(nx, y0 + plankH - 12, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAniso;

  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, p * 32 + 30, 256, 2);
    for (let i = 0; i < 16; i++) {
      bctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
      bctx.fillRect(0, p * 32 + i * 1.9, 256, 1.2);
    }
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;

  return { albedo, bump };
}

function createSailTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#efe1c4');
  grad.addColorStop(0.6, '#dec89f');
  grad.addColorStop(1, '#c4a678');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven linen fibers & seam stitching
  ctx.strokeStyle = 'rgba(105, 76, 44, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  // Panel stitch seams
  ctx.strokeStyle = 'rgba(72, 48, 28, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 96; y < 400; y += 96) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Deep terracotta-indigo Nusantara batik border
  ctx.fillStyle = '#8b3220';
  ctx.fillRect(0, 412, 512, 34);
  ctx.fillStyle = '#18323f';
  ctx.fillRect(0, 454, 512, 22);
  ctx.fillStyle = '#cf9336';
  ctx.fillRect(0, 400, 512, 7);
  ctx.fillRect(0, 448, 512, 4);

  ctx.fillStyle = '#eed492';
  for (let x = 16; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 418);
    ctx.lineTo(x + 9, 429);
    ctx.lineTo(x, 440);
    ctx.lineTo(x - 9, 429);
    ctx.closePath();
    ctx.fill();
  }

  // Weathered Surya crest
  const cx = 256;
  const cy = 225;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#8e3522';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#b96126';
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(0, -98);
    ctx.lineTo(13, -58);
    ctx.lineTo(-13, -58);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#cf9130';
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2dca8';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle salt-spray edge weathering
  const vig = ctx.createRadialGradient(256, 230, 140, 256, 256, 360);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(65,45,28,0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCandiTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#655f55';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 42;
    for (let x = -offset; x < 512; x += 86) {
      const shade = Math.floor(Math.sin(x * 0.13 + r * 3.1) * 16);
      ctx.fillStyle = `rgb(${102 + shade}, ${96 + shade}, ${86 + shade})`;
      ctx.fillRect(x + 2, r * rowH + 2, 82, rowH - 4);

      if (Math.sin(x * 0.27 + r * 1.9) > 0.25) {
        ctx.fillStyle = 'rgba(56, 82, 46, 0.42)';
        ctx.fillRect(x + 4, r * rowH + rowH - 15, 78, 12);
      }
      ctx.fillStyle = 'rgba(30, 26, 22, 0.3)';
      ctx.fillRect(x + 12, r * rowH + 14, 62, 3);
    }
  }

  for (let i = 0; i < 2400; i++) {
    const nx = (i * 97) % 512;
    const ny = (i * 53 + Math.floor(i / 5) * 17) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,242,216,0.07)' : 'rgba(18,16,14,0.16)';
    ctx.fillRect(nx, ny, 3, 3);
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAniso;

  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#999999';
  bctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const offset = r % 2 === 0 ? 0 : 21;
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, r * 32, 256, 2);
    for (let x = -offset; x < 256; x += 43) {
      bctx.fillRect(x, r * 32, 2, 32);
    }
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;

  return { albedo, bump };
}

/** Richly stratified volcanic basalt & coastal cliff PBR texture */
function createRockTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4c4b47';
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal geological strata bands
  for (let y = 0; y < 512; y += 6) {
    const wave = Math.sin(y * 0.045) * 14 + Math.cos(y * 0.13) * 8;
    const base = 70 + wave;
    ctx.fillStyle = `rgb(${base + 4}, ${base + 2}, ${base - 4})`;
    ctx.fillRect(0, y, 512, 7);
  }

  // Craggy dark fracture fissures & weathered mineral patches
  for (let i = 0; i < 42; i++) {
    const fx = (i * 89) % 512;
    const fy = (i * 61) % 512;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(20, 18, 18, 0.45)' : 'rgba(135, 130, 118, 0.22)';
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    for (let s = 1; s <= 6; s++) {
      ctx.lineTo(fx + s * 18, fy + Math.sin(s * 1.4 + i) * 16);
    }
    ctx.stroke();
  }

  // Fine mineral grain & subtle lichen moss patches
  for (let i = 0; i < 4200; i++) {
    const rx = (i * 73 + Math.floor(i / 17) * 31) % 512;
    const ry = (i * 131 + Math.floor(i / 11) * 19) % 512;
    if (i % 29 === 0 && ry < 260) {
      ctx.fillStyle = 'rgba(62, 92, 54, 0.28)';
      ctx.fillRect(rx, ry, 10, 6);
    } else {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(240,234,220,0.06)' : 'rgba(12,10,12,0.16)';
      ctx.fillRect(rx, ry, 3, 3);
    }
  }

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);
  albedo.anisotropy = maxAniso;

  const [bc, bctx] = makeCanvas(512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 5) {
    const v = 128 + Math.sin(y * 0.09) * 35 + Math.cos(y * 0.24) * 20;
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, 512, 5);
  }
  for (let i = 0; i < 3500; i++) {
    const rx = (i * 73 + Math.floor(i / 17) * 31) % 512;
    const ry = (i * 131 + Math.floor(i / 11) * 19) % 512;
    bctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.18)';
    bctx.fillRect(rx, ry, 4, 3);
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);
  bump.anisotropy = maxAniso;

  return { albedo, bump };
}

/** Organic tiled soil/grass/sand micro-detail for lush realistic terrain */
function createTerrainMicroTextures(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 59 + Math.floor(i / 13) * 17) % 256;
    const y = (i * 97 + Math.floor(i / 19) * 23) % 256;
    const shade = 205 + ((i * 31) % 45);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, y, 3, 3);
  }
  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(24, 24);
  albedo.anisotropy = maxAniso;

  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 59 + Math.floor(i / 13) * 17) % 256;
    const y = (i * 97 + Math.floor(i / 19) * 23) % 256;
    const v = 90 + ((i * 37) % 90);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 4, 4);
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(24, 24);
  bump.anisotropy = maxAniso;

  return { albedo, bump };
}

/** Veined tropical palm frond texture */
function createFrondTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#3b6a35';
  ctx.fillRect(0, 0, 128, 256);
  // Central stem rib
  ctx.fillStyle = '#6c8d45';
  ctx.fillRect(60, 0, 8, 256);
  // Individual leaflet veins
  ctx.strokeStyle = 'rgba(18, 42, 16, 0.55)';
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 10) {
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(0, y + 18);
    ctx.moveTo(64, y);
    ctx.lineTo(128, y + 18);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRadialTexture(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(0.42, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const teak = createTeakTextures(maxAniso);
  const sailAlbedo = createSailTexture(maxAniso);
  const candi = createCandiTextures(maxAniso);
  const rock = createRockTextures(maxAniso);
  const micro = createTerrainMicroTextures(maxAniso);
  const frondAlbedo = createFrondTexture(maxAniso);
  const softGlow = createRadialTexture(
    'rgba(255,232,175,0.92)',
    'rgba(255,176,72,0.34)',
    'rgba(255,130,38,0)'
  );
  const foamSprite = createRadialTexture(
    'rgba(255,255,255,0.88)',
    'rgba(205,238,246,0.38)',
    'rgba(160,220,235,0)'
  );

  return {
    teakAlbedo: teak.albedo,
    teakBump: teak.bump,
    sailAlbedo,
    candiAlbedo: candi.albedo,
    candiBump: candi.bump,
    rockAlbedo: rock.albedo,
    rockBump: rock.bump,
    terrainMicroBump: micro.bump,
    terrainMicroAlbedo: micro.albedo,
    frondAlbedo,
    softGlow,
    foamSprite,
    dispose: () => {
      teak.albedo.dispose();
      teak.bump.dispose();
      sailAlbedo.dispose();
      candi.albedo.dispose();
      candi.bump.dispose();
      rock.albedo.dispose();
      rock.bump.dispose();
      micro.albedo.dispose();
      micro.bump.dispose();
      frondAlbedo.dispose();
      softGlow.dispose();
      foamSprite.dispose();
    },
  };
}
