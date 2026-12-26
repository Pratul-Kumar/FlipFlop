import { drawCharacter, drawMiniStar } from './character.js';

const INK = '#1e293b';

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
  } = state;
  const theme = level.themeObj;
  const bananaCoinsActive = cursedModifier && cursedModifier.id === 'banana_coins';
  const allSoapActive = cursedModifier && cursedModifier.id === 'soap';

  ctx.save();
  // Dramatic grayscale freeze-frame filter on death/hammer launch!
  if (deathFreeze && deathFreeze.timer > 0) {
    ctx.filter = 'grayscale(100%) contrast(1.18)';
  }

  // 1. Bright daytime gradient sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, theme.skyTop);
  sky.addColorStop(0.55, theme.skyMid);
  sky.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun with cheerful subtle rotating rays
  drawSun(ctx, w * 0.82, h * 0.17, theme.sunColor, time);

  // 2. Parallax clouds, balloons, hills & crooked badly-engineered city skyline!
  drawClouds(ctx, w, h, camera.x, time);
  drawBalloons(ctx, w, h, camera.x, time);
  drawSkyline(ctx, w, h, camera.x * 0.12, theme.hillFar, theme.bldColors, 0.72);
  drawHills(ctx, w, h, camera.x * 0.22, theme.hillNear, 0.86);

  // 3. World Space
  ctx.save();
  const shakeX = (Math.random() - 0.5) * camera.shake;
  const shakeY = (Math.random() - 0.5) * camera.shake;
  const freezeZoom = deathFreeze && deathFreeze.timer > 0 ? 1.24 : 1;
  ctx.translate(w * 0.5 + shakeX, h * 0.5 + shakeY);
  ctx.scale(camera.zoom * freezeZoom, camera.zoom * freezeZoom);
  ctx.translate(-camera.x, -camera.y);

  // Rail guides for moving & lag spike platforms
  for (const p of level.platforms) {
    if (p.type === 'moving' || p.type === 'lag') {
      drawMovingTrack(ctx, p);
    }
  }

  // Goofy billboard signs
  for (const s of level.signs) {
    drawSign(ctx, s, time);
  }

  // Tombstone markers (bot + player deaths!)
  for (const ts of tombstones) {
    drawTombstone(ctx, ts, player);
  }

  // Checkpoints
  for (const cp of level.checkpoints) {
    drawCheckpoint(ctx, cp, time);
  }

  // Fake Finish Line (cardboard trap!)
  if (level.fakeFinish) {
    drawFakeFinish(ctx, level.fakeFinish, time);
  }

  // Real Finish Gate!
  if (Number.isFinite(level.finishX)) {
    drawFinishGate(ctx, level.finishX, level.finishY, time);
  }

  // Platforms
  for (const p of level.platforms) {
    if (p.crumbled) continue;
    drawPlatform(ctx, p, theme, time, allSoapActive);
  }

  // Slippery pigeon splat puddles!
  for (const pd of level.puddles) {
    drawPuddle(ctx, pd, time);
  }

  // Trampolines
  for (const t of level.trampolines) {
    drawTrampoline(ctx, t);
  }

  // Bumpers
  for (const bm of level.bumpers) {
    drawBumper(ctx, bm, time);
  }

  // Power-ups (Squeaky Boots & Plot Armor Bubble)
  for (const pw of level.powerups) {
    if (!pw.collected) drawPowerup(ctx, pw, time);
  }

  // Coins (or disguised banana peels during Cursed City day!)
  for (const c of level.coins) {
    if (!c.collected) {
      if (bananaCoinsActive) drawBananaCoinDisguise(ctx, c, time);
      else drawCoin(ctx, c, time);
    }
  }

  // Banana peels
  for (const b of level.bananas) {
    drawBanana(ctx, b, time);
  }

  // Aggressive Traffic Cones!
  for (const cn of level.cones) {
    drawAngryCone(ctx, cn, time);
  }

  // Ball/Cart spawner pipes
  for (const sp of level.ballSpawners) {
    drawSpawnerPipe(ctx, sp);
  }

  // Rolling balls & rogue shopping carts
  for (const ball of level.balls) {
    if (ball.kind === 'cart') drawShoppingCart(ctx, ball, time);
    else drawBall(ctx, ball);
  }

  // Ghost runner (Time Trial best run!)
  if (ghostFrame) {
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

  // Giant Swinging Hammers (foreground menace!)
  for (const hm of level.hammers) {
    drawHammer(ctx, hm);
  }

  // Giant Pigeons patrolling overhead!
  for (const pg of level.pigeons) {
    drawPigeon(ctx, pg, time);
  }

  // Player contact shadow
  if (player.grounded) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(player.x + player.w * 0.5, player.y + player.h + 1, 18 * player.squashX, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The Star: Mr./Ms. Wobble!
  drawCharacter(ctx, player, outfit, time);

  // Particles
  drawParticles(ctx, particles);

  // Comic impact callouts ("BONK!", "YEET!", "BOING!")
  drawCallouts(ctx, callouts);

  ctx.restore();
  ctx.restore(); // end grayscale filter

  // Dramatic Death Card Overlay (rendered crisp in color on top of grayscale!)
  if (deathFreeze && deathFreeze.timer > 0) {
    drawDramaticDeathCard(ctx, w, h, deathFreeze);
  }
}

function drawDramaticDeathCard(ctx, w, h, df) {
  ctx.save();
  // Dark cinematic vignette
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.14, w * 0.5, h * 0.5, w * 0.65);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.68)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Red/black dramatic banner near bottom-center
  ctx.translate(w * 0.5, h * 0.72);
  ctx.rotate(-0.045);
  const scale = Math.min(1.12, 0.85 + (0.6 - df.timer) * 0.85);
  ctx.scale(scale, scale);

  const fontSize = Math.max(28, Math.min(54, w * 0.065));
  ctx.font = `700 ${fontSize}px Fredoka, sans-serif`;
  const textW = ctx.measureText(df.caption).width;
  const padX = 34;

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#ff2a5f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-(textW * 0.5 + padX), -fontSize * 0.72, textW + padX * 2, fontSize * 1.44, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(df.caption, 0, 2);

  ctx.restore();
}

function drawSun(ctx, x, y, color, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let i = 0; i < 10; i++) {
    ctx.rotate((Math.PI * 2) / 10);
    ctx.beginPath();
    ctx.moveTo(-10, -52);
    ctx.lineTo(10, -52);
    ctx.lineTo(0, -98);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawClouds(ctx, w, h, camX, time) {
  const span = w + 380;
  for (let i = 0; i < 6; i++) {
    const speed = 10 + (i % 3) * 6;
    const rawX = i * 270 - camX * (0.05 + (i % 2) * 0.03) + time * speed;
    const x = ((rawX % span) + span) % span - 190;
    const y = 62 + (i % 3) * 58;
    const sc = 0.78 + (i % 3) * 0.22;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(-28, 6, 22, 0, Math.PI * 2);
    ctx.arc(0, -8, 29, 0, Math.PI * 2);
    ctx.arc(28, 6, 21, 0, Math.PI * 2);
    ctx.roundRect(-40, 2, 80, 24, 12);
    ctx.fill();
    ctx.restore();
  }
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
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(-6, -6, 5, 9, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSkyline(ctx, w, h, scrollX, farColor, bldColors, baseRatio) {
  const tileW = 140;
  const startIdx = Math.floor(scrollX / tileW) - 2;
  const count = Math.ceil(w / tileW) + 5;
  const baseY = h * baseRatio + 65;

  ctx.fillStyle = farColor;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 40; x += 40) {
    const yy = baseY - 26 + Math.sin((x + scrollX * 0.4) * 0.008) * 28;
    ctx.lineTo(x, yy);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  for (let i = startIdx; i < startIdx + count; i++) {
    const seed = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const seed2 = Math.abs(Math.sin(i * 78.233) * 19283.23) % 1;
    const bw = 68 + seed * 54;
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
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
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

function drawHills(ctx, w, h, scrollX, color, ratio) {
  const baseY = h * ratio;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 32; x += 32) {
    const yy = baseY + Math.sin((x + scrollX) * 0.011) * 24 + Math.cos((x + scrollX) * 0.023) * 10;
    ctx.lineTo(x, yy);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function drawMovingTrack(ctx, p) {
  ctx.save();
  ctx.strokeStyle = p.type === 'lag' ? 'rgba(236, 72, 153, 0.45)' : 'rgba(30, 41, 59, 0.35)';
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

function drawPlatform(ctx, p, theme, time, allSoapActive = false) {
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
    // Glitchy flickering "999ms LAG SPIKE" platform with ghost afterimage!
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.roundRect(p.lagGhostX, y, p.w, p.h, 10);
    ctx.fill();
    ctx.restore();

    const flicker = Math.sin(time * 28) > 0.65 ? 0.68 : 1;
    ctx.globalAlpha = flicker;
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(x + 8, y + 5, p.w - 16, 7);
    ctx.fillStyle = '#fff';
    ctx.font = '700 12px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('999ms LAG', x + p.w * 0.5, y + p.h * 0.62);
    ctx.restore();
    return;
  }

  const renderAsIce = p.type === 'ice' || (allSoapActive && p.type === 'solid');

  if (p.type === 'wall') {
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 12);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, p.w - 4, p.h - 4, 10);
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
    ctx.restore();

    if (p.label) {
      ctx.save();
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.font = '700 15px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(p.label, x + p.w * 0.5, y + p.h * 0.5);
      ctx.fillText(p.label, x + p.w * 0.5, y + p.h * 0.5);
      ctx.restore();
    }
  } else if (renderAsIce) {
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, [14, 14, 6, 6]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, p.w - 4, 24, [12, 12, 6, 6]);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let sx = x + 18; sx < x + p.w - 30; sx += 72) {
      ctx.beginPath();
      ctx.moveTo(sx, y + 4);
      ctx.lineTo(sx + 20, y + 4);
      ctx.lineTo(sx + 10, y + 22);
      ctx.lineTo(sx - 10, y + 22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let bx = x + 30; bx < x + p.w - 20; bx += 68) {
      const by = y - 6 - ((time * 22 + bx) % 18);
      ctx.beginPath();
      ctx.arc(bx + Math.sin(time * 3 + bx) * 4, by, 4 + (bx % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.type === 'crumble') {
    ctx.fillStyle = p.crumbleTimer > 0 ? '#fca5a5' : '#d97706';
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, 8);
    ctx.fill();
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
    ctx.fillStyle = theme.deckSide;
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, p.h, [14, 14, 6, 6]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let by = y + 42; by < y + Math.min(p.h, 180); by += 36) {
      ctx.fillRect(x + 10, by, p.w - 20, 4);
    }
    ctx.fillStyle = theme.deckTop;
    ctx.beginPath();
    ctx.roundRect(x, y, p.w, 26, [14, 14, 8, 8]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 5, Math.max(10, p.w - 20), 6, 3);
    ctx.fill();
  }

  ctx.restore();
}

function drawSign(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.sin(time * 2.1 + s.x * 0.01) * 0.045);
  ctx.fillStyle = '#92400e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillRect(-5, -72, 10, 74);
  ctx.strokeRect(-5, -72, 10, 74);
  ctx.font = '700 13px Fredoka, sans-serif';
  const tw = Math.max(66, ctx.measureText(s.text).width + 20);
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.roundRect(-tw * 0.5, -96, tw, 30, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s.text, 0, -81);
  ctx.restore();
}

function drawTombstone(ctx, ts, player) {
  ctx.save();
  ctx.translate(ts.x, ts.y);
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
  ctx.font = '700 9px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RIP', 0, -14);

  // Show funny epitaph bubble when player gets near!
  if (Math.abs(player.x - ts.x) < 170) {
    ctx.rotate(0.06);
    ctx.font = '700 11px Fredoka, sans-serif';
    const tw = ctx.measureText(ts.text).width + 16;
    ctx.fillStyle = 'rgba(255, 253, 247, 0.95)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-tw * 0.5, -62, tw, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textBaseline = 'middle';
    ctx.fillText(ts.text, 0, -51);
  }
  ctx.restore();
}

function drawFakeFinish(ctx, ff) {
  ctx.save();
  ctx.translate(ff.x, ff.y);

  // Cheeky sign revealed behind cardboard ribbon!
  if (ff.triggered) {
    ctx.save();
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillRect(-4, -92, 8, 92);
    ctx.strokeRect(-4, -92, 8, 92);
    ctx.beginPath();
    ctx.roundRect(-92, -128, 184, 42, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = '700 15px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JK — 10 MORE METERS', 0, -107);
    ctx.restore();
  }

  // Cardboard finish arch that flops forward when triggered!
  ctx.translate(0, 0);
  ctx.rotate(ff.tipAngle || 0);
  ctx.fillStyle = '#d4a373';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.fillRect(-38, -110, 12, 112);
  ctx.strokeRect(-38, -110, 12, 112);
  ctx.fillRect(26, -110, 12, 112);
  ctx.strokeRect(26, -110, 12, 112);

  // Sketchy taped cardboard banner
  ctx.fillStyle = '#e9c499';
  ctx.beginPath();
  ctx.roundRect(-52, -138, 104, 34, 6);
  ctx.fill();
  ctx.stroke();
  // Tape pieces
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-44, -142, 16, 10);
  ctx.fillRect(28, -142, 16, 10);
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 13px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH??', 0, -121);
  // Red ribbon across poles
  if (!ff.triggered) {
    ctx.fillStyle = '#ff2a5f';
    ctx.fillRect(-30, -48, 60, 8);
  }
  ctx.restore();
}

function drawAngryCone(ctx, cn, time) {
  ctx.save();
  ctx.translate(cn.x, cn.y);
  const tilt = cn.state === 'windup'
    ? Math.sin(time * 42) * 0.22
    : cn.state === 'charge'
      ? cn.dir * 0.22
      : Math.sin(time * 4 + cn.baseX) * 0.05;
  ctx.rotate(tilt);

  // Base
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-20, -8, 40, 10, 4);
  ctx.fill();
  ctx.stroke();
  // Cone body
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(-16, -8);
  ctx.lineTo(-5, -44);
  ctx.lineTo(5, -44);
  ctx.lineTo(16, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // White stripe
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(-11.5, -21);
  ctx.lineTo(11.5, -21);
  ctx.lineTo(8.5, -30);
  ctx.lineTo(-8.5, -30);
  ctx.closePath();
  ctx.fill();
  // Angry eyes & eyebrows!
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

function drawShoppingCart(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.sin(time * 22) * 0.04);

  // Wheels
  [-16, 14].forEach((wx) => {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(wx, 18, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  // Handle bar (facing right because rolling left)
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(18, -14);
  ctx.lineTo(28, -22);
  ctx.stroke();
  // Wire basket
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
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
  // Grid lines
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

  // Chubby gray pigeon body
  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Wing
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(-6, -2);
  ctx.quadraticCurveTo(-14, -22 + flap, 10, -10 + flap * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Head & orange beak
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
  // Goofy eye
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

function drawPuddle(ctx, pd) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, pd.life / 1.5);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pd.x, pd.y, pd.r, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPowerup(ctx, pw, time) {
  const bob = Math.sin(time * 4.5 + pw.bobPhase) * 6;
  ctx.save();
  ctx.translate(pw.x, pw.y + bob);

  // Glowing halo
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
  drawBanana(ctx, { x: 0, y: 8, flying: false }, time);
  ctx.restore();
}

function drawTrampoline(ctx, t) {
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
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.fillRect(-t.w * 0.26, -t.h + squash + 2, t.w * 0.52, 8);
  ctx.restore();
}

function drawBumper(ctx, bm) {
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
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.sin(time * 4 + b.x) * 0.05);
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(-18, -12, -20, -1);
  ctx.quadraticCurveTo(-9, -4, 0, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(18, -12, 20, -1);
  ctx.quadraticCurveTo(9, -4, 0, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(-6, -2, -2, 0);
  ctx.lineTo(5, 0);
  ctx.quadraticCurveTo(6, -5, 0, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#713f12';
  ctx.fillRect(-2.5, -20, 5, 6);
  ctx.strokeRect(-2.5, -20, 5, 6);
  ctx.restore();
}

function drawHammer(ctx, hm) {
  ctx.save();
  ctx.translate(hm.x, hm.y);

  ctx.save();
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, hm.length, Math.PI * 0.5 - hm.maxAngle, Math.PI * 0.5 + hm.maxAngle);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.rotate(hm.angle);
  ctx.fillStyle = '#fde68a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-8, 0, 16, hm.length, 6);
  ctx.fill();
  ctx.stroke();

  const hw = hm.headW;
  const hh = hm.headH;
  ctx.fillStyle = hm.color || '#ef4444';
  ctx.beginPath();
  ctx.roundRect(-hw * 0.5, hm.length - hh * 0.5, hw, hh, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.roundRect(-hw * 0.5, hm.length - hh * 0.5 + 3, 14, hh - 6, [10, 2, 2, 10]);
  ctx.roundRect(hw * 0.5 - 14, hm.length - hh * 0.5 + 3, 14, hh - 6, [2, 10, 10, 2]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-hw * 0.28, hm.length - hh * 0.5 + 7, hw * 0.56, 7);
  ctx.restore();

  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSpawnerPipe(ctx, sp) {
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.fillStyle = '#64748b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-18, -32, 54, 64, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.ellipse(-18, 0, 10, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBall(ctx, b) {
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
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-b.r + 3, -6, (b.r - 3) * 2, 12);
    ctx.strokeRect(-b.r + 3, -6, (b.r - 3) * 2, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(-b.r * 0.3, -b.r * 0.35, b.r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(-b.r * 0.32, b.r * 0.2, b.r * 0.28, 0, Math.PI * 2);
    ctx.arc(b.r * 0.3, -b.r * 0.25, b.r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCoin(ctx, c, time) {
  const bob = Math.sin(time * 4.2 + c.bobPhase) * 5;
  const spin = Math.abs(Math.cos(time * 3.4 + c.bobPhase));
  const r = c.big ? 19 : 13;

  ctx.save();
  ctx.translate(c.x, c.y + bob);
  if (c.big) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.38)';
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

function drawFinishGate(ctx, x, y, time) {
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
  ctx.font = '700 14px Fredoka, sans-serif';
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
    ctx.font = `700 ${c.size || 24}px Fredoka, sans-serif`;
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
