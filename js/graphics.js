// Pre-baked procedural PBR-inspired textures, clearcoat flake shader map,
// translucent foliage sprites, and lightweight volumetric god-ray cache.
// Built once at startup into offscreen canvases for zero-lag 60 FPS playback.

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Fast deterministic PRNG for crisp reproducible micro-detail
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class GraphicsAssets {
  constructor(targetCtx) {
    this.ctx = targetCtx;
    this.ready = false;
    this.patterns = {};
    this.canvases = {};
    this.treeSprites = [];
    this.sunGlow = null;
    this.buildAll();
  }

  buildAll() {
    this.canvases.earth = this._bakeEarthTexture();
    this.canvases.mud = this._bakeMudTexture();
    this.canvases.concrete = this._bakeConcreteTexture();
    this.canvases.wood = this._bakeWoodTexture();
    this.canvases.ice = this._bakeIceTexture();
    this.canvases.soap = this._bakeSoapTexture();
    this.canvases.metal = this._bakeMetalTexture();
    this.canvases.hazard = this._bakeHazardPattern();
    this.canvases.flake = this._bakeClearcoatFlakeTexture();
    this.canvases.grassCap = this._bakeGrassTexture();
    this.canvases.grassEdge = this._bakeGrassEdgeStrip();
    this.canvases.soapEdge = this._bakeSoapEdgeStrip();

    for (const [k, c] of Object.entries(this.canvases)) {
      this.patterns[k] = this.ctx.createPattern(c, 'repeat');
    }
    this.grassEdgePattern = this.ctx.createPattern(this.canvases.grassEdge, 'repeat-x');
    this.soapEdgePattern = this.ctx.createPattern(this.canvases.soapEdge, 'repeat-x');

    // Pre-bake translucent sunlit tree canopies (consistent top-left light source!)
    this.treeSprites = [
      this._bakeTranslucentTree(178, 206, 101),
      this._bakeTranslucentTree(164, 186, 207),
      this._bakeTranslucentTree(192, 218, 313),
    ];

    // Pre-bake soft sun bloom halo & dreamy feathered god-ray fan (top-left light direction!)
    this.sunGlow = this._bakeSunGlow();
    this.godRaySprite = this._bakeGodRays();
    this.ready = true;
  }

  // Photoscanned-style layered soil / sandstone strata with pebbles, AO pits & cracks
  _bakeEarthTexture() {
    const size = 128;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const rand = mulberry32(42);

    // Subtle stratified mineral base
    g.fillStyle = 'rgba(0,0,0,0)';
    g.clearRect(0, 0, size, size);

    // Soft sedimentary strata bands
    for (let y = 0; y < size; y += 8) {
      const dark = rand() < 0.5;
      g.fillStyle = dark ? 'rgba(30, 18, 6, 0.11)' : 'rgba(255, 232, 185, 0.08)';
      g.fillRect(0, y, size, 3 + rand() * 5);
    }

    // High-frequency mineral speckles & pores
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 1.9;
      g.fillStyle = rand() < 0.55
        ? `rgba(28, 16, 6, ${0.07 + rand() * 0.14})`
        : `rgba(255, 235, 195, ${0.06 + rand() * 0.12})`;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    // Embedded rounded pebbles with top highlight + bottom AO shadow
    for (let i = 0; i < 24; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 3 + rand() * 5.5;
      const ry = rx * (0.55 + rand() * 0.25);
      // AO under shadow
      g.fillStyle = 'rgba(20, 12, 4, 0.22)';
      g.beginPath();
      g.ellipse(x + 0.8, y + 1.4, rx, ry, rand() * 0.4, 0, Math.PI * 2);
      g.fill();
      // Pebble body
      g.fillStyle = `rgba(180, 160, 130, ${0.18 + rand() * 0.14})`;
      g.beginPath();
      g.ellipse(x, y, rx, ry, rand() * 0.4, 0, Math.PI * 2);
      g.fill();
      // Sunlit lip
      g.fillStyle = 'rgba(255, 250, 235, 0.22)';
      g.beginPath();
      g.ellipse(x - 1, y - 1, rx * 0.48, ry * 0.35, -0.2, 0, Math.PI * 2);
      g.fill();
    }

    // Subtle hairline fracture lines
    g.strokeStyle = 'rgba(25, 14, 5, 0.16)';
    g.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      let px = rand() * size;
      let py = rand() * size;
      g.beginPath();
      g.moveTo(px, py);
      for (let s = 0; s < 4; s++) {
        px += (rand() - 0.5) * 18;
        py += rand() * 9;
        g.lineTo(px, py);
      }
      g.stroke();
    }

    // Tiny embedded soil roots near upper strata
    g.strokeStyle = 'rgba(68, 42, 18, 0.24)';
    g.lineWidth = 1.15;
    for (let i = 0; i < 6; i++) {
      let rx = 8 + rand() * (size - 16);
      let ry = 2 + rand() * 14;
      g.beginPath();
      g.moveTo(rx, ry);
      g.quadraticCurveTo(rx + (rand() - 0.5) * 14, ry + 10, rx + (rand() - 0.5) * 18, ry + 20 + rand() * 12);
      g.stroke();
    }

    return c;
  }

  // Darker textured mud cap / soft clay surface (seamless 128×128 tile)
  _bakeMudTexture() {
    const size = 128;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const rand = mulberry32(4242);

    g.fillStyle = '#5C3A21';
    g.fillRect(0, 0, size, size);

    for (let i = 0; i < 280; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 3.2;
      g.fillStyle = rand() < 0.6 ? 'rgba(35, 18, 8, 0.28)' : 'rgba(130, 88, 52, 0.22)';
      g.beginPath();
      g.ellipse(x, y, r, r * 0.65, rand() * 0.5, 0, Math.PI * 2);
      g.fill();
    }
    // Glossy damp mud sheen streaks
    g.fillStyle = 'rgba(255, 232, 200, 0.12)';
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.ellipse(rand() * size, rand() * size, 10 + rand() * 14, 2.2, -0.1, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  // Seamless diagonal hazard stripe pattern for metal beams & moving platforms
  _bakeHazardPattern() {
    const size = 48;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    g.fillStyle = '#F59E0B';
    g.fillRect(0, 0, size, size);
    g.fillStyle = '#1E293B';
    g.beginPath();
    g.moveTo(-size, 0); g.lineTo(-size + 14, 0); g.lineTo(14, size); g.lineTo(0, size);
    g.moveTo(0, 0); g.lineTo(14, 0); g.lineTo(size + 14, size); g.lineTo(size, size);
    g.moveTo(size * 0.5, 0); g.lineTo(size * 0.5 + 14, 0); g.lineTo(size * 1.5 + 14, size); g.lineTo(size * 1.5, size);
    g.fill();
    // Wrap stripe cleanly
    g.beginPath();
    g.moveTo(size * -0.5, 0); g.lineTo(size * -0.5 + 14, 0); g.lineTo(size * 0.5 + 14, size); g.lineTo(size * 0.5, size);
    g.fill();
    return c;
  }

  // Cached per-theme scalloped grass fringe so LV 2 / LV 4 / LV 5 fringes match deckTop seamlessly
  getGrassEdgePattern(color) {
    if (!this._grassEdgeCache) this._grassEdgeCache = new Map();
    const key = color || '#22C55E';
    let pat = this._grassEdgeCache.get(key);
    if (!pat) {
      const strip = this._bakeGrassEdgeStrip(key);
      pat = this.ctx.createPattern(strip, 'repeat-x');
      this._grassEdgeCache.set(key, pat);
    }
    return pat;
  }

  // Pre-baked overhanging scalloped grass tuft edge strip (128×20, repeat-x)
  _bakeGrassEdgeStrip(baseColor = '#22C55E') {
    const w = 128;
    const h = 20;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    const rand = mulberry32(6161);

    // Subtle dark AO shadow right below scalloped overhanging turf
    g.fillStyle = 'rgba(15, 23, 42, 0.24)';
    for (let x = 0; x < w; x += 16) {
      const r = 7 + (x % 3 === 0 ? 2 : 0);
      g.beginPath();
      g.arc(x + 8, 5, r + 1, 0, Math.PI);
      g.fill();
    }
    // Overhanging theme-matched grass scallops
    g.fillStyle = baseColor;
    g.strokeStyle = '#1E293B';
    g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0; x < w; x += 16) {
      const depth = 7 + Math.floor(rand() * 7);
      g.quadraticCurveTo(x + 8, depth + 4, x + 16, 4);
    }
    g.lineTo(w, 0);
    g.closePath();
    g.fill();
    g.stroke();

    // Subtle shade glaze so fringe sits naturally beneath deck cap
    g.fillStyle = 'rgba(15, 23, 42, 0.14)';
    g.fillRect(0, 0, w, 4);

    // Bright top-left sunlit blade accents
    g.strokeStyle = 'rgba(255, 255, 245, 0.45)';
    g.lineWidth = 1.4;
    for (let x = 6; x < w; x += 22) {
      g.beginPath();
      g.moveTo(x, 2);
      g.lineTo(x + 3, 7);
      g.stroke();
    }
    return c;
  }

  // Pre-baked dripping soap foam edge strip (128×26, repeat-x)
  _bakeSoapEdgeStrip() {
    const w = 128;
    const h = 26;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    const rand = mulberry32(7272);

    // Soft under-drip tint
    g.fillStyle = 'rgba(15, 118, 110, 0.20)';
    for (let x = 8; x < w; x += 20) {
      const len = 8 + rand() * 11;
      g.beginPath();
      g.roundRect(x - 4, 2, 10, len, 5);
      g.fill();
    }
    // Pearly white foam drips
    g.fillStyle = '#FFFFFF';
    g.strokeStyle = 'rgba(203, 213, 225, 0.72)';
    g.lineWidth = 1.2;
    for (let x = 6; x < w; x += 18) {
      const len = 6 + Math.floor(rand() * 12);
      const r = 4.5 + rand() * 3;
      g.beginPath();
      g.roundRect(x - r * 0.7, 0, r * 1.4, len, r * 0.7);
      g.fill();
      g.stroke();
      // Tiny iridescent pastel rim
      g.fillStyle = (x % 36 < 18) ? 'rgba(244, 114, 182, 0.26)' : 'rgba(103, 232, 249, 0.28)';
      g.beginPath();
      g.arc(x + 1, len - 3, r * 0.38, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#FFFFFF';
    }
    return c;
  }

  // Weathered architectural concrete facade grain
  _bakeConcreteTexture() {
    const size = 128;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const rand = mulberry32(99);

    for (let i = 0; i < 720; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 1 + rand() * 3.5;
      const h = 1 + rand() * 2.5;
      g.fillStyle = rand() < 0.5
        ? `rgba(15, 23, 42, ${0.03 + rand() * 0.06})`
        : `rgba(255, 255, 255, ${0.04 + rand() * 0.07})`;
      g.fillRect(x, y, w, h);
    }

    // Panel joints / form-tie marks
    g.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(size, 64);
    g.moveTo(64, 0);
    g.lineTo(64, size);
    g.stroke();

    return c;
  }

  // Warm timber wood grain with plank seams & subtle knots for crumbling planks & wooden posts
  _bakeWoodTexture() {
    const size = 128;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const rand = mulberry32(77);

    // Subtle alternating plank tones
    for (let py = 0; py < size; py += 32) {
      g.fillStyle = (py / 32) % 2 === 0 ? 'rgba(255, 232, 175, 0.08)' : 'rgba(65, 30, 6, 0.07)';
      g.fillRect(0, py, size, 32);
      g.strokeStyle = 'rgba(45, 20, 4, 0.24)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0, py);
      g.lineTo(size, py);
      g.stroke();
    }

    for (let y = 0; y < size; y += 2) {
      const tone = Math.sin(y * 0.19) * 0.5 + 0.5;
      g.strokeStyle = tone > 0.5
        ? `rgba(78, 38, 8, ${0.11 + rand() * 0.1})`
        : `rgba(255, 228, 170, ${0.06 + rand() * 0.08})`;
      g.lineWidth = 1.25;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 16; x <= size; x += 16) {
        g.lineTo(x, y + Math.sin((x + y) * 0.08) * 1.8);
      }
      g.stroke();
    }

    // Subtle wood knots
    [[84, 46, 9, 4.5], [28, 108, 7, 3.6]].forEach(([kx, ky, rx, ry]) => {
      g.strokeStyle = 'rgba(65, 30, 6, 0.28)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(kx, ky, rx, ry, 0.1, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.ellipse(kx, ky, rx * 0.5, ry * 0.48, 0.1, 0, Math.PI * 2);
      g.stroke();
    });

    // Plank seam nails with tiny top-left highlight
    for (let py = 0; py < size; py += 32) {
      [8, size - 10].forEach((nx) => {
        [py + 7, py + 25].forEach((ny) => {
          g.fillStyle = 'rgba(30, 18, 10, 0.55)';
          g.beginPath(); g.arc(nx, ny, 2.0, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(255, 240, 210, 0.42)';
          g.beginPath(); g.arc(nx - 0.6, ny - 0.6, 0.9, 0, Math.PI * 2); g.fill();
        });
      });
    }

    return c;
  }

  // Deep glacial crystalline ICE texture: seamless layered facets, sharp fractures, frost veins & sparkle glints
  _bakeIceTexture() {
    const size = 128;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const rand = mulberry32(3141);

    // Angular crystalline ice facets (kept inside tile bounds for seamless repeat)
    for (let i = 0; i < 22; i++) {
      const x = 4 + rand() * (size - 32);
      const y = 6 + rand() * (size - 32);
      const s = 14 + rand() * 24;
      const kind = rand();
      g.fillStyle = kind < 0.45
        ? 'rgba(240, 249, 255, 0.18)'
        : kind < 0.78
          ? 'rgba(186, 230, 253, 0.13)'
          : 'rgba(12, 74, 110, 0.14)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + s, y - s * (0.15 + rand() * 0.2));
      g.lineTo(x + s * 0.65, y + s * (0.5 + rand() * 0.25));
      g.lineTo(x - s * 0.1, y + s * 0.3);
      g.closePath();
      g.fill();
    }

    // Tile-aligned diagonal glass refraction streaks (exact 1:1 slope wraps cleanly!)
    g.save();
    g.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    for (let off = -size; off <= size; off += 64) {
      g.lineWidth = off === 0 ? 8 : 3.5;
      g.beginPath();
      g.moveTo(off, 0);
      g.lineTo(off + size, size);
      g.stroke();
    }
    g.restore();

    // Sharp branched internal ice fractures with dark backing for crisp depth
    for (let i = 0; i < 12; i++) {
      const pts = [];
      let px = rand() * size;
      let py = rand() * size;
      pts.push([px, py]);
      for (let s = 0; s < 4; s++) {
        px += (rand() - 0.5) * 28;
        py += (rand() - 0.35) * 24;
        pts.push([px, py]);
      }
      g.strokeStyle = 'rgba(7, 89, 133, 0.26)';
      g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(pts[0][0] + 1, pts[0][1] + 1);
      for (let s = 1; s < pts.length; s++) g.lineTo(pts[s][0] + 1, pts[s][1] + 1);
      g.stroke();

      g.strokeStyle = 'rgba(240, 249, 255, 0.68)';
      g.lineWidth = 1.15;
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let s = 1; s < pts.length; s++) g.lineTo(pts[s][0], pts[s][1]);
      g.stroke();
    }

    // Tiny trapped air bubbles inside glacier ice
    for (let i = 0; i < 24; i++) {
      const bx = rand() * size;
      const by = rand() * size;
      const br = 1 + rand() * 2.4;
      g.fillStyle = 'rgba(255, 255, 255, 0.38)';
      g.beginPath();
      g.arc(bx, by, br, 0, Math.PI * 2);
      g.fill();
    }

    // Crisp 4-point frost crystal sparkles
    for (let i = 0; i < 14; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const r = 2.2 + rand() * 2.8;
      g.strokeStyle = `rgba(255, 255, 255, ${0.45 + rand() * 0.45})`;
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(sx - r, sy); g.lineTo(sx + r, sy);
      g.moveTo(sx, sy - r); g.lineTo(sx, sy + r);
      g.stroke();
    }

    return c;
  }

  // Glossy Iridescent SOAP texture (100% seamless tile: periodic swirls + wrapped bubbles & glints!)
  _bakeSoapTexture() {
    const size = 128;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const rand = mulberry32(9001);

    // Seamless periodic marbled soap ribbons (exact 0 == size Y and slope!)
    const swirls = [
      'rgba(244, 114, 182, 0.16)', // pastel pink
      'rgba(167, 243, 208, 0.18)', // mint foam
      'rgba(196, 181, 253, 0.16)', // lavender
      'rgba(255, 255, 255, 0.22)', // pearl white
    ];
    for (let i = 0; i < 8; i++) {
      g.strokeStyle = swirls[i % swirls.length];
      g.lineWidth = 12 + rand() * 14;
      g.lineCap = 'butt';
      const y0 = (i / 8) * size;
      const amp = 8 + (i % 3) * 4;
      const phase = i * 1.1;
      for (let oy = -size; oy <= size; oy += size) {
        g.beginPath();
        for (let x = 0; x <= size; x += 8) {
          const y = y0 + oy + Math.sin((x / size) * Math.PI * 2 + phase) * amp;
          if (x === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
    }

    // Iridescent glossy soap bubbles wrapped seamlessly across edges
    for (let i = 0; i < 24; i++) {
      const bx = rand() * size;
      const by = rand() * size;
      const r = 4 + rand() * 10;
      const rimCol = rand() < 0.5 ? 'rgba(244, 114, 182, 0.32)' : 'rgba(103, 232, 249, 0.32)';
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          const x = bx + ox;
          const y = by + oy;
          if (x + r < 0 || x - r > size || y + r < 0 || y - r > size) continue;
          const fill = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
          fill.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
          fill.addColorStop(0.65, 'rgba(255, 255, 255, 0.06)');
          fill.addColorStop(1, rimCol);
          g.fillStyle = fill;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = 'rgba(255, 255, 255, 0.56)';
          g.lineWidth = 1.1;
          g.stroke();
          g.strokeStyle = 'rgba(255, 255, 255, 0.88)';
          g.lineWidth = 1.35;
          g.beginPath();
          g.arc(x, y, r * 0.65, -2.55, -1.55);
          g.stroke();
        }
      }
    }

    // Fine white suds foam speckles (wrapped seamlessly)
    for (let i = 0; i < 64; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const sr = 0.9 + rand() * 1.7;
      g.fillStyle = `rgba(255, 255, 255, ${0.24 + rand() * 0.38})`;
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          const x = sx + ox;
          const y = sy + oy;
          if (x + sr < 0 || x - sr > size || y + sr < 0 || y - sr > size) continue;
          g.beginPath();
          g.arc(x, y, sr, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    return c;
  }

  // Brushed metallic steel surface with diamond-plate grip & rivets for girders & machinery
  _bakeMetalTexture() {
    const size = 96;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const rand = mulberry32(555);

    for (let i = 0; i < 160; i++) {
      const y = rand() * size;
      g.strokeStyle = rand() < 0.5
        ? `rgba(255, 255, 255, ${0.07 + rand() * 0.1})`
        : `rgba(15, 23, 42, ${0.05 + rand() * 0.08})`;
      g.lineWidth = 0.8 + rand() * 0.8;
      g.beginPath();
      g.moveTo(rand() * size * 0.25, y);
      g.lineTo(size * (0.4 + rand() * 0.6), y);
      g.stroke();
    }
    // Subtle diamond-plate bumps
    g.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    g.lineWidth = 1.6;
    for (let y = 12; y < size; y += 24) {
      for (let x = 12; x < size; x += 24) {
        const flip = ((x + y) / 24) % 2 === 0;
        g.beginPath();
        g.moveTo(x - 4, y + (flip ? -3 : 3));
        g.lineTo(x + 4, y + (flip ? 3 : -3));
        g.stroke();
      }
    }
    // Corner rivets (top-left highlight + bottom-right shade)
    [6, size - 6].forEach((rx) => {
      [6, size - 6, size * 0.5].forEach((ry) => {
        g.fillStyle = 'rgba(15, 23, 42, 0.34)';
        g.beginPath(); g.arc(rx + 0.7, ry + 0.8, 2.4, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(226, 232, 240, 0.45)';
        g.beginPath(); g.arc(rx, ry, 2.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255, 255, 255, 0.72)';
        g.beginPath(); g.arc(rx - 0.7, ry - 0.7, 0.8, 0, Math.PI * 2); g.fill();
      });
    });
    return c;
  }

  // Dense stylized turf blade texture with tiny sunlit highlights & daisy specks
  _bakeGrassTexture() {
    const w = 96;
    const h = 32;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    const rand = mulberry32(222);

    for (let i = 0; i < 145; i++) {
      const x = rand() * w;
      const y = 3 + rand() * (h - 5);
      const tilt = (rand() - 0.5) * 4.5;
      g.strokeStyle = rand() < 0.48
        ? 'rgba(255, 255, 195, 0.28)'
        : 'rgba(6, 78, 59, 0.26)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + tilt, y - 5 - rand() * 5);
      g.stroke();
    }
    // Subtle clover / wildflower dots
    for (let i = 0; i < 5; i++) {
      g.fillStyle = rand() < 0.5 ? 'rgba(254, 240, 138, 0.65)' : 'rgba(255, 255, 255, 0.65)';
      g.beginPath();
      g.arc(rand() * w, 5 + rand() * (h - 10), 1.6, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  // Automotive Clearcoat Metallic-Flake Shader Map!
  _bakeClearcoatFlakeTexture() {
    const size = 96;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const rand = mulberry32(8888);

    const tints = [
      'rgba(255, 255, 255, 0.85)',
      'rgba(254, 249, 195, 0.72)',
      'rgba(186, 230, 253, 0.72)',
      'rgba(251, 207, 232, 0.65)',
      'rgba(167, 243, 208, 0.68)',
    ];

    for (let i = 0; i < 130; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.8 + rand() * 1.45;
      g.fillStyle = tints[Math.floor(rand() * tints.length)];
      g.save();
      g.translate(x, y);
      g.rotate(rand() * Math.PI);
      // Tiny diamond crystal flake
      g.beginPath();
      g.moveTo(0, -r * 1.3);
      g.lineTo(r * 0.9, 0);
      g.lineTo(0, r * 1.3);
      g.lineTo(-r * 0.9, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
    return c;
  }

  // Lush foliage tree sprite with genuine backlit Leaf Translucency (SSS glow toward the sun on upper-right!)
  _bakeTranslucentTree(w, h, seed) {
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    const rand = mulberry32(seed);
    const cx = w * 0.5;

    // Trunk with curved organic bark + shadow side
    g.save();
    g.fillStyle = '#78350f';
    g.strokeStyle = '#1e293b';
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(cx - 11, h - 2);
    g.quadraticCurveTo(cx - 6, h * 0.62, cx - 5, h * 0.38);
    g.lineTo(cx + 6, h * 0.38);
    g.quadraticCurveTo(cx + 7, h * 0.62, cx + 12, h - 2);
    g.closePath();
    g.fill();
    g.stroke();
    // Sunlit bark rim facing top-left light
    g.fillStyle = 'rgba(253, 230, 138, 0.28)';
    g.fillRect(cx - 5, h * 0.42, 4, h * 0.52);
    g.restore();

    // Canopy puffs (built back-to-front: deep AO -> lush mid-green -> warm translucent backlit rim!)
    const puffs = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + rand() * 0.4;
      const dist = 14 + rand() * 24;
      puffs.push({
        x: cx + Math.cos(a) * dist * 1.15,
        y: h * 0.34 + Math.sin(a) * dist * 0.85,
        r: 20 + rand() * 14,
      });
    }
    puffs.push({ x: cx, y: h * 0.31, r: 28 });

    // Layer 1: Soft dark-outline silhouette base
    g.fillStyle = '#14532d';
    for (const pf of puffs) {
      g.beginPath();
      g.arc(pf.x + 1.5, pf.y + 3, pf.r + 2.2, 0, Math.PI * 2);
      g.fill();
    }

    // Layer 2: Rich occluded mid-tone green
    g.fillStyle = '#16a34a';
    for (const pf of puffs) {
      g.beginPath();
      g.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
      g.fill();
    }

    // Layer 3: Individual leaf tufts with darker bottom-right AO
    for (let i = 0; i < 42; i++) {
      const pf = puffs[Math.floor(rand() * puffs.length)];
      const lx = pf.x + (rand() - 0.5) * pf.r * 1.4;
      const ly = pf.y + (rand() - 0.5) * pf.r * 1.3;
      const sunDot = (cx - lx) * 0.015 + (h * 0.35 - ly) * 0.025; // higher near top-left sun!
      if (sunDot > 0.25) {
        g.fillStyle = rand() < 0.5 ? '#bef264' : '#d9f99d';
      } else if (sunDot > -0.1) {
        g.fillStyle = '#4ade80';
      } else {
        g.fillStyle = '#15803d';
      }
      g.save();
      g.translate(lx, ly);
      g.rotate(rand() * Math.PI);
      g.beginPath();
      g.ellipse(0, 0, 5 + rand() * 5, 3 + rand() * 2.5, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Layer 4: Outer sunlit subsurface glow (top-left catches bright sun!)
    g.save();
    g.globalCompositeOperation = 'lighter';
    const sss = g.createRadialGradient(cx - 28, h * 0.22, 6, cx - 18, h * 0.28, 56);
    sss.addColorStop(0, 'rgba(250, 240, 120, 0.42)');
    sss.addColorStop(0.55, 'rgba(163, 230, 53, 0.16)');
    sss.addColorStop(1, 'rgba(163, 230, 53, 0)');
    g.fillStyle = sss;
    g.beginPath();
    g.arc(cx - 12, h * 0.28, 58, 0, Math.PI * 2);
    g.fill();
    g.restore();

    return c;
  }

  _bakeSunGlow() {
    const size = 260;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const r = size * 0.5;
    const grad = g.createRadialGradient(r, r, 24, r, r, r);
    grad.addColorStop(0, 'rgba(255, 251, 220, 0.92)');
    grad.addColorStop(0.32, 'rgba(253, 224, 71, 0.48)');
    grad.addColorStop(0.65, 'rgba(253, 224, 71, 0.14)');
    grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  // Soft feathered volumetric crepuscular god-ray fan anchored at top-left (baked once at 420×420)
  _bakeGodRays() {
    const size = 420;
    const c = makeCanvas(size, size);
    const g = c.getContext('2d');
    const ox = size * 0.12;
    const oy = size * 0.10;

    const shafts = [
      { angle: 0.20, spread: 0.050, alpha: 0.16 },
      { angle: 0.40, spread: 0.075, alpha: 0.22 },
      { angle: 0.64, spread: 0.055, alpha: 0.19 },
      { angle: 0.88, spread: 0.085, alpha: 0.26 },
      { angle: 1.10, spread: 0.065, alpha: 0.21 },
    ];

    for (const s of shafts) {
      const len = size * 1.15;
      const gx = ox + Math.cos(s.angle) * len;
      const gy = oy + Math.sin(s.angle) * len;
      const grad = g.createLinearGradient(ox, oy, gx, gy);
      grad.addColorStop(0, `rgba(255, 250, 205, ${s.alpha})`);
      grad.addColorStop(0.55, `rgba(255, 245, 190, ${s.alpha * 0.42})`);
      grad.addColorStop(1, 'rgba(255, 245, 190, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(ox, oy);
      g.lineTo(ox + Math.cos(s.angle - s.spread) * len, oy + Math.sin(s.angle - s.spread) * len);
      g.lineTo(ox + Math.cos(s.angle + s.spread) * len, oy + Math.sin(s.angle + s.spread) * len);
      g.closePath();
      g.fill();
    }
    return c;
  }
}

// Helper: draw clearcoat metallic-flake shimmer clipped inside current path
export function applyClearcoatFlake(ctx, assets, x, y, w, h, time, strength = 0.28) {
  if (!assets || !assets.patterns.flake) return;
  ctx.save();
  ctx.globalAlpha = strength;
  // Gliding micro-flake offset simulates shifting view angle
  const shiftX = Math.sin(time * 1.4) * 14 + x * 0.15;
  const shiftY = Math.cos(time * 1.1) * 10;
  ctx.translate(shiftX, shiftY);
  ctx.fillStyle = assets.patterns.flake;
  ctx.fillRect(x - shiftX, y - shiftY, w, h);
  ctx.restore();
}
