// player-movement.js — instant-answer movement: acceleration, wall-slide,
// dash with cooldown, bump feedback, chalk trail, pickups, damage and CHAIN.
"use strict";

EW.newPlayer = function newLanternKeeper() {
  return { x: 0.5, y: 0.5, vx: 0, vy: 0, face: -Math.PI / 2, speed: 4.35,
           hearts: 3, maxHearts: 3, flares: 3, light: 4.4,
           dashT: 0, dashCd: 0, dashCdMax: 2.2, invulnT: 0, bumpT: 0, stepT: 0 };
};

// Is a point inside a wall band, a slammed gate, or against a tide gate?
EW.pointBlocked = function pointBlockedByWall(G, px, py, fromX, fromY) {
  const maze = G.maze, cfg = maze.cfg;
  const cx = Math.floor(px), cy = Math.floor(py);
  const cell = maze.at(cx, cy);
  if (!cell) return true;
  const lx = px - cx, ly = py - cy, T = 0.13;
  if (lx < T && cell.walls.w) return true;
  if (lx > 1 - T && cell.walls.e) return true;
  if (ly < T && cell.walls.n) return true;
  if (ly > 1 - T && cell.walls.s) return true;
  // Crossing a cell boundary: check slammed gates and one-way tide gates.
  const fx = Math.floor(fromX), fy = Math.floor(fromY);
  if (fx !== cx || fy !== cy) {
    const key = EW.edgeKey(fx, fy, cx, cy);
    if (G.slammed && G.slammed.has(key)) return true;
    const gate = maze.gates.get(key);
    if (gate && !(gate.fromX === fx && gate.fromY === fy)) return true;
  }
  if (px < T || py < T || px > cfg.w - T || py > cfg.h - T) return true;
  return false;
};

EW.circleBlocked = function circleBlocked(G, px, py, r, fromX, fromY) {
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    if (EW.pointBlocked(G, px + Math.cos(a) * r, py + Math.sin(a) * r, fromX, fromY)) return true;
  }
  return EW.pointBlocked(G, px, py, fromX, fromY);
};

// Axis-separated movement is what gives the wall-slide feel.
EW.moveEntity = function moveEntityWithWallSlide(G, e, dx, dy, radius) {
  let bumped = false;
  if (dx !== 0) {
    if (!EW.circleBlocked(G, e.x + dx, e.y, radius, e.x, e.y)) e.x += dx; else bumped = true;
  }
  if (dy !== 0) {
    if (!EW.circleBlocked(G, e.x, e.y + dy, radius, e.x, e.y)) e.y += dy; else bumped = true;
  }
  return bumped;
};

EW.updatePlayer = function updateLanternKeeper(G, dt, input) {
  const p = G.player;
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.dashT = Math.max(0, p.dashT - dt);
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.bumpT = Math.max(0, p.bumpT - dt);

  let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(ix, iy) || 1;
  ix /= len; iy /= len;

  if (input.dash && p.dashCd <= 0 && (ix || iy)) {
    p.dashT = 0.22;
    p.dashCd = p.dashCdMax * (G.relics.includes("dash") ? 0.55 : 1);
    p.vx = ix * p.speed * 2.6; p.vy = iy * p.speed * 2.6;
    EW.sfx.dash();
    for (let i = 0; i < 12; i++) G.particles.push({
      x: p.x, y: p.y, vx: -ix * 2 + (Math.random() - 0.5), vy: -iy * 2 + (Math.random() - 0.5),
      life: 0.35, max: 0.35, color: "#ffcf5c", size: 2.6 });
  }

  const accel = p.dashT > 0 ? 6 : 26;           // answers at once, stops clean
  const targetVx = ix * p.speed * (p.dashT > 0 ? 2.6 : 1);
  const targetVy = iy * p.speed * (p.dashT > 0 ? 2.6 : 1);
  p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
  p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);
  if (ix || iy) p.face = Math.atan2(iy, ix);

  const bumped = EW.moveEntity(G, p, p.vx * dt, p.vy * dt, 0.27);
  if (bumped && Math.hypot(p.vx, p.vy) > 2.4 && p.bumpT <= 0) {
    p.bumpT = 0.25; G.shake = Math.max(G.shake, 0.08); EW.sfx.bump();
  }

  // Chalk trail + map fill follow the keeper.
  const cx = Math.floor(p.x), cy = Math.floor(p.y);
  const cell = G.maze.at(cx, cy);
  if (cell && !cell.chalked) {
    cell.chalked = true;
    if (G.relics.includes("chalk")) EW.revealAround(G, cx, cy, 2);
  }
  const mapR = G.relics.includes("map") ? 3 : 2;
  EW.revealAround(G, cx, cy, mapR);

  // Dead-end cue: lantern flicker, chalk warning, sting — felt before it bites.
  if (cell && G.maze.degree(cell) === 1 && G.lastCell !== cx + "," + cy &&
      !(cell.x === G.maze.exit.x && cell.y === G.maze.exit.y)) {
    G.deadEndT = 1.1; G.flickerT = 0.7; EW.sfx.deadEnd();
    if (cell.cache) {
      G.score += cell.cache * 10 * G.chain; G.shardsGot += cell.cache;
      G.banner = "SHARD CACHE +" + cell.cache + " — the wrong turn paid"; G.bannerT = 1.8;
      cell.cache = 0; EW.sfx.key();
    } else if (cell.trapArmed && !cell.trapSprung) {
      cell.trapSprung = true;
      G.banner = "AMBUSH — a hunter slips from the dark!"; G.bannerT = 1.8;
      EW.spawnHunter(G, cx, cy, true);
      G.shake = Math.max(G.shake, 0.3);
    }
  }
  G.lastCell = cx + "," + cy;

  EW.collectPickups(G, dt);
};

EW.collectPickups = function collectShardsKeysHearts(G, dt) {
  const p = G.player;
  const magnet = G.relics.includes("magnet");
  for (const s of G.maze.shards) {
    if (s.taken) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (magnet && d < 2 && d > 0.05) { s.x += (p.x - s.x) * dt * 3.2; s.y += (p.y - s.y) * dt * 3.2; }
    if (d < 0.46) {
      s.taken = true; G.shardsGot++;
      G.chainStreak++;
      if (G.chainStreak % 5 === 0) G.chain = Math.min(9, G.chain + 1);
      G.chainT = 6;
      const value = 10 * G.chain * (G.relics.includes("greed") ? 2 : 1);
      G.score += value;
      EW.sfx.shard(G.chain);
      G.floaters.push({ x: s.x, y: s.y - 0.3, text: "+" + value, t: 0.8, color: "#ffd76a" });
      for (let i = 0; i < 8; i++) G.particles.push({
        x: s.x, y: s.y, vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * 2,
        life: 0.45, max: 0.45, color: "#ffb347", size: 2.4 });
    }
  }
  for (const k of G.keys) {
    if (k.taken) continue;
    if (Math.hypot(k.cx + 0.5 - p.x, k.cy + 0.5 - p.y) < 0.55) {
      k.taken = true; G.keysHeld++; G.score += 250;
      EW.sfx.key();
      G.banner = G.keysHeld >= G.keysNeeded
        ? "ALL KEYS HELD — THE BELL GATE IS OPEN 🔔"
        : "KEY " + G.keysHeld + " / " + G.keysNeeded + " — find the rest";
      G.bannerT = 2.2;
      EW.updateGateState(G);
    }
  }
  for (const h of G.heartsOnFloor) {
    if (h.taken) continue;
    if (Math.hypot(h.cx + 0.5 - p.x, h.cy + 0.5 - p.y) < 0.55 && p.hearts < p.maxHearts) {
      h.taken = true; p.hearts++; G.banner = "+1 HEART"; G.bannerT = 1.4; EW.sfx.key();
    }
  }
  if (G.chainT > 0) { G.chainT -= dt; if (G.chainT <= 0) { G.chain = 1; G.chainStreak = 0; } }
};

EW.updateGateState = function updateBellGateState(G) {
  const bossDone = !G.boss || G.boss.hp <= 0;
  G.gateOpen = G.keysHeld >= G.keysNeeded && bossDone;
};

EW.damagePlayer = function damageKeeperBreaksChain(G, source) {
  const p = G.player;
  if (p.invulnT > 0 || G.mode !== "play") return;
  p.hearts--; p.invulnT = 1.3; G.shake = 0.55; G.hurtFlash = 0.5;
  if (G.relics.includes("chain") && !G.chainSaved) {
    G.chainSaved = true; G.banner = "CHAINKEEPER'S KNOT — CHAIN x" + G.chain + " SAVED";
  } else {
    if (G.chain > 1) G.banner = source + " — CHAIN BROKEN";
    G.chain = 1; G.chainStreak = 0; G.chainT = 0;
  }
  G.bannerT = 1.6;
  EW.sfx.hurt();
  for (let i = 0; i < 18; i++) G.particles.push({
    x: p.x, y: p.y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4,
    life: 0.5, max: 0.5, color: "#ff5a4e", size: 3 });
  if (p.hearts <= 0) EW.endRun(G, false, "The hunters took the last of your light.");
};
