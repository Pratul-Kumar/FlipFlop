// Articulated spring-physics wobbly bean character ("Flip Flop Legend")
// Uses a damped harmonic oscillator for torso lean, head bobble, arm flail, and squash/stretch.

export function createCharacterState(x, y) {
  return {
    x,
    y,
    w: 34,
    h: 54,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    onPlatform: null,
    onIce: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    // Secondary wobble springs
    tilt: 0,
    tiltV: 0,
    headAngle: 0,
    headV: 0,
    headOffX: 0,
    headOffY: 0,
    squashX: 1,
    squashY: 1,
    squashV: 0,
    walkPhase: 0,
    armWaveL: 0,
    armWaveR: 0,
    // Comedy ragdoll / knockback state
    ragdollTimer: 0,
    ragdollAngle: 0,
    ragdollSpin: 0,
    slipTimer: 0,
    invulnTimer: 0,
    // Expressions & fluff
    expression: 'happy', // happy | surprised | dizzy | bonk | effort | win
    blinkTimer: 2.5,
    isBlinking: false,
    stepSoundTimer: 0,
    sweatTimer: 0,
    lastFailReason: 'Forgot how gravity works.',
    // Power-ups
    squeakyTimer: 0,
    plotArmor: false,
    // Fixed 3-point trailing headband ribbon (relative to head anchor, zero per-frame alloc)
    headbandTrail: [
      { x: -14, y: -15 },
      { x: -21, y: -14 },
      { x: -28, y: -12 },
    ],
  };
}

export function triggerSquash(p, targetX, targetY) {
  p.squashX = targetX;
  p.squashY = targetY;
}

export function applySpringWobble(p, dt, time, extraWobble = false) {
  const wobMult = extraWobble ? 1.55 : 1.0;
  // Body tilt tracks horizontal acceleration & ice slide
  const targetTilt = p.ragdollTimer > 0
    ? 0
    : Math.max(-0.55, Math.min(0.55, p.vx * 0.00095 * wobMult + (p.slipTimer > 0 ? Math.sin(time * 28) * 0.35 : 0)));
  const kTilt = extraWobble ? 68 : 95;
  const dTilt = extraWobble ? 6.2 : 10;
  p.tiltV += (kTilt * (targetTilt - p.tilt) - dTilt * p.tiltV) * dt;
  p.tilt += p.tiltV * dt;

  // Oversized bobble head spring (lags comically behind movement!)
  const targetHead = p.ragdollTimer > 0
    ? Math.sin(time * 26) * 0.45
    : Math.max(-0.7, Math.min(0.7, (-p.vx * 0.0008 + Math.sin(p.walkPhase) * (Math.abs(p.vx) > 20 && p.grounded ? 0.14 : 0.03)) * wobMult));
  const kHead = extraWobble ? 95 : 135;
  const dHead = extraWobble ? 5.5 : 9.5;
  p.headV += (kHead * (targetHead - p.headAngle) - dHead * p.headV) * dt;
  p.headAngle += p.headV * dt;
  p.headOffX = Math.sin(p.headAngle) * 5;
  p.headOffY = Math.abs(Math.sin(p.walkPhase * 2)) * (p.grounded && Math.abs(p.vx) > 25 ? -2.2 : 0);

  // Volume-preserving squash & stretch recovery
  const kSq = 210;
  const dSq = 14;
  p.squashV += (kSq * (1 - p.squashX) - dSq * p.squashV) * dt;
  p.squashX = Math.max(0.62, Math.min(1.48, p.squashX + p.squashV * dt));
  p.squashY = Math.max(0.62, Math.min(1.48, 1 / p.squashX));

  // Walk cycle & flailing arms
  const speed = Math.abs(p.vx);
  if (p.grounded && speed > 15 && p.ragdollTimer <= 0) {
    p.walkPhase += dt * (4 + speed * 0.032) * (p.onIce ? 1.55 : 1);
  } else if (!p.grounded) {
    p.walkPhase += dt * 11;
  } else {
    p.walkPhase += dt * 2.2;
  }

  const panic = p.ragdollTimer > 0 || p.slipTimer > 0 || p.vy < -420 || p.vy > 480;
  if (panic) {
    p.armWaveL = Math.sin(time * 24) * 1.15 - 1.1;
    p.armWaveR = Math.cos(time * 26) * 1.15 - 1.1;
  } else if (!p.grounded) {
    p.armWaveL = -0.9 + Math.sin(time * 12) * 0.3;
    p.armWaveR = -0.9 + Math.cos(time * 12) * 0.3;
  } else if (speed > 25) {
    p.armWaveL = Math.sin(p.walkPhase) * 0.8;
    p.armWaveR = -Math.sin(p.walkPhase) * 0.8;
  } else {
    p.armWaveL = 0.2 + Math.sin(time * 3.5) * 0.08;
    p.armWaveR = 0.2 + Math.cos(time * 3.5) * 0.08;
  }

  // Update 3-point trailing headband ribbon in-place (zero allocations)
  const tr = p.headbandTrail;
  if (tr && tr.length === 3) {
    const f = p.facing || 1;
    tr[0].x = -f * 13;
    tr[0].y = -15;
    const windX = -f * (7 + Math.min(10, speed * 0.025));
    const windY = Math.max(-6, Math.min(6, p.vy * 0.012));
    const follow = Math.min(1, dt * 14);
    for (let i = 1; i < 3; i++) {
      const prev = tr[i - 1];
      const cur = tr[i];
      const wave = Math.sin(time * 13 - i * 1.35) * (2.6 + i * 1.2);
      const tx = prev.x + windX * 0.85;
      const ty = prev.y + windY * 0.55 + wave;
      cur.x += (tx - cur.x) * follow;
      cur.y += (ty - cur.y) * follow;
    }
  }

  // Blinking
  p.blinkTimer -= dt;
  if (p.blinkTimer <= 0) {
    if (p.isBlinking) {
      p.isBlinking = false;
      p.blinkTimer = 2.0 + Math.random() * 3.0;
    } else {
      p.isBlinking = true;
      p.blinkTimer = 0.12;
    }
  }
}

export function drawCharacter(ctx, p, outfit, time, opts = {}) {
  const cx = opts.cx ?? (p.x + p.w * 0.5);
  const footY = opts.footY ?? (p.y + p.h);
  const scale = opts.scale ?? 1;
  const alpha = opts.alpha ?? 1;
  const isGhost = !!opts.ghost;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, footY);
  ctx.scale(scale, scale);

  // Subtle flashing while briefly invulnerable after bonk (skip in ghost/preview)
  if (!opts.preview && !isGhost && p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) {
    ctx.globalAlpha = alpha * 0.58;
  }

  // Ragdoll spins around torso center!
  if (p.ragdollTimer > 0) {
    ctx.translate(0, -26);
    ctx.rotate(p.ragdollAngle);
    ctx.translate(0, 26);
  } else {
    ctx.rotate(p.tilt);
  }

  ctx.scale(p.squashX, p.squashY);

  const ink = isGhost ? 'rgba(30,41,59,0.5)' : '#1e293b';
  const strokeW = 3;
  const bodyColor = isGhost ? '#93c5fd' : outfit.body;
  const bellyColor = isGhost ? '#dbeafe' : outfit.belly;
  const headColor = isGhost ? '#bae6fd' : outfit.head;
  const limbColor = isGhost ? '#93c5fd' : outfit.limb;
  const hasSqueaky = !isGhost && !opts.preview && p.squeakyTimer > 0;
  const shoeColor = isGhost ? '#38bdf8' : (hasSqueaky ? '#ff2a5f' : outfit.shoe);
  const strapColor = isGhost ? '#ffffff' : (hasSqueaky ? '#fde047' : outfit.strap);

  // Inflatable T-Rex chubby tail!
  if (outfit.id === 'trex' && !isGhost) {
    const tailWag = Math.sin(time * 9 + p.walkPhase) * 4;
    ctx.save();
    ctx.fillStyle = outfit.body;
    ctx.strokeStyle = ink;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(-p.facing * 8, -22);
    ctx.quadraticCurveTo(-p.facing * 32, -20 + tailWag, -p.facing * 34, -10 + tailWag);
    ctx.quadraticCurveTo(-p.facing * 24, -6, -p.facing * 6, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Royal / Cardboard cape behind torso
  if (outfit.cape && !isGhost) {
    const capeWave = Math.sin(time * 10 + p.walkPhase) * 6 - p.vx * 0.03;
    ctx.save();
    ctx.fillStyle = outfit.cape;
    ctx.strokeStyle = ink;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(-p.facing * 6, -34);
    ctx.quadraticCurveTo(-p.facing * 26 + capeWave, -18, -p.facing * 22 + capeWave * 1.4, -3);
    ctx.lineTo(-p.facing * 4, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Legs + iconic chunky Flip-Flops (or bright Squeaky Boots!)
  const speed = Math.abs(p.vx);
  const legSwing = p.ragdollTimer > 0
    ? Math.sin(time * 28) * 14
    : (!p.grounded ? 7 : Math.sin(p.walkPhase) * Math.min(11, 3 + speed * 0.03));
  const legLiftL = p.ragdollTimer > 0 ? Math.abs(Math.cos(time * 24)) * 9 : Math.max(0, Math.cos(p.walkPhase) * (speed > 20 ? 7 : 0));
  const legLiftR = p.ragdollTimer > 0 ? Math.abs(Math.sin(time * 24)) * 9 : Math.max(0, -Math.cos(p.walkPhase) * (speed > 20 ? 7 : 0));

  const drawLeg = (hipX, swing, lift, phaseSign) => {
    const footX = hipX + swing;
    const fy = -5 - lift;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(hipX, -15);
    ctx.lineTo(footX, fy);
    ctx.stroke();

    ctx.strokeStyle = limbColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hipX, -15);
    ctx.lineTo(footX, fy);
    ctx.stroke();

    ctx.translate(footX + p.facing * 3, fy + 2);
    ctx.rotate(p.ragdollTimer > 0 ? phaseSign * 0.7 : (!p.grounded ? phaseSign * 0.35 : -lift * 0.05 * p.facing));
    ctx.fillStyle = shoeColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    if (hasSqueaky) {
      // Chunky goofy Squeaky Boots!
      ctx.beginPath();
      ctx.roundRect(-10, -8, 20, 14, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-8, -2, 16, 4);
    } else {
      ctx.beginPath();
      ctx.roundRect(-9, -2, 18, 8, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = strapColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, -1);
      ctx.quadraticCurveTo(p.facing * 3, -7, 6, -1);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawLeg(-7, -legSwing, legLiftL, -1);
  drawLeg(7, legSwing, legLiftR, 1);

  // Arms (extra stubby & hilarious for Inflatable T-Rex!)
  const armLen = outfit.id === 'trex' ? 0.55 : 1;
  const drawArm = (shoulderX, angle, isFront) => {
    ctx.save();
    ctx.translate(shoulderX, -31);
    ctx.rotate(angle);
    ctx.scale(armLen, armLen);
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(isFront ? 6 : -6, 9, isFront ? 9 : -9, 17);
    ctx.stroke();
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(isFront ? 6 : -6, 9, isFront ? 9 : -9, 17);
    ctx.stroke();
    ctx.fillStyle = headColor;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(isFront ? 9 : -9, 17, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  drawArm(-11, p.armWaveL + 0.55, false);

  // Torso (boxy for Cardboard Knight, extra plump for T-Rex, bean otherwise)
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = strokeW;
  if (outfit.id === 'cardboard' && !isGhost) {
    ctx.beginPath();
    ctx.roundRect(-16, -37, 32, 27, 4);
    ctx.fill();
    ctx.stroke();
    // Packing tape strip & red stamp
    ctx.fillStyle = '#f5ebe0';
    ctx.fillRect(-16, -37, 32, 6);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-7, -23, 14, 4);
  } else if (outfit.id === 'trex' && !isGhost) {
    ctx.beginPath();
    ctx.ellipse(0, -23, 18, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bellyColor;
    ctx.beginPath();
    ctx.ellipse(p.facing * 4, -22, 9, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.roundRect(-14, -36, 28, 25, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bellyColor;
    ctx.beginPath();
    ctx.ellipse(p.facing * 2, -23, 8, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clearcoat metallic-flake shimmer on torso (High graphics mode)
  if (!isGhost && opts.assets && opts.assets.patterns && opts.assets.patterns.flake && outfit.id !== 'cardboard') {
    ctx.save();
    ctx.beginPath();
    if (outfit.id === 'trex') ctx.ellipse(0, -23, 17, 14, 0, 0, Math.PI * 2);
    else ctx.roundRect(-13, -35, 26, 23, 12);
    ctx.clip();
    ctx.globalAlpha = 0.28;
    const fx = Math.sin(time * 2.1 + p.x * 0.01) * 12;
    ctx.translate(fx, 0);
    ctx.fillStyle = opts.assets.patterns.flake;
    ctx.fillRect(-30 - fx, -40, 60, 34);
    ctx.restore();
  }
  // Clean 1.8px top-left rim highlight so hero pops against busy backgrounds (all qualities)
  if (!isGhost) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 253, 232, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (outfit.id === 'cardboard') {
      ctx.moveTo(-14, -20);
      ctx.lineTo(-14, -34);
      ctx.lineTo(2, -34);
    } else if (outfit.id === 'trex') {
      ctx.ellipse(0, -23, 15.8, 12.8, 0, Math.PI * 0.95, Math.PI * 1.55);
    } else {
      ctx.arc(-1, -24, 11.2, Math.PI * 0.95, Math.PI * 1.55);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Cool Guy slick suit lapel & red tie
  if (outfit.id === 'coolguy' && !isGhost) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-6, -35);
    ctx.lineTo(6, -35);
    ctx.lineTo(0, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-2, -34);
    ctx.lineTo(2, -34);
    ctx.lineTo(3, -21);
    ctx.lineTo(0, -17);
    ctx.lineTo(-3, -21);
    ctx.closePath();
    ctx.fill();
  }

  // Safety vest reflective stripes for Builder outfit
  if (outfit.id === 'builder' && !isGhost) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-12, -26, 24, 3.5);
    ctx.fillRect(-12, -19, 24, 3.5);
  }
  // Chef neckerchief
  if (outfit.id === 'chef' && !isGhost) {
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -35);
    ctx.lineTo(10, -35);
    ctx.lineTo(3, -27);
    ctx.lineTo(-3, -27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Belly button on chubby torso
  if (!isGhost && outfit.id !== 'cardboard' && outfit.id !== 'coolguy' && outfit.id !== 'builder') {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
    ctx.beginPath();
    ctx.arc(p.facing * 2.5, -18.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Front arm
  drawArm(11, -p.armWaveR - 0.55, true);

  // Oversized bobble head
  ctx.save();
  ctx.translate(p.headOffX, -42 + p.headOffY);
  ctx.rotate(p.headAngle);

  // Silly springy cowlick hair sprout on top of head!
  if (!isGhost && !['cone', 'cardboard', 'hardhat', 'chef', 'crown', 'helmet'].includes(outfit.hat)) {
    const hairWobble = Math.sin(time * 13 + p.walkPhase) * 3 - p.vx * 0.015;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.quadraticCurveTo(hairWobble - 5, -31, hairWobble + 4, -33);
    ctx.moveTo(1, -21);
    ctx.quadraticCurveTo(hairWobble + 7, -28, hairWobble + 11, -24);
    ctx.stroke();
  }

  ctx.fillStyle = headColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = strokeW;
  ctx.beginPath();
  ctx.arc(0, -6, 15.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clearcoat flake shimmer & glossy dual specular on head
  if (!isGhost) {
    if (opts.assets && opts.assets.patterns && opts.assets.patterns.flake) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -6, 14.8, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 0.32;
      const hx = Math.cos(time * 1.9 + p.x * 0.015) * 14;
      const hy = Math.sin(time * 1.5) * 8;
      ctx.translate(hx, hy);
      ctx.fillStyle = opts.assets.patterns.flake;
      ctx.fillRect(-24 - hx, -24 - hy, 48, 42);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath();
    ctx.ellipse(-5, -13, 5.5, 2.9, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 252, 224, 0.78)';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -6, 13.8, Math.PI * 0.96, Math.PI * 1.56);
    ctx.stroke();
  }

  // Rosy chubby cheeks
  if (!isGhost && outfit.id !== 'ninja') {
    ctx.fillStyle = 'rgba(255, 93, 108, 0.52)';
    ctx.beginPath();
    ctx.ellipse(p.facing * 2 - 7.5, -1.5, 3.6, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(p.facing * 2 + 7.5, -1.5, 3.6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outfit hats & headgear
  if (!isGhost) {
    drawOutfitHat(ctx, outfit, ink, time, p.facing, p.vx, p.headbandTrail);
  }

  // Expressive Hilarious Face!
  const lookX = p.facing * 3 + Math.max(-2, Math.min(2, p.vx * 0.008));
  const lookY = Math.max(-2, Math.min(2.5, p.vy * 0.004));
  const ex = lookX;
  const ey = -7;
  const expr = p.ragdollTimer > 0
    ? 'dizzy'
    : (p.slipTimer > 0 ? 'surprised' : p.expression);

  if (expr === 'dizzy') {
    // Crisp cartoon spinning spiral eyes after hammer/cone bonk!
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    const spin = time * 10;
    [-5.5, 5.5].forEach((ox) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + ox, ey, 5.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (let t = 0; t <= 12; t++) {
        const ang = spin + t * 0.65;
        const rad = 0.55 + t * 0.30;
        const sx = ex + ox + Math.cos(ang) * rad;
        const sy = ey + Math.sin(ang) * rad;
        if (t === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    });
    // Woozy tongue sticking out!
    ctx.fillStyle = '#be123c';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(ex, 0.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(ex + 2, 4, 3, 3.8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'bonk') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex - 8, ey - 3);
    ctx.lineTo(ex - 3, ey);
    ctx.lineTo(ex - 8, ey + 3);
    ctx.moveTo(ex + 8, ey - 3);
    ctx.lineTo(ex + 3, ey);
    ctx.lineTo(ex + 8, ey + 3);
    ctx.stroke();
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.ellipse(ex, 1, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Funny MISMATCHED Googly Eyes (one bigger than the other!)
    const eyeColor = outfit.id === 'ninja' ? '#f8fafc' : '#ffffff';
    if (p.isBlinking) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 8.5, ey);
      ctx.lineTo(ex - 2.5, ey);
      ctx.moveTo(ex + 2.5, ey);
      ctx.lineTo(ex + 8.5, ey);
      ctx.stroke();
    } else {
      const radii = expr === 'surprised' ? [6.1, 4.8] : (expr === 'run' ? [5.0, 4.2] : [5.4, 4.2]);
      [-5.5, 5.5].forEach((ox, idx) => {
        const er = radii[idx];
        ctx.fillStyle = eyeColor;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(ex + ox, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const derpX = idx === 0 ? lookX * 0.28 + 0.5 : lookX * 0.22 - 0.5;
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(ex + ox + derpX, ey + lookY * 0.45, expr === 'surprised' ? 1.7 : 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ex + ox + derpX - 0.7, ey + lookY * 0.45 - 0.7, 0.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // Animated Expressive Eyebrows!
      if (!isGhost && !['coolshades'].includes(outfit.hat)) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        const browLift = expr === 'surprised' ? -3.5 : (expr === 'run' ? 1.1 : (Math.abs(p.vx) > 60 ? 0.6 : -0.6));
        const browTilt = expr === 'surprised' ? -2.2 : (expr === 'run' ? 2.5 : (Math.abs(p.vx) > 60 ? 1.8 : 0.4));
        ctx.beginPath();
        ctx.moveTo(ex - 9.2, ey - 6.8 + browLift - browTilt * 0.5);
        ctx.lineTo(ex - 2.6, ey - 6.8 + browLift + browTilt * 0.5);
        ctx.moveTo(ex + 2.6, ey - 6.8 + browLift + browTilt * 0.5);
        ctx.lineTo(ex + 9.2, ey - 6.8 + browLift - browTilt * 0.5);
        ctx.stroke();
      }
    }

    // Cool Guy oversized sunglasses
    if (outfit.hat === 'coolshades' && !isGhost) {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(ex - 13.5, ey - 5.5, 12, 10, 3);
      ctx.roundRect(ex + 1.5, ey - 5.5, 12, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(ex - 10, ey - 3, 3, 5);
      ctx.fillRect(ex + 5, ey - 3, 3, 5);
      ctx.beginPath();
      ctx.moveTo(ex - 1.5, ey - 1);
      ctx.lineTo(ex + 1.5, ey - 1);
      ctx.stroke();
    }

    // Goofy Mouth (screaming O, big grin, determined smirk, or cute buck-toothed smile!)
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    if (expr === 'surprised') {
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.ellipse(ex, 1.5, 4.4, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(ex, 4.5, 2.5, Math.PI, 0);
      ctx.fill();
    } else if (expr === 'win') {
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.arc(ex, -0.5, 6.2, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillRect(ex - 3.5, -0.5, 7, 2.6);
    } else if (expr === 'run') {
      // Determined gritty grin leaning forward
      ctx.beginPath();
      ctx.moveTo(ex - 5, 1.6);
      ctx.quadraticCurveTo(ex + p.facing * 2, 4.4, ex + 5.5, 0.2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(ex, -2.5, 5.8, 0.15, Math.PI - 0.15);
      ctx.stroke();
      if (!isGhost && outfit.id !== 'ninja') {
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.fillRect(ex + 0.5, 2.2, 3.6, 3.8);
        ctx.strokeRect(ex + 0.5, 2.2, 3.6, 3.8);
      }
    }
  }

  // Astronaut glass bubble helmet drawn on top of face
  if (outfit.hat === 'helmet' && !isGhost) {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -6, 19.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(-8, -14, 5, 2.6, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbiting dizzy stars when ragdolling!
  if (p.ragdollTimer > 0 && !isGhost) {
    for (let i = 0; i < 3; i++) {
      const a = time * 8 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 19;
      const sy = -24 + Math.sin(a) * 6;
      drawMiniStar(ctx, sx, sy, 5, '#fde047', ink);
    }
  }

  ctx.restore();

  // Golden Plot Armor Bubble shield!
  if (!isGhost && !opts.preview && p.plotArmor) {
    ctx.save();
    const pulse = 1 + Math.sin(time * 7) * 0.05;
    ctx.translate(0, -30);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 33, -2.5, -1.6);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawOutfitHat(ctx, outfit, ink, time, facing, vx, headbandTrail = null) {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;

  if (outfit.hat === 'headband') {
    if (headbandTrail && headbandTrail.length === 3) {
      const t0 = headbandTrail[0];
      const t1 = headbandTrail[1];
      const t2 = headbandTrail[2];
      ctx.fillStyle = '#ff5d6c';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(t0.x, t0.y - 2.6);
      ctx.quadraticCurveTo(t1.x, t1.y - 2.8, t2.x, t2.y - 1.2);
      ctx.lineTo(t2.x - facing * 3, t2.y + 3.2);
      ctx.quadraticCurveTo(t1.x, t1.y + 2.8, t0.x, t0.y + 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const flutter = Math.sin(time * 14) * 3.5;
      ctx.fillStyle = '#ff5d6c';
      ctx.beginPath();
      ctx.moveTo(-facing * 14, -15);
      ctx.lineTo(-facing * 24, -12 + flutter);
      ctx.lineTo(-facing * 20, -18 + flutter * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#ff5d6c';
    ctx.beginPath();
    ctx.roundRect(-15, -18, 30, 6.5, 3);
    ctx.fill();
    ctx.stroke();
    // Top-left rim highlight on headband
    ctx.fillStyle = 'rgba(255, 235, 238, 0.55)';
    ctx.fillRect(-13, -17, 14, 2);
  } else if (outfit.hat === 'cone') {
    // Striped orange Traffic Cone Head!
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.roundRect(-18, -16, 36, 6, 3);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(-4, -40);
    ctx.lineTo(4, -40);
    ctx.lineTo(12, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-7.5, -28, 15, 5.5);
  } else if (outfit.hat === 'cardboard') {
    // Taped cardboard box knight helmet with visor slit!
    ctx.fillStyle = '#d4a373';
    ctx.beginPath();
    ctx.roundRect(-17, -26, 34, 24, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5ebe0';
    ctx.fillRect(-17, -26, 34, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, -15, 20, 6);
  } else if (outfit.hat === 'trex') {
    // Goofy inflatable dino ridges & nose bump
    ctx.fillStyle = '#facc15';
    for (let i = 0; i < 3; i++) {
      const a = -2.2 + i * 0.45;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 16 * -facing, -6 + Math.sin(a) * 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.roundRect(facing > 0 ? 4 : -18, -15, 14, 10, 5);
    ctx.fill();
    ctx.stroke();
  } else if (outfit.hat === 'hardhat') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -12, 15, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-19, -15, 38, 6, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-3, -25, 6, 10);
  } else if (outfit.hat === 'banana') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.quadraticCurveTo(-8, -32, 4, -29);
    ctx.quadraticCurveTo(10, -24, 15, -13);
    ctx.quadraticCurveTo(0, -17, -16, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#713f12';
    ctx.fillRect(1, -33, 4.5, 6);
  } else if (outfit.hat === 'chef') {
    const wobble = Math.sin(time * 8) * 2 - vx * 0.01;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-8 + wobble, -26, 8, 0, Math.PI * 2);
    ctx.arc(0 + wobble * 1.1, -30, 9.5, 0, Math.PI * 2);
    ctx.arc(8 + wobble, -26, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-12, -23, 24, 10, 3);
    ctx.fill();
    ctx.stroke();
  } else if (outfit.hat === 'crown') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(-14, -30);
    ctx.lineTo(-5, -23);
    ctx.lineTo(0, -33);
    ctx.lineTo(5, -23);
    ctx.lineTo(14, -30);
    ctx.lineTo(12, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -20, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfit.hat === 'ninja') {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(-15.5, -16, 31, 6.5, 3);
    ctx.fill();
    ctx.stroke();
    const wave = Math.sin(time * 16) * 4.5;
    ctx.beginPath();
    ctx.moveTo(-facing * 14, -13);
    ctx.lineTo(-facing * 27, -10 + wave);
    ctx.lineTo(-facing * 24, -16 + wave * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (outfit.hat === 'legendcrown') {
    const bob = Math.sin(time * 6) * 2;
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, -35 + bob, 14, 4.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-14, -16);
    ctx.lineTo(-16, -29);
    ctx.lineTo(-7, -23);
    ctx.lineTo(0, -35);
    ctx.lineTo(7, -23);
    ctx.lineTo(16, -29);
    ctx.lineTo(14, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawMiniStar(ctx, 0, -23, 5.2, '#ffffff', ink);
    ctx.restore();
  }

  ctx.restore();
}

export function drawMiniStar(ctx, x, y, r, fill, stroke) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
