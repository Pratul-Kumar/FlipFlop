import { drawCharacter, drawMiniStar } from './character.js';
import { applyClearcoatFlake } from './graphics.js';

const INK = '#1e293b';
// Cached label widths to avoid expensive per-frame measureText() calls
const textWidthCache = new Map();
function getTextWidth(ctx, font, text) {
  const key = `${font}|${text}`;
  let w = textWidthCache.get(key);
  if (w === undefined) {
    ctx.font = font;
    w = ctx.measureText(text).width;
    if (textWidthCache.size > 200) textWidthCache.clear();
    textWidthCache.set(key, w);
  }
  return w;
}

// Cached gradients so zero gradient objects are allocated per frame
let cachedSkyKey = '';
let cachedSkyGrad = null;
let cachedVigKey = '';
let cachedVigGrad = null;

export function renderWorld(ctx, w, h, state) {
  const {
    level,
    camera,
    player,
    outfit,
    time,
    particles,
    callouts,
    ghostFrame,
    tombstones = [],
    cursedModifier = null,
    deathFreeze = null,
    assets = null,
    quality = 'high',
  } = state;
  const theme = level.themeObj;
  const isLow = quality === 'low';
  const medFx = (quality === 'medium' || quality === 'high') && !!assets;
  const highFx = quality === 'high' && !!assets;
  const bananaCoinsActive = cursedModifier && cursedModifier.id === 'banana_coins';
  const allSoapActive = cursedModifier && cursedModifier.id === 'soap';

  const shakeX = camera.shake > 0.2 ? (Math.random() - 0.5) * camera.shake : 0;
  const shakeY = camera.shake > 0.2 ? (Math.random() - 0.5) * camera.shake : 0;
  const freezeZoom = deathFreeze && deathFreeze.timer > 0 ? 1.24 : 1;
  const totalZoom = camera.zoom * freezeZoom;

  // Visible world horizontal bounds for strict frustum culling
  const halfWorldW = (w * 0.5) / totalZoom + 180;
  const minX = camera.x - halfWorldW;
  const maxX = camera.x + halfWorldW;
  const visible = (x, width = 60) => x + width >= minX && x - width <= maxX;

  // 1. Cached daytime/sunset gradient sky
  const skyKey = `${h}|${theme.name}`;
  if (skyKey !== cachedSkyKey || !cachedSkyGrad) {
    cachedSkyKey = skyKey;
    cachedSkyGrad = ctx.createLinearGradient(0, 0, 0, h);
    cachedSkyGrad.addColorStop(0, theme.skyTop);
    cachedSkyGrad.addColorStop(0.55, theme.skyMid);
    cachedSkyGrad.addColorStop(1, theme.skyBottom);
  }
  ctx.fillStyle = cachedSkyGrad;
  ctx.fillRect(0, 0, w, h);

  // Sun with cached bloom sprite
  const sunX = w * 0.82;
  const sunY = h * 0.16;
  drawSun(ctx, sunX, sunY, theme.sunColor, time, isLow ? null : assets);

  // Dreamy feathered volumetric God Rays (MEDIUM & HIGH)
  if (medFx && assets.godRaySprite) {
    drawGodRays(ctx, sunX, sunY, w, h, camera.x, time, assets.godRaySprite);
  }

  // 2. Parallax clouds, balloons, ambient birds (HIGH), concrete skyline & hills
  drawClouds(ctx, w, h, camera.x, time, isLow ? 3 : 5);
  if (!isLow) drawBalloons(ctx, w, h, camera.x, time);
  if (highFx) drawAmbientBirds(ctx, w, h, camera.x, time);
  drawSkyline(ctx, w, h, camera.x * 0.12, theme.hillFar, theme.bldColors, 0.72, medFx ? assets : null);
  drawHills(ctx, w, h, camera.x * 0.22, theme.hillNear, 0.86, medFx);

  // Decorative backlit translucent trees perched along the near hillside (MEDIUM & HIGH)
  if (medFx) {
    drawParallaxTrees(ctx, w, h, camera.x * 0.22, 0.86, time, assets);
  }

  // 3. World Space
  ctx.save();
  ctx.translate(w * 0.5 + shakeX, h * 0.5 + shakeY);
  ctx.scale(totalZoom, totalZoom);
  ctx.translate(-camera.x, -camera.y);

  // Rail guides for moving & lag spike platforms
  for (const p of level.platforms) {
    if ((p.type === 'moving' || p.type === 'lag') && visible(p.baseX, p.w + (p.moveX || 120))) {
      drawMovingTrack(ctx, p);
    }
  }

  // Translucent world trees & subtle fluttering butterflies (HIGH)
  if (medFx) {
    for (const p of level.platforms) {
      if (p.type !== 'solid' || p.w < 300 || !visible(p.x, p.w)) continue;
      const treeCount = p.w > 700 ? 2 : 1;
      for (let ti = 0; ti < treeCount; ti++) {
        const tx = p.x + 88 + ti * (p.w - 200);
        if (!visible(tx, 120)) continue;
        const sprite = assets.treeSprites[Math.abs(Math.floor(tx * 0.013)) % assets.treeSprites.length];
        const sway = Math.sin(time * 1.8 + tx * 0.01) * 0.03;
        if (highFx) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
          ctx.beginPath();
          ctx.ellipse(tx - 34, p.y + 4, 48, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.save();
        ctx.translate(tx, p.y + 6);
        ctx.rotate(sway);
        ctx.drawImage(sprite, -sprite.width * 0.44, -sprite.height * 0.86, sprite.width * 0.88, sprite.height * 0.88);
        ctx.restore();
        if (highFx) {
          drawButterfly(ctx, tx + Math.sin(time * 2.4 + tx) * 44, p.y - 105 + Math.cos(time * 3.1 + ti) * 18, time + ti);
        }
      }
    }
  }

  // Goofy billboard signs
  for (const s of level.signs) {
    if (visible(s.x, 90)) drawSign(ctx, s, time, medFx ? assets : null);
  }

  // Tombstone markers (bot + player deaths)
  for (const ts of tombstones) {
    if (visible(ts.x, 120)) drawTombstone(ctx, ts, player, highFx);
  }

  // Checkpoints
  for (const cp of level.checkpoints) {
    if (visible(cp.x, 80)) drawCheckpoint(ctx, cp, time);
  }

  // Fake Finish Line
  if (level.fakeFinish && visible(level.fakeFinish.x, 140)) {
    drawFakeFinish(ctx, level.fakeFinish, medFx ? assets : null);
  }

  // Real Finish Gate
  if (Number.isFinite(level.finishX) && visible(level.finishX, 140)) {
    drawFinishGate(ctx, level.finishX, level.finishY, time, highFx ? assets : null);
  }

  // Platforms (photoscanned-style cached textures on MEDIUM & HIGH + Cascade 1 underside shadow!)
  for (const p of level.platforms) {
    if (p.crumbled || !visible(p.x, p.w)) continue;
    drawPlatform(ctx, p, theme, time, allSoapActive, medFx ? assets : null);
    // Dynamic real-time planar reflection inside glossy soap/ice decks!
    if (highFx && (p.type === 'ice' || (allSoapActive && p.type === 'solid'))) {
      drawDynamicSurfaceReflection(ctx, p, player, outfit, level, time, assets);
    }
  }

  // Tilting Physics Seesaw Planks!
  if (level.seesaws) {
    for (const sw of level.seesaws) {
      if (visible(sw.x, sw.w)) drawSeesaw(ctx, sw, highFx, medFx ? assets : null);
    }
  }

  // Slippery pigeon splat puddles (with tiny dynamic sheen/reflection!)
  for (const pd of level.puddles) {
    if (visible(pd.x, pd.r + 20)) drawPuddle(ctx, pd, player, highFx);
  }

  // Trampolines
  for (const t of level.trampolines) {
    if (visible(t.x, t.w)) drawTrampoline(ctx, t, highFx ? assets : null, time);
  }

  // Bumpers (with Clearcoat Flake shimmer!)
  for (const bm of level.bumpers) {
    if (visible(bm.x, bm.r + 16)) drawBumper(ctx, bm, highFx ? assets : null, time);
  }

  // Power-ups
  for (const pw of level.powerups) {
    if (!pw.collected && visible(pw.x, 40)) drawPowerup(ctx, pw, time);
  }

  // Coins (or disguised banana peels during Cursed City day!)
  for (const c of level.coins) {
    if (!c.collected && visible(c.x, 30)) {
      if (bananaCoinsActive) drawBananaCoinDisguise(ctx, c, time);
      else drawCoin(ctx, c, time, highFx ? assets : null);
    }
  }

  // Banana peels
  for (const b of level.bananas) {
    const bx = b.flying ? b.fx : b.x;
    if (visible(bx, 40)) drawBanana(ctx, b, time);
  }

  // Aggressive Traffic Cones (with Cascade 1 angled shadow!)
  for (const cn of level.cones) {
    if (visible(cn.x, 45)) drawAngryCone(ctx, cn, time, highFx);
  }

  // Dynamic Physics Props (crates, barrels, bouncy tires!)
  if (level.props) {
    for (const pr of level.props) {
      if (visible(pr.x, pr.w + 20)) drawPhysicsProp(ctx, pr, highFx, medFx ? assets : null);
    }
  }

  // Ball/Cart spawner pipes
  for (const sp of level.ballSpawners) {
    if (visible(sp.x, 70)) drawSpawnerPipe(ctx, sp, highFx ? assets : null);
  }

  // Rolling balls & rogue shopping carts
  for (const ball of level.balls) {
    if (!visible(ball.x, ball.r + 30)) continue;
    if (ball.kind === 'cart') drawShoppingCart(ctx, ball, time, highFx);
    else drawBall(ctx, ball, highFx ? assets : null, time);
  }

  // Ghost runner (Time Trial best run)
  if (ghostFrame && visible(ghostFrame.x, 50)) {
    drawCharacter(ctx, {
      ...player,
      x: ghostFrame.x,
      y: ghostFrame.y,
      vx: 140,
      vy: 0,
      facing: ghostFrame.f || 1,
      grounded: true,
      ragdollTimer: 0,
      ragdollAngle: 0,
      slipTimer: 0,
      invulnTimer: 0,
      tilt: 0,
      headAngle: 0,
      headOffX: 0,
      headOffY: 0,
      squashX: 1,
      squashY: 1,
      armWaveL: -0.4,
      armWaveR: 0.4,
      walkPhase: time * 10,
      expression: 'happy',
      isBlinking: false,
      squeakyTimer: 0,
      plotArmor: false,
    }, outfit, time, { ghost: true, alpha: 0.45 });
  }

  // Giant Swinging Hammers (Cascade 1 shadow + Clearcoat metallic flake head!)
  for (const hm of level.hammers) {
    if (visible(hm.x, hm.length + 60)) drawHammer(ctx, hm, highFx ? assets : null, time);
  }

  // Giant Pigeons
  for (const pg of level.pigeons) {
    if (visible(pg.x, 55)) drawPigeon(ctx, pg, time);
  }

  // Cascaded Player Shadow (Cascade 0 sharp contact AO + Cascade 1 angled directional drop!)
  drawCascadedPlayerShadow(ctx, player, level, highFx);

  // The Star: Mr./Ms. Wobble with Clearcoat Flake Shader!
  drawCharacter(ctx, player, outfit, time, { assets: highFx ? assets : null });

  // Particles
  drawParticles(ctx, particles);

  // Comic impact callouts
  drawCallouts(ctx, callouts);

  ctx.restore();

  // Fast zero-stall desaturation overlay for Dramatic Death Card
  if (deathFreeze && deathFreeze.timer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    drawDramaticDeathCard(ctx, w, h, deathFreeze);
  } else if (state.damageFlash > 0.01) {
    // Crisp red edge flash when taking HP damage so hits are unmistakable!
    ctx.save();
    ctx.strokeStyle = `rgba(239, 68, 68, ${(state.damageFlash * 0.72).toFixed(3)})`;
    ctx.lineWidth = 22;
    ctx.strokeRect(0, 0, w, h);
    ctx.fillStyle = `rgba(239, 68, 68, ${(state.damageFlash * 0.14).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

// Dynamic Planar Mirror Reflection inside glossy soap/ice surfaces!
function drawDynamicSurfaceReflection(ctx, p, player, outfit, level, time, assets) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(p.x + 2, p.y + 2, p.w - 4, Math.min(92, p.h - 4), [12, 12, 4, 4]);
  ctx.clip();

  // Subtle wavy water/ice mirror tint
  ctx.globalAlpha = 0.24;
  ctx.translate(0, p.y * 2 + 12);
  ctx.scale(1, -0.82);

  // Reflect the player if near this surface
  const pcx = player.x + player.w * 0.5;
  if (pcx > p.x - 60 && pcx < p.x + p.w + 60 && player.y + player.h <= p.y + 18 && player.y + player.h > p.y - 240) {
    const ripple = Math.sin(time * 9 + player.x * 0.08) * 3;
    ctx.save();
    ctx.translate(ripple, 0);
    drawCharacter(ctx, player, outfit, time, { preview: true });
    ctx.restore();
  }

  // Reflect nearby coins above this glossy deck
  for (const c of level.coins) {
    if (c.collected || c.x < p.x || c.x > p.x + p.w || c.y < p.y - 170) continue;
    drawCoin(ctx, c, time, null);
  }
  ctx.restore();
}

// 3-Tier Cascaded Player Shadows: Contact AO (Cascade 0) + Angled Sun Cast (Cascade 1)
function drawCascadedPlayerShadow(ctx, player, level, highFx) {
  const pcx = player.x + player.w * 0.5;
  const footY = player.y + player.h;

  let groundY = null;
  for (const plat of level.platforms) {
    if (plat.crumbled || plat.type === 'wall') continue;
    if (pcx >= plat.x - 6 && pcx <= plat.x + plat.w + 6 && plat.y >= footY - 8 && plat.y <= footY + 260) {
      if (groundY === null || plat.y < groundY) groundY = plat.y;
    }
  }
  if (groundY === null) return;

  const height = Math.max(0, groundY - footY);
  const fade = Math.max(0.18, 1 - height / 260);

  if (highFx) {
    ctx.fillStyle = `rgba(15, 23, 42, ${0.18 * fade})`;
    ctx.beginPath();
    ctx.ellipse(pcx - 16 - height * 0.22, groundY + 4, (24 + height * 0.08) * player.squashX, 6.2, -0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = `rgba(15, 23, 42, ${0.32 * fade})`;
  ctx.beginPath();
  ctx.ellipse(pcx, groundY + 2, 16 * player.squashX * fade + 4, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Fast pre-baked feathered God Rays sprite
function drawGodRays(ctx, sunX, sunY, w, h, camX, time, godRaySprite) {
  ctx.save();
  const sway = Math.sin(time * 0.45 + camX * 0.0004) * 0.035;
  ctx.globalAlpha = 0.72 + Math.sin(time * 0.85) * 0.14;
  ctx.translate(sunX, sunY);
  ctx.rotate(sway);
  const scaleW = Math.max(w * 1.15, 980);
  const scaleH = Math.max(h * 1.18, 760);
  ctx.drawImage(godRaySprite, -scaleW * 0.88, -scaleH * 0.1, scaleW, scaleH);
  ctx.restore();
}

function drawDramaticDeathCard(ctx, w, h, df) {
  const vigKey = `${w}|${h}`;
  if (vigKey !== cachedVigKey || !cachedVigGrad) {
    cachedVigKey = vigKey;
    cachedVigGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.14, w * 0.5, h * 0.5, w * 0.65);
    cachedVigGrad.addColorStop(0, 'rgba(0,0,0,0)');
    cachedVigGrad.addColorStop(1, 'rgba(0,0,0,0.72)');
  }
  ctx.fillStyle = cachedVigGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.72);
  ctx.rotate(-0.045);
  const scale = Math.min(1.12, 0.85 + (0.6 - df.timer) * 0.85);
  ctx.scale(scale, scale);

  const fontSize = Math.max(26, Math.min(50, w * 0.062));
  const font = `700 ${fontSize}px Fredoka, system-ui, sans-serif`;
  const textW = getTextWidth(ctx, font, df.caption);
  const padX = 32;

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#ff2a5f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-(textW * 0.5 + padX), -fontSize * 0.72, textW + padX * 2, fontSize * 1.44, 16);
  ctx.fill();
  ctx.stroke();

  ctx.font = font;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(df.caption, 0, 2);

  // Clear cause-of-death reason + non-blocking skip hint
  ctx.rotate(0.045);
  if (df.reason) {
    ctx.font = '700 15px Fredoka, system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(df.reason, 0, fontSize * 0.94);
  }
  ctx.font = '700 12px Nunito, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Tap or press any key to skip', 0, fontSize * (df.reason ? 1.28 : 0.98));
  ctx.restore();
}

function drawSun(ctx, x, y, color, time, assets) {
  ctx.save();
  ctx.translate(x, y);
  if (assets && assets.sunGlow) {
    ctx.drawImage(assets.sunGlow, -135, -135, 270, 270);
  }
  ctx.rotate(time * 0.09);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI * 0.25);
    ctx.beginPath();
    ctx.moveTo(-9, -48);
    ctx.lineTo(9, -48);
    ctx.lineTo(0, -90);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 41, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawClouds(ctx, w, h, camX, time, count = 5) {
  const span = w + 380;
  for (let i = 0; i < count; i++) {
    const speed = 10 + (i % 3) * 6;
    const rawX = i * 310 - camX * (0.05 + (i % 2) * 0.03) + time * speed;
    const x = ((rawX % span) + span) % span - 190;
    const y = 62 + (i % 3) * 58;
    const sc = 0.78 + (i % 3) * 0.22;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-40, 7, 80, 21, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.arc(-28, 6, 22, 0, Math.PI * 2);
    ctx.arc(0, -8, 29, 0, Math.PI * 2);
    ctx.arc(28, 6, 21, 0, Math.PI * 2);
    ctx.roundRect(-40, 2, 80, 20, 10);
    ctx.fill();
    ctx.restore();
  }
}

// Harmless distant ambient bird flock (HIGH quality only)
function drawAmbientBirds(ctx, w, h, camX, time) {
  const span = w + 260;
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const bx = (((i * 220 + time * 32 - camX * 0.08) % span) + span) % span - 130;
    const by = 88 + (i % 2) * 34 + Math.sin(time * 2.2 + i) * 10;
    const flap = Math.sin(time * 9 + i * 1.4) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + flap);
    ctx.stroke();
  }
}

function drawButterfly(ctx, x, y, phase) {
  const flap = Math.abs(Math.sin(phase * 14));
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(-3.5 * flap, 0, 4 * flap + 1, 3.5, -0.35, 0, Math.PI * 2);
  ctx.ellipse(3.5 * flap, 0, 4 * flap + 1, 3.5, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBalloons(ctx, w, h, camX, time) {
  const colors = ['#ff5d6c', '#ffd43b', '#4ade80', '#a78bfa'];
  const span = w + 300;
  for (let i = 0; i < 3; i++) {
    const x = (((i * 420 - camX * 0.07) % span) + span) % span - 120;
    const y = 135 + i * 36 + Math.sin(time * 0.9 + i * 2) * 14;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, 18);
    ctx.lineTo(-5, 29);
    ctx.moveTo(4, 18);
    ctx.lineTo(5, 29);
    ctx.stroke();
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-6, 28, 12, 9);
    ctx.strokeRect(-6, 28, 12, 9);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-6, -6, 5, 9, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSkyline(ctx, w, h, scrollX, farColor, bldColors, baseRatio, assets) {
  const tileW = 148;
  const startIdx = Math.floor(scrollX / tileW) - 1;
  const count = Math.ceil(w / tileW) + 3;
  const baseY = h * baseRatio + 65;

  ctx.fillStyle = farColor;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 48; x += 48) {
    const yy = baseY - 26 + Math.sin((x + scrollX * 0.4) * 0.008) * 28;
    ctx.lineTo(x, yy);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  for (let i = startIdx; i < startIdx + count; i++) {
    const seed = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const seed2 = Math.abs(Math.sin(i * 78.233) * 19283.23) % 1;
    const bw = 68 + seed * 56;
    const bh = 95 + seed2 * 155;
    const bx = i * tileW - scrollX + 12;
    const lean = (seed - 0.5) * 0.16;
    const color = bldColors[Math.abs(i) % bldColors.length];

    ctx.save();
    ctx.translate(bx + bw * 0.5, baseY + 60);
    ctx.rotate(lean);
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bh, bw, bh + 120, [10, 10, 0, 0]);
    ctx.fill();
    // Photoscanned-style concrete facade grain overlay
    if (assets && assets.patterns.concrete) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = assets.patterns.concrete;
      ctx.fillRect(-bw * 0.5, -bh, bw, bh + 120);
      // Cascade 2 side AO shadow (left side away from upper-right sun)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.09)';
      ctx.fillRect(-bw * 0.5, -bh, bw * 0.28, bh + 120);
      ctx.restore();
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    const cols = bw > 95 ? 3 : 2;
    const rows = Math.min(5, Math.floor((bh - 30) / 28));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = -bw * 0.5 + 14 + c * ((bw - 28) / cols);
        const wy = -bh + 18 + r * 26;
        ctx.fillRect(wx, wy, 12, 14);
      }
    }
    ctx.restore();
  }
}

function drawHills(ctx, w, h, scrollX, color, ratio, highFx) {
  const baseY = h * ratio;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 48; x += 48) {
    const yy = baseY + Math.sin((x + scrollX) * 0.011) * 24 + Math.cos((x + scrollX) * 0.023) * 10;
    ctx.lineTo(x, yy);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Cascade 2: Soft atmospheric hill shade band
  if (highFx) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 78, 59, 0.1)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 48; x += 48) {
      const yy = baseY + 18 + Math.sin((x + scrollX) * 0.011) * 24;
      ctx.lineTo(x, yy);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawParallaxTrees(ctx, w, h, scrollX, ratio, time, assets) {
  const spacing = 290;
  const startIdx = Math.floor(scrollX / spacing) - 1;
  const count = Math.ceil(w / spacing) + 3;
  const baseY = h * ratio;
  for (let i = startIdx; i < startIdx + count; i++) {
    const tx = i * spacing - scrollX + 40;
    const ty = baseY + Math.sin((tx + scrollX) * 0.011) * 24 + 8;
    const sprite = assets.treeSprites[Math.abs(i) % assets.treeSprites.length];
    const sc = 0.56 + (Math.abs(i) % 2) * 0.1;
    const sway = Math.sin(time * 1.4 + i) * 0.025;
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.translate(tx, ty);
    ctx.rotate(sway);
    ctx.drawImage(sprite, -sprite.width * 0.5 * sc, -sprite.height * 0.85 * sc, sprite.width * sc, sprite.height * sc);
    ctx.restore();
  }
}

function drawMovingTrack(ctx, p) {
  ctx.save();
  ctx.strokeStyle = p.type === 'lag' ? 'rgba(236, 72, 153, 0.48)' : 'rgba(30, 41, 59, 0.35)';
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  const cx = p.baseX + p.w * 0.5;
  const cy = p.baseY + p.h * 0.5;
  ctx.moveTo(cx - (p.moveX || 0), cy - (p.moveY || 0));
  ctx.lineTo(cx + (p.moveX || 0), cy + (p.moveY || 0));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = p.type === 'lag' ? '#22d3ee' : '#fef08a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  [[cx - (p.moveX || 0), cy - (p.moveY || 0)], [cx + (p.moveX || 0), cy + (p.moveY || 0)]].forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.arc(dx, dy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function drawPlatform(ctx, p, theme, time, allSoapActive = false, assets = null) {
  ctx.save();
  let ox = 0;
  let oy = 0;
  if (p.type === 'crumble' && p.crumbleTimer > 0) {
    ox = (Math.random() - 0.5) * 8;
    oy = (Math.random() - 0.5) * 5;
  }
  const x = p.x + ox;
  const y = p.y + oy;

  ctx.lineWidth = 3.2;
  ctx.strokeStyle = INK;

  if (p.type === 'lag') {
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.roundRect(p.lagGhostX, y, p.w, p.h, 10);
    ctx.fill();
    ctx.restore();

    const flicker = Math.sin(time * 28) > 0.65 ? 0.72 : 1;
    ctx.globalAlpha = flicker;
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 10);
    ctx.fill();
    if (assets && assets.patterns.metal) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = assets.patterns.metal;
      ctx.fillRect(x, y, p.w, p.h);
      ctx.restore();
    }
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(x + 8, y + 5, p.w - 16, 7);
    ctx.fillStyle = '#fff';
    ctx.font = '700 12px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('999ms LAG', x + p.w * 0.5, y + p.h * 0.62);
    ctx.restore();
    return;
  }

  const isSoapSurface = p.surface === 'soap' || (allSoapActive && (p.type === 'solid' || p.type === 'ice'));
  const isIceSurface = p.type === 'ice' && !isSoapSurface;

  if (p.type === 'wall') {
    // Angled shadow cast by comedy wall
    if (assets) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.roundRect(x - 10, y + 8, p.w, p.h, 12);
      ctx.fill();
    }
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 12);
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#fde047';
    for (let sx = -p.h; sx < p.w + p.h; sx += 26) {
      ctx.beginPath();
      ctx.moveTo(x + sx, y);
      ctx.lineTo(x + sx + 12, y);
      ctx.lineTo(x + sx + 12 - p.h * 0.5, y + p.h);
      ctx.lineTo(x + sx - p.h * 0.5, y + p.h);
      ctx.closePath();
      ctx.fill();
    }
    if (assets && assets.patterns.concrete) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = assets.patterns.concrete;
      ctx.fillRect(x, y, p.w, p.h);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 12);
    ctx.stroke();

    if (p.label) {
      ctx.save();
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.font = '700 15px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(p.label, x + p.w * 0.5, y + p.h * 0.5);
      ctx.fillText(p.label, x + p.w * 0.5, y + p.h * 0.5);
      ctx.restore();
    }
  } else if (isSoapSurface) {
    // Lush Iridescent SOAP Bar Platform: pearly pink-mint-sky body, foam suds cap & floating glossy bubbles!
    ctx.fillStyle = '#2dd4bf';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, [14, 14, 6, 6]);
    ctx.fill();

    ctx.save();
    ctx.clip();
    // Subtle iridescent horizontal soap band
    ctx.fillStyle = 'rgba(244, 114, 182, 0.28)';
    ctx.fillRect(x, y + 26, p.w, 64);
    ctx.fillStyle = 'rgba(196, 181, 253, 0.24)';
    ctx.fillRect(x, y + 90, p.w, 72);
    ctx.fillStyle = 'rgba(15, 118, 110, 0.22)';
    ctx.fillRect(x, y + 162, p.w, p.h);

    if (assets && assets.patterns.soap) {
      ctx.fillStyle = assets.patterns.soap;
      ctx.fillRect(x, y, p.w, Math.min(p.h, 280));
    }
    // Glossy pearly diagonal sheen bands
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    for (let sx = x + 16; sx < x + p.w + 40; sx += 96) {
      ctx.beginPath();
      ctx.moveTo(sx, y + 2);
      ctx.lineTo(sx + 28, y + 2);
      ctx.lineTo(sx - 24, y + Math.min(p.h, 190));
      ctx.lineTo(sx - 52, y + Math.min(p.h, 190));
      ctx.closePath();
      ctx.fill();
    }
    // Soft shadow right under foam lip
    ctx.fillStyle = 'rgba(15, 118, 110, 0.22)';
    ctx.fillRect(x, y + 24, p.w, 9);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, [14, 14, 6, 6]);
    ctx.stroke();

    // Fluffy scalloped white SOAP SUDS cap!
    ctx.fillStyle = '#f0fdfa';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 1, p.w - 4, 24, [13, 13, 8, 8]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (let fx = x + 14; fx < x + p.w - 10; fx += 24) {
      const fr = 6 + ((fx * 7) % 5);
      ctx.beginPath();
      ctx.arc(fx, y + 22, fr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(251, 207, 232, 0.32)';
      ctx.beginPath();
      ctx.arc(fx + 2, y + 23, fr * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
    }
    // Rising iridescent floating soap bubbles above the bar!
    for (let bx = x + 28; bx < x + p.w - 22; bx += 68) {
      const by = y - 6 - ((time * 24 + bx * 0.7) % 28);
      const br = 4.5 + (bx % 4);
      const oxb = Math.sin(time * 2.8 + bx) * 5;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.strokeStyle = (Math.floor(bx / 68) % 2 === 0) ? 'rgba(244, 114, 182, 0.72)' : 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx + oxb, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(bx + oxb - br * 0.32, by - br * 0.32, br * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = INK;
  } else if (isIceSurface) {
    // Crisp Glacial Crystal ICE Platform: arctic facets, fractured veins, snow crust & hanging icicles!
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, [14, 14, 6, 6]);
    ctx.fill();

    ctx.save();
    ctx.clip();
    // Layered arctic depth tint
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(x, y, p.w, 86);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.fillRect(x, y + 20, p.w, 34);
    ctx.fillStyle = 'rgba(8, 47, 73, 0.26)';
    ctx.fillRect(x, y + 140, p.w, p.h);

    if (assets && assets.patterns.ice) {
      ctx.fillStyle = assets.patterns.ice;
      ctx.fillRect(x, y, p.w, Math.min(p.h, 280));
    }
    // Crisp angular refraction sheen bands
    ctx.fillStyle = 'rgba(240, 249, 255, 0.3)';
    for (let sx = x + 12; sx < x + p.w + 30; sx += 76) {
      ctx.beginPath();
      ctx.moveTo(sx, y + 2);
      ctx.lineTo(sx + 18, y + 2);
      ctx.lineTo(sx - 6, y + 58);
      ctx.lineTo(sx - 24, y + 58);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, [14, 14, 6, 6]);
    ctx.stroke();

    // Hanging sharp glacial icicles underneath the frozen top lip!
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1.8;
    for (let ix = x + 18; ix < x + p.w - 16; ix += 34) {
      const ilen = 9 + ((ix * 13) % 13);
      ctx.beginPath();
      ctx.moveTo(ix - 5, y + 22);
      ctx.lineTo(ix + 5, y + 22);
      ctx.lineTo(ix, y + 22 + ilen);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Thick sunlit frost/ice top crust
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.0;
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, p.w - 2, 23, [13, 13, 5, 5]);
    ctx.fill();
    ctx.stroke();

    // Glossy cyan-white inner highlight strip + twinkling diamond frost glints
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 10, y + 4, Math.max(8, p.w - 20), 5);
    for (let gx = x + 26; gx < x + p.w - 20; gx += 62) {
      const tw = 0.45 + 0.55 * Math.sin(time * 4.5 + gx * 0.08);
      if (tw > 0.65) {
        const sr = 4.5 * tw;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx - sr, y + 11); ctx.lineTo(gx + sr, y + 11);
        ctx.moveTo(gx, y + 11 - sr); ctx.lineTo(gx, y + 11 + sr);
        ctx.stroke();
      }
    }
  } else if (p.type === 'crumble') {
    ctx.fillStyle = p.crumbleTimer > 0 ? '#fca5a5' : '#d97706';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 8);
    ctx.fill();
    if (assets && assets.patterns.wood) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = assets.patterns.wood;
      ctx.fillRect(x, y, p.w, p.h);
      ctx.restore();
    }
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + p.w * 0.42, y + 2);
    ctx.lineTo(x + p.w * 0.5, y + 12);
    ctx.lineTo(x + p.w * 0.46, y + 19);
    ctx.lineTo(x + p.w * 0.54, y + p.h - 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    [x + 12, x + p.w - 12].forEach((bx) => {
      ctx.beginPath();
      ctx.arc(bx, y + p.h * 0.5, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (p.type === 'moving') {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 10);
    ctx.fill();
    if (assets && assets.patterns.metal) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = assets.patterns.metal;
      ctx.fillRect(x, y, p.w, p.h);
      ctx.restore();
    }
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x + 6, y + 4, p.w - 12, 8);
    ctx.fillStyle = INK;
    for (let tx = x + 16; tx < x + p.w - 16; tx += 22) {
      ctx.beginPath();
      ctx.moveTo(tx, y + p.h - 14);
      ctx.lineTo(tx + 8, y + p.h - 14);
      ctx.lineTo(tx + 4, y + p.h - 6);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Ground block with photoscanned-style layered earth/pebble/strata texture cleanly clipped inside!
    ctx.fillStyle = theme.deckSide;
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, [14, 14, 6, 6]);
    ctx.fill();

    if (assets && assets.patterns.earth) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = assets.patterns.earth;
      ctx.fillRect(x, y + 24, p.w, Math.min(p.h - 24, 280));
      // Cascade 0 AO lip shadow right underneath overhanging turf cap!
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(x, y + 26, p.w, 12);
      ctx.restore();
    }
    ctx.stroke();

    // Grass / deck cap with dense stylized turf texture & sunlit lip
    ctx.fillStyle = theme.deckTop;
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, 26, [14, 14, 8, 8]);
    ctx.fill();
    if (assets && assets.patterns.grassCap) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = assets.patterns.grassCap;
      ctx.fillRect(x, y, p.w, 26);
      ctx.restore();
    }
    ctx.stroke();

    // Sunlit specular lip
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 4, Math.max(10, p.w - 20), 6, 3);
    ctx.fill();
  }

  ctx.restore();
}

function drawSign(ctx, s, time, assets) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.sin(time * 2.1 + s.x * 0.01) * 0.045);
  ctx.fillStyle = '#92400e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillRect(-5, -72, 10, 74);
  if (assets && assets.patterns.wood) {
    ctx.fillStyle = assets.patterns.wood;
    ctx.fillRect(-5, -72, 10, 74);
  }
  ctx.strokeRect(-5, -72, 10, 74);
  const font = '700 13px Fredoka, system-ui, sans-serif';
  const tw = Math.max(66, getTextWidth(ctx, font, s.text) + 20);
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.roundRect(-tw * 0.5, -96, tw, 30, 8);
  ctx.fill();
  ctx.stroke();
  ctx.font = font;
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s.text, 0, -81);
  ctx.restore();
}

function drawTombstone(ctx, ts, player, highFx) {
  ctx.save();
  ctx.translate(ts.x, ts.y);
  if (highFx) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.beginPath();
    ctx.ellipse(-6, 1, 16, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(-0.06);
  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-14, -22);
  ctx.arc(0, -22, 14, Math.PI, 0);
  ctx.lineTo(14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 9px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RIP', 0, -14);

  if (Math.abs(player.x - ts.x) < 170) {
    ctx.rotate(0.06);
    const font = '700 11px Fredoka, system-ui, sans-serif';
    const tw = getTextWidth(ctx, font, ts.text) + 16;
    ctx.fillStyle = 'rgba(255, 253, 247, 0.96)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-tw * 0.5, -62, tw, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.font = font;
    ctx.fillStyle = INK;
    ctx.textBaseline = 'middle';
    ctx.fillText(ts.text, 0, -51);
  }
  ctx.restore();
}

function drawFakeFinish(ctx, ff, assets) {
  ctx.save();
  ctx.translate(ff.x, ff.y);

  if (ff.triggered) {
    ctx.save();
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillRect(-4, -92, 8, 92);
    ctx.strokeRect(-4, -92, 8, 92);
    ctx.beginPath();
    ctx.roundRect(-96, -128, 192, 42, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = '700 14px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ARRE RUK! 10m AUR HAI', 0, -107);
    ctx.restore();
  }

  ctx.rotate(ff.tipAngle || 0);
  ctx.fillStyle = '#d4a373';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.fillRect(-38, -110, 12, 112);
  ctx.fillRect(26, -110, 12, 112);
  if (assets && assets.patterns.wood) {
    ctx.fillStyle = assets.patterns.wood;
    ctx.fillRect(-38, -110, 12, 112);
    ctx.fillRect(26, -110, 12, 112);
  }
  ctx.strokeRect(-38, -110, 12, 112);
  ctx.strokeRect(26, -110, 12, 112);

  ctx.fillStyle = '#e9c499';
  ctx.beginPath();
  ctx.roundRect(-52, -138, 104, 34, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-44, -142, 16, 10);
  ctx.fillRect(28, -142, 16, 10);
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 13px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH??', 0, -121);
  if (!ff.triggered) {
    ctx.fillStyle = '#ff2a5f';
    ctx.fillRect(-30, -48, 60, 8);
  }
  ctx.restore();
}

function drawAngryCone(ctx, cn, time, highFx) {
  ctx.save();
  ctx.translate(cn.x, cn.y);
  if (highFx) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(-8, 2, 22, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tilt = cn.state === 'windup'
    ? Math.sin(time * 42) * 0.22
    : cn.state === 'charge'
      ? cn.dir * 0.22
      : Math.sin(time * 4 + cn.baseX) * 0.05;
  ctx.rotate(tilt);

  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-20, -8, 40, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(-16, -8);
  ctx.lineTo(-5, -44);
  ctx.lineTo(5, -44);
  ctx.lineTo(16, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(-11.5, -21);
  ctx.lineTo(11.5, -21);
  ctx.lineTo(8.5, -30);
  ctx.lineTo(-8.5, -30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-4.5, -16, 2.3, 0, Math.PI * 2);
  ctx.arc(4.5, -16, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-8.5, -20);
  ctx.lineTo(-2, -18);
  ctx.moveTo(8.5, -20);
  ctx.lineTo(2, -18);
  ctx.stroke();
  ctx.restore();
}

function drawShoppingCart(ctx, b, time, highFx) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (highFx) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-6, 24, 24, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(Math.sin(time * 22) * 0.04);
  if (b.vx > 0) ctx.scale(-1, 1);

  [-16, 14].forEach((wx) => {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(wx, 18, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(18, -14);
  ctx.lineTo(28, -22);
  ctx.stroke();
  ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-24, -14);
  ctx.lineTo(20, -14);
  ctx.lineTo(16, 10);
  ctx.lineTo(-18, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.6;
  [-10, 0, 10].forEach((gx) => {
    ctx.beginPath();
    ctx.moveTo(gx, -14);
    ctx.lineTo(gx - 2, 10);
    ctx.stroke();
  });
  ctx.restore();
}

function drawPigeon(ctx, pg, time) {
  ctx.save();
  ctx.translate(pg.x, pg.y);
  ctx.scale(pg.vx >= 0 ? 1 : -1, 1);
  const flap = Math.sin(time * 16 + pg.phase) * 14;

  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(-6, -2);
  ctx.quadraticCurveTo(-14, -22 + flap, 10, -10 + flap * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(16, -8, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(24, -10);
  ctx.lineTo(32, -7);
  ctx.lineTo(24, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(19, -10, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(20, -10, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPuddle(ctx, pd, player, highFx) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, pd.life / 1.5);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pd.x, pd.y, pd.r, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Dynamic sky/player glint reflection inside pigeon puddle
  if (highFx && Math.abs(player.x - pd.x) < 120) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.ellipse(pd.x + (player.x - pd.x) * 0.1, pd.y - 0.5, pd.r * 0.55, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPowerup(ctx, pw, time) {
  const bob = Math.sin(time * 4.5 + pw.bobPhase) * 6;
  ctx.save();
  ctx.translate(pw.x, pw.y + bob);

  ctx.fillStyle = pw.kind === 'armor' ? 'rgba(253, 224, 71, 0.36)' : 'rgba(255, 42, 95, 0.3)';
  ctx.beginPath();
  ctx.arc(0, 0, 26 + Math.sin(time * 6) * 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fffdf7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = '18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pw.kind === 'armor' ? '🫧' : '🥾', 0, 1);
  ctx.restore();
}

function drawBananaCoinDisguise(ctx, c, time) {
  const bob = Math.sin(time * 4.2 + c.bobPhase) * 5;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  ctx.scale(c.big ? 1.2 : 0.85, c.big ? 1.2 : 0.85);
  ctx.rotate(Math.sin(time * 3 + c.bobPhase) * 0.18);
  drawBanana(ctx, { x: 0, y: 8, flying: false, noShadow: true }, time);
  ctx.restore();
}

function drawTrampoline(ctx, t, assets, time) {
  ctx.save();
  const cx = t.x + t.w * 0.5;
  const bottomY = t.y + t.h;
  const squash = t.squash * 10;
  ctx.translate(cx, bottomY);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(16, -5 + squash * 0.2);
  ctx.lineTo(-16, -10 + squash * 0.5);
  ctx.lineTo(16, -14 + squash * 0.7);
  ctx.stroke();

  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-t.w * 0.5 - squash * 0.4, -t.h + squash, t.w + squash * 0.8, 13, 7);
  ctx.fill();
  if (assets) {
    ctx.save();
    ctx.clip();
    applyClearcoatFlake(ctx, assets, -t.w * 0.5, -t.h + squash, t.w, 13, time, 0.35);
    ctx.restore();
  }
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.fillRect(-t.w * 0.26, -t.h + squash + 2, t.w * 0.52, 8);
  ctx.restore();
}

function drawBumper(ctx, bm, assets, time) {
  ctx.save();
  ctx.translate(bm.x, bm.y);
  const scale = 1 + bm.pulse * 0.3;
  ctx.scale(scale, scale);

  ctx.fillStyle = '#ff5d6c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, bm.r, 0, Math.PI * 2);
  ctx.fill();
  if (assets) {
    ctx.save();
    ctx.clip();
    applyClearcoatFlake(ctx, assets, -bm.r, -bm.r, bm.r * 2, bm.r * 2, time, 0.42);
    ctx.restore();
  }
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, 0, bm.r * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawMiniStar(ctx, 0, 0, bm.r * 0.44, '#fff', INK);
  ctx.restore();
}

function drawBanana(ctx, b, time) {
  ctx.save();
  if (b.flying) {
    ctx.translate(b.fx, b.fy);
    ctx.rotate(b.frot);
  } else {
    // Contact shadow on deck surface so peel reads cleanly above grass/soap lip
    if (!b.noShadow) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 1, 18, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(b.x, b.y - 5);
    ctx.rotate(Math.sin(time * 4 + b.x) * 0.045);
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(-19, -13, -21, 1);
  ctx.quadraticCurveTo(-10, -2, 0, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(19, -13, 21, 1);
  ctx.quadraticCurveTo(10, -2, 0, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(-7, -2, -3, 3);
  ctx.lineTo(5, 3);
  ctx.quadraticCurveTo(7, -4, 0, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#713f12';
  ctx.fillRect(-2.5, -23, 5, 6);
  ctx.strokeRect(-2.5, -23, 5, 6);
  ctx.restore();
}

function drawHammer(ctx, hm, assets, time) {
  ctx.save();
  ctx.translate(hm.x, hm.y);

  // Dashed swing warning arc
  ctx.save();
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, hm.length, Math.PI * 0.5 - hm.maxAngle, Math.PI * 0.5 + hm.maxAngle);
  ctx.stroke();
  ctx.restore();

  // Cascade 1: Soft projected hammer head shadow on the floor below!
  if (assets) {
    const hx = -Math.sin(hm.angle) * hm.length;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath();
    ctx.ellipse(hx - 14, hm.length + 52, 34, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.rotate(hm.angle);
  ctx.fillStyle = '#fde68a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-8, 0, 16, hm.length, 6);
  ctx.fill();
  if (assets && assets.patterns.wood) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = assets.patterns.wood;
    ctx.fillRect(-8, 0, 16, hm.length);
    ctx.restore();
  }
  ctx.stroke();

  const hw = hm.headW;
  const hh = hm.headH;
  ctx.fillStyle = hm.color || '#ef4444';
  ctx.beginPath();
  ctx.roundRect(-hw * 0.5, hm.length - hh * 0.5, hw, hh, 12);
  ctx.fill();
  // Clearcoat Metallic Flake Shader on giant hammer head!
  if (assets) {
    ctx.save();
    ctx.clip();
    applyClearcoatFlake(ctx, assets, -hw * 0.5, hm.length - hh * 0.5, hw, hh, time, 0.36);
    ctx.restore();
  }
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.roundRect(-hw * 0.5, hm.length - hh * 0.5 + 3, 14, hh - 6, [10, 2, 2, 10]);
  ctx.roundRect(hw * 0.5 - 14, hm.length - hh * 0.5 + 3, 14, hh - 6, [2, 10, 10, 2]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillRect(-hw * 0.28, hm.length - hh * 0.5 + 7, hw * 0.56, 7);
  ctx.restore();

  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  if (assets && assets.patterns.metal) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = assets.patterns.metal;
    ctx.fillRect(-16, -16, 32, 32);
    ctx.restore();
  }
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSpawnerPipe(ctx, sp, assets) {
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.fillStyle = '#64748b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-18, -32, 54, 64, 10);
  ctx.fill();
  if (assets && assets.patterns.metal) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = assets.patterns.metal;
    ctx.fillRect(-18, -32, 54, 64);
    ctx.restore();
  }
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.ellipse(-18, 0, 10, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBall(ctx, b, assets, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rot);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;

  if (b.kind === 'beach') {
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.stroke();
    const colors = ['#ef4444', '#fde047', '#38bdf8'];
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, b.r - 1.5, i * (Math.PI * 2 / 3), i * (Math.PI * 2 / 3) + Math.PI / 3);
      ctx.closePath();
      ctx.fillStyle = colors[i];
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (b.kind === 'wrecking') {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    if (assets) {
      ctx.save();
      ctx.clip();
      applyClearcoatFlake(ctx, assets, -b.r, -b.r, b.r * 2, b.r * 2, time, 0.35);
      ctx.restore();
    }
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-b.r + 3, -6, (b.r - 3) * 2, 12);
    ctx.strokeRect(-b.r + 3, -6, (b.r - 3) * 2, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath();
    ctx.arc(-b.r * 0.3, -b.r * 0.35, b.r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    if (assets && assets.patterns.earth) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = assets.patterns.earth;
      ctx.fillRect(-b.r, -b.r, b.r * 2, b.r * 2);
      ctx.restore();
    }
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(-b.r * 0.32, b.r * 0.2, b.r * 0.28, 0, Math.PI * 2);
    ctx.arc(b.r * 0.3, -b.r * 0.25, b.r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCoin(ctx, c, time, assets) {
  const bob = Math.sin(time * 4.2 + c.bobPhase) * 5;
  const spin = Math.abs(Math.cos(time * 3.4 + c.bobPhase));
  const r = c.big ? 19 : 13;

  ctx.save();
  ctx.translate(c.x, c.y + bob);
  if (c.big) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.36)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 7 + Math.sin(time * 7) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.scale(Math.max(0.28, spin), 1);
  ctx.fillStyle = c.big ? '#facc15' : '#ffd43b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  if (assets) {
    ctx.save();
    ctx.clip();
    applyClearcoatFlake(ctx, assets, -r, -r, r * 2, r * 2, time, 0.45);
    ctx.restore();
  }
  ctx.stroke();
  if (c.big) {
    drawMiniStar(ctx, 0, 0, 9.5, '#fffbeb', INK);
  } else {
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCheckpoint(ctx, cp, time) {
  ctx.save();
  ctx.translate(cp.x, cp.y);
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillRect(-4, -84, 8, 86);
  ctx.strokeRect(-4, -84, 8, 86);

  const flap = Math.sin(time * (cp.activated ? 10 : 3) + cp.x) * 4;
  ctx.fillStyle = cp.activated ? '#22c55e' : '#f97316';
  ctx.beginPath();
  ctx.moveTo(4, -80);
  ctx.quadraticCurveTo(22, -82 + flap, 42, -72 - flap * 0.5);
  ctx.lineTo(4, -52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (cp.activated) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(12, -67);
    ctx.lineTo(17, -62);
    ctx.lineTo(26, -72);
    ctx.stroke();
  }
  ctx.fillStyle = cp.activated ? '#4ade80' : '#fb923c';
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(14, 0);
  ctx.lineTo(8, -14);
  ctx.lineTo(-8, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFinishGate(ctx, x, y, time, assets) {
  ctx.save();
  ctx.translate(x, y);
  const pillar = (px) => {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.fillRect(px, -165, 22, 167);
    ctx.strokeRect(px, -165, 22, 167);
    ctx.fillStyle = '#ff5d6c';
    for (let sy = -155; sy < 0; sy += 34) {
      ctx.fillRect(px + 2, sy, 18, 16);
    }
  };
  pillar(-58);
  pillar(36);

  ctx.fillStyle = '#fff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-72, -205, 144, 48, 12);
  ctx.fill();
  if (assets) {
    ctx.save();
    ctx.clip();
    applyClearcoatFlake(ctx, assets, -72, -205, 144, 48, time, 0.2);
    ctx.restore();
  }
  ctx.stroke();

  const sq = 14;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 9; c++) {
      if ((r + c) % 2 === 0) {
        ctx.fillStyle = INK;
        ctx.fillRect(-63 + c * sq, -196 + r * sq, sq, sq);
      }
    }
  }

  ctx.save();
  ctx.translate(0, -225);
  ctx.rotate(time * 2.5);
  const pwColors = ['#ffd43b', '#ff5d6c', '#38bdf8', '#4ade80'];
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI * 0.5);
    ctx.fillStyle = pwColors[i];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(18, -6, 16, -20);
    ctx.lineTo(0, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-44, -150 + Math.sin(time * 4) * 3, 88, 26, 999);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '700 14px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH!', 0, -137 + Math.sin(time * 4) * 3);
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot || 0);
    if (pt.shape === 'star') {
      drawMiniStar(ctx, 0, 0, pt.size, pt.color, INK);
    } else if (pt.shape === 'confetti') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size, -pt.size * 0.5, pt.size * 2, pt.size);
    } else if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 4;
      const r = pt.size * (1.8 - pt.life / pt.maxLife);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCallouts(ctx, callouts) {
  for (const c of callouts) {
    const t = c.life / c.maxLife;
    const pop = t > 0.78 ? 1 + (1 - (t - 0.78) / 0.22) * 0.35 : 1;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 2.1);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle || -0.1);
    ctx.scale(pop, pop);
    ctx.font = `700 ${c.size || 24}px Fredoka, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color || '#fde047';
    ctx.fillText(c.text, 0, 0);
    ctx.restore();
  }
}

// ==================== PHYSICS PROPS & SEESAW PLANKS ====================
function drawSeesaw(ctx, sw, highFx, assets = null) {
  ctx.save();
  // Fulcrum base triangle
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sw.x, sw.y + 4);
  ctx.lineTo(sw.x - 22, sw.y + 38);
  ctx.lineTo(sw.x + 22, sw.y + 38);
  ctx.closePath();
  ctx.fill();
  if (assets && assets.patterns.metal) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = assets.patterns.metal;
    ctx.fillRect(sw.x - 24, sw.y, 48, 40);
    ctx.restore();
  }
  ctx.stroke();

  // Tilting plank
  ctx.translate(sw.x, sw.y);
  ctx.rotate(sw.angle);
  if (highFx) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.beginPath();
    ctx.roundRect(-sw.w * 0.5 - 3, -sw.h * 0.5 + 7, sw.w + 6, sw.h, 8);
    ctx.fill();
  }
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-sw.w * 0.5, -sw.h * 0.5, sw.w, sw.h, 8);
  ctx.fill();
  if (assets && assets.patterns.wood) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = assets.patterns.wood;
    ctx.fillRect(-sw.w * 0.5, -sw.h * 0.5, sw.w, sw.h);
    ctx.restore();
  }
  ctx.stroke();

  // Caution grip stripes
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-sw.w * 0.42, -sw.h * 0.5 + 3, sw.w * 0.84, 5);
  ctx.fillStyle = '#b45309';
  for (let gx = -sw.w * 0.4; gx <= sw.w * 0.4; gx += 36) {
    ctx.fillRect(gx - 5, -sw.h * 0.5 + 2, 10, sw.h - 4);
  }

  // Center pivot bolt
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPhysicsProp(ctx, pr, highFx, assets = null) {
  const cx = pr.x + pr.w * 0.5;
  const cy = pr.y + pr.h * 0.5;
  ctx.save();
  if (highFx && pr.grounded) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cx - 5, pr.y + pr.h + 2, pr.w * 0.46, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.translate(cx, cy);
  ctx.rotate(pr.ang || 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;

  if (pr.kind === 'tire') {
    const r = pr.w * 0.5;
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Subtle rubber tread notches
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
      ctx.lineTo(Math.cos(a) * (r - 1.5), Math.sin(a) * (r - 1.5));
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-3, -r * 0.85, 6, 4);
    ctx.fillRect(-3, r * 0.85 - 4, 6, 4);
  } else if (pr.kind === 'barrel') {
    const hw = pr.w * 0.5;
    const hh = pr.h * 0.5;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, pr.w, pr.h, 7);
    ctx.fill();
    if (assets && assets.patterns.metal) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = assets.patterns.metal;
      ctx.fillRect(-hw, -hh, pr.w, pr.h);
      ctx.restore();
    }
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-hw + 2, -6, pr.w - 4, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.fillRect(-hw + 4, -hh + 3, 5, pr.h - 6);
  } else {
    // Chunky wooden physics crate with wood grain texture!
    const hw = pr.w * 0.5;
    const hh = pr.h * 0.5;
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, pr.w, pr.h, 5);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-hw + 4, -hh + 4, pr.w - 8, pr.h - 8);
    if (assets && assets.patterns.wood) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = assets.patterns.wood;
      ctx.fillRect(-hw, -hh, pr.w, pr.h);
      ctx.restore();
    }
    ctx.stroke();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-hw + 4, -hh + 4);
    ctx.lineTo(hw - 4, hh - 4);
    ctx.moveTo(hw - 4, -hh + 4);
    ctx.lineTo(-hw + 4, hh - 4);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-hw + 4, -hh + 4, pr.w - 8, pr.h - 8);
  }
  ctx.restore();
}

