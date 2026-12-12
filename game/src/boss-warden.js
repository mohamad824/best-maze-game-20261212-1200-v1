// boss-warden.js — THE WARDEN OF THE BELL, a named three-phase final boss.
// Phase 1 patrols and summons Silt Hounds. Phase 2 chases and slams gates shut.
// Phase 3 floods whole rows of the foundry and enrages. Flares wound it.
"use strict";

EW.spawnWarden = function spawnWardenOfTheBell(G) {
  const exit = G.maze.exit;
  G.boss = { name: "THE WARDEN OF THE BELL", x: exit.x + 0.5, y: Math.max(0.5, exit.y - 1.5),
             hp: 100, maxHp: 100, phase: 1, path: [], repathT: 0, summonT: 9,
             slamT: 6, floodT: 7, face: Math.PI / 2, wobble: 0, hitT: 0 };
  G.slammed = new Map();       // edgeKey -> seconds remaining
  G.floodRow = -1; G.floodT = 0;
};

EW.damageWarden = function damageWardenWithFlare(G, amount) {
  const b = G.boss;
  if (!b || b.hp <= 0) return;
  b.hp = Math.max(0, b.hp - amount);
  b.hitT = 0.35; G.shake = Math.max(G.shake, 0.3);
  G.score += 150;
  G.floaters.push({ x: b.x, y: b.y - 0.8, text: "WARDEN -" + amount, t: 1.1, color: "#ff8fa3" });
  EW.advanceWardenPhase(G);
  if (b.hp <= 0) {
    G.score += 2000;
    G.banner = "THE WARDEN FALLS — THE BELL GATE STANDS OPEN 🔔"; G.bannerT = 3;
    G.slammed.clear(); G.floodRow = -1;
    EW.sfx.bell(); EW.sfx.victory();
    for (let i = 0; i < 70; i++) G.particles.push({
      x: b.x, y: b.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6,
      life: 1.1, max: 1.1, color: i % 2 ? "#ffcf5c" : "#ff8fa3", size: 3.4 });
    EW.updateGateState(G);
  }
};

EW.advanceWardenPhase = function advanceWardenPhase(G) {
  const b = G.boss;
  const next = b.hp <= 33 ? 3 : b.hp <= 66 ? 2 : 1;
  if (next > b.phase) {
    b.phase = next;
    G.banner = next === 2 ? "PHASE 2 — THE WARDEN SLAMS THE GATES"
                          : "PHASE 3 — THE TIDE TAKES THE FOUNDRY";
    G.bannerT = 2.6; G.shake = 0.6;
    EW.sfx.phase();
    EW.spawnHunter(G, Math.floor(b.x), Math.floor(b.y), true);
  }
};

EW.updateWarden = function updateWardenPhases(G, dt) {
  const b = G.boss;
  if (!b || b.hp <= 0) return;
  const p = G.player;
  b.wobble += dt * 4; b.hitT = Math.max(0, b.hitT - dt);

  // Slammed gates reopen after a while — no soft-locks, ever.
  for (const [key, t] of G.slammed) {
    if (t - dt <= 0) G.slammed.delete(key); else G.slammed.set(key, t - dt);
  }
  if (G.floodT > 0) {
    G.floodT -= dt;
    if (Math.floor(p.y) === G.floodRow && p.invulnT <= 0) {
      EW.damagePlayer(G, "THE FLOOD ROW TOOK YOU");
    }
    if (G.floodT <= 0) G.floodRow = -1;
  }

  b.summonT -= dt;
  if (b.summonT <= 0 && G.hunters.length < 6) {
    b.summonT = b.phase === 3 ? 8 : 12;
    EW.spawnHunter(G, Math.floor(b.x), Math.floor(b.y), true);
    G.banner = "THE WARDEN TOLLS — A HUNTER ANSWERS"; G.bannerT = 1.6;
    EW.sfx.bell();
  }
  if (b.phase >= 2) {
    b.slamT -= dt;
    if (b.slamT <= 0) {
      b.slamT = 7;
      // Slam a passage near the keeper shut for 6 seconds: reroute or wait.
      const cx = Math.floor(p.x), cy = Math.floor(p.y);
      const options = [];
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const c = G.maze.at(cx + dx, cy + dy);
        if (c) options.push(EW.edgeKey(cx, cy, cx + dx, cy + dy));
      }
      if (options.length) {
        G.slammed.set(options[(Math.random() * options.length) | 0], 6);
        G.banner = "A GATE SLAMS SHUT NEAR YOU — REROUTE!"; G.bannerT = 1.6;
        G.shake = Math.max(G.shake, 0.35); EW.sfx.crack();
      }
    }
  }
  if (b.phase >= 3) {
    b.floodT -= dt;
    if (b.floodT <= 0) {
      b.floodT = 9; G.floodRow = Math.floor(p.y); G.floodT = 2.6;
      G.banner = "FLOOD ROW — GET OUT OF THIS ROW!"; G.bannerT = 1.8;
      EW.sfx.flare();
    }
  }

  // Movement: patrol near the gate in phase 1, hunt the keeper after.
  b.repathT -= dt;
  const target = b.phase === 1 && Math.hypot(b.x - p.x, b.y - p.y) > 6
    ? { x: G.maze.exit.x, y: Math.max(0, G.maze.exit.y - 1) }
    : { x: Math.floor(p.x), y: Math.floor(p.y) };
  if (b.repathT <= 0) {
    b.repathT = 0.5;
    b.path = EW.pathfindCells(G.maze, Math.floor(b.x), Math.floor(b.y), target.x, target.y, G.slammed);
  }
  const speed = [0, 1.55, 2.15, 2.75][b.phase];
  let tx = target.x + 0.5, ty = target.y + 0.5;
  if (b.path.length) { tx = b.path[0].x + 0.5; ty = b.path[0].y + 0.5;
    if (Math.hypot(tx - b.x, ty - b.y) < 0.14) b.path.shift(); }
  const d = Math.hypot(tx - b.x, ty - b.y);
  if (d > 0.05) {
    b.face = Math.atan2(ty - b.y, tx - b.x);
    EW.moveEntity(G, b, (tx - b.x) / d * speed * dt, (ty - b.y) / d * speed * dt, 0.34);
  }
  if (Math.hypot(b.x - p.x, b.y - p.y) < 0.72) {
    EW.damagePlayer(G, "THE WARDEN'S TOLL STRUCK YOU");
  }
};

// A vast cracked bell on iron legs, clapper swinging, phase ring burning.
EW.drawWarden = function drawWardenOfTheBell(ctx, G, sx, sy, cell) {
  const b = G.boss;
  if (!b || b.hp <= 0) return;
  const r = cell * 0.62;
  ctx.save(); ctx.translate(sx, sy + Math.sin(b.wobble) * 2);
  ctx.shadowColor = b.phase === 3 ? "#ff2e63" : "#ffcf5c"; ctx.shadowBlur = 26;
  // iron legs
  ctx.strokeStyle = "#241a1e"; ctx.lineWidth = Math.max(4, cell * 0.14); ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * r * 0.55, r * 0.55);
    ctx.lineTo(s * r * 0.95, r * 1.25); ctx.stroke();
  }
  // bell body
  const grad = ctx.createLinearGradient(0, -r * 1.25, 0, r * 0.8);
  grad.addColorStop(0, b.hitT > 0 ? "#ffe9a8" : "#8a6a2f");
  grad.addColorStop(0.55, "#c9a24a"); grad.addColorStop(1, "#6e5222");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.32, -r * 1.2);
  ctx.quadraticCurveTo(-r * 0.95, -r * 0.4, -r * 1.02, r * 0.55);
  ctx.quadraticCurveTo(0, r * 0.85, r * 1.02, r * 0.55);
  ctx.quadraticCurveTo(r * 0.95, -r * 0.4, r * 0.32, -r * 1.2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#3d2c10"; ctx.lineWidth = 2.4; ctx.stroke();
  // crown + clapper
  ctx.fillStyle = "#3d2c10";
  ctx.beginPath(); ctx.arc(0, -r * 1.32, r * 0.2, 0, 6.283); ctx.fill();
  const swing = Math.sin(b.wobble * 1.6) * r * 0.34;
  ctx.strokeStyle = "#2b1f0c"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, r * 0.35); ctx.lineTo(swing, r * 0.95); ctx.stroke();
  ctx.fillStyle = "#241a08";
  ctx.beginPath(); ctx.arc(swing, r * 1.02, r * 0.2, 0, 6.283); ctx.fill();
  // burning eyes + phase ring
  ctx.shadowBlur = 16; ctx.shadowColor = "#ff2e63"; ctx.fillStyle = "#ffdf6b";
  ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.42, r * 0.11, 0, 6.283);
  ctx.arc(r * 0.34, -r * 0.42, r * 0.11, 0, 6.283); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = ["", "#ffcf5c", "#ff8a5c", "#ff2e63"][b.phase]; ctx.lineWidth = 3.4;
  ctx.setLineDash([10, 7]); ctx.lineDashOffset = -G.t * 26;
  ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 1.34, 0, 6.283); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
};
