// render-world.js — the foundry itself: textured brick walls, lantern glow,
// chalk trail, glowing Bell Gate, tide water, particles. Canvas 2D, no assets.
"use strict";

EW.VIEW = { x: 16, y: 108, w: 880, h: 596 };
EW.cellSize = function cellSizeForStage(G) {
  return Math.min(EW.VIEW.w / G.maze.cfg.w, EW.VIEW.h / G.maze.cfg.h);
};
EW.toScreen = function cellToScreen(G, x, y) {
  const cell = EW.cellSize(G);
  const ox = EW.VIEW.x + (EW.VIEW.w - cell * G.maze.cfg.w) / 2;
  const oy = EW.VIEW.y + (EW.VIEW.h - cell * G.maze.cfg.h) / 2;
  return { x: ox + x * cell, y: oy + y * cell, cell, ox, oy };
};

function hash2(x, y) { let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967296; }

EW.drawWorld = function drawFloodedFoundryMaze(ctx, G) {
  const maze = G.maze, cfg = maze.cfg, V = EW.VIEW;
  const cell = EW.cellSize(G);
  const ox = V.x + (V.w - cell * cfg.w) / 2, oy = V.y + (V.h - cell * cfg.h) / 2;
  ctx.save();
  ctx.fillStyle = "#0a0e14"; EW.roundRect(ctx, V.x - 4, V.y - 4, V.w + 8, V.h + 8, 12); ctx.fill();
  ctx.strokeStyle = "#6b5322"; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.rect(V.x, V.y, V.w, V.h); ctx.clip();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake * 16, (Math.random() - 0.5) * G.shake * 16);

  // Floor: stone flags, tide sheen, explored memory dimmed by fog.
  for (const c of maze.cells) {
    const vis = EW.cellVisibility(G, c);
    const x = ox + c.x * cell, y = oy + c.y * cell;
    ctx.fillStyle = (c.x + c.y) % 2 ? cfg.floor : cfg.floor2;
    ctx.fillRect(x, y, cell + 1, cell + 1);
    if (vis > 0.1) {
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      for (let i = 0; i < 3; i++) {
        const hx = x + hash2(c.x * 3 + i, c.y) * cell, hy = y + hash2(c.x, c.y * 3 + i) * cell;
        ctx.fillRect(hx, hy, 2.4, 2.4);
      }
      // animated tide edge creeping across low floors
      const wave = Math.sin(G.t * 1.6 + c.x * 0.7 + c.y * 1.1);
      if (wave > 0.55) { ctx.fillStyle = cfg.water + "aa";
        ctx.fillRect(x, y + cell * 0.78, cell, cell * 0.22); }
      if (c.chalked) {
        ctx.fillStyle = "rgba(255,243,196,0.85)";
        ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, Math.max(2, cell * 0.09), 0, 6.283); ctx.fill();
        ctx.strokeStyle = "rgba(255,243,196,0.35)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cell * 0.2, 0, 6.283); ctx.stroke();
      }
    }
    if (vis < 1) { ctx.fillStyle = "rgba(4,6,10," + (1 - vis) * 0.88 + ")";
      ctx.fillRect(x, y, cell + 1, cell + 1); }
  }

  // Flood row (Warden phase 3) burns across the whole foundry.
  if (G.floodRow >= 0 && G.floodT > 0) {
    const y = oy + G.floodRow * cell;
    ctx.fillStyle = "rgba(64,180,230," + (0.32 + 0.16 * Math.sin(G.t * 9)) + ")";
    ctx.fillRect(ox, y, cell * cfg.w, cell);
    ctx.fillStyle = "#dff6ff"; ctx.font = "bold 17px Georgia, serif"; ctx.textAlign = "left";
    ctx.fillText("🌊 FLOOD ROW", ox + 10, y + cell * 0.66);
  }

  EW.drawPickupsAndGate(ctx, G, ox, oy, cell);
  EW.drawWalls(ctx, G, ox, oy, cell);

  // Hunters, Warden, keeper — only where the lantern or memory reaches.
  for (const h of G.hunters) {
    const c = maze.at(Math.floor(h.x), Math.floor(h.y));
    if (c && EW.cellVisibility(G, c) > 0.12) {
      const s = EW.toScreen(G, h.x, h.y);
      EW.drawHunter(ctx, G, h, s.x, s.y, cell);
    }
  }
  if (G.boss && G.boss.hp > 0) {
    const s = EW.toScreen(G, G.boss.x, G.boss.y);
    EW.drawWarden(ctx, G, s.x, s.y, cell);
  }
  EW.drawKeeper(ctx, G, cell);

  // Particles and floating score text.
  for (const pt of G.particles) {
    const s = EW.toScreen(G, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, pt.size, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = "bold 19px Georgia, serif"; ctx.textAlign = "center";
  for (const f of G.floaters) {
    const s = EW.toScreen(G, f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.t * 1.6);
    ctx.fillStyle = f.color; ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.lineWidth = 3;
    ctx.strokeText(f.text, s.x, s.y); ctx.fillText(f.text, s.x, s.y);
  }
  ctx.globalAlpha = 1;

  if (G.flareFlash) {
    const s = EW.toScreen(G, G.flareFlash.x, G.flareFlash.y);
    const grad = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, cell * 3.6);
    grad.addColorStop(0, "rgba(255,240,190,0.5)"); grad.addColorStop(1, "rgba(255,200,80,0)");
    ctx.fillStyle = grad; ctx.fillRect(V.x, V.y, V.w, V.h);
  }

  // Lantern glow + vignette: the heart of the look. Flickers at dead ends.
  const ps = EW.toScreen(G, G.player.x, G.player.y);
  const flick = G.flickerT > 0 ? 0.72 + Math.random() * 0.4 : 1 + Math.sin(G.t * 7) * 0.025;
  const glowR = cell * G.player.light * flick;
  const glow = ctx.createRadialGradient(ps.x, ps.y, cell * 0.4, ps.x, ps.y, glowR * 1.55);
  glow.addColorStop(0, "rgba(255,190,90,0.20)");
  glow.addColorStop(0.55, "rgba(255,160,60,0.07)");
  glow.addColorStop(1, "rgba(2,4,8,0.62)");
  ctx.fillStyle = glow; ctx.fillRect(V.x, V.y, V.w, V.h);

  if (G.deadEndT > 0) {
    ctx.save(); ctx.translate(ps.x, ps.y - cell * 0.95); ctx.rotate(-0.04);
    ctx.font = "bold 25px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,243,196,0.95)"; ctx.strokeStyle = "rgba(0,0,0,0.75)"; ctx.lineWidth = 4;
    ctx.strokeText("✎ DEAD END", 0, 0); ctx.fillText("✎ DEAD END", 0, 0);
    ctx.restore();
  }
  if (G.hurtFlash > 0) {
    ctx.fillStyle = "rgba(255,46,60," + G.hurtFlash * 0.4 + ")";
    ctx.fillRect(V.x, V.y, V.w, V.h);
  }
  ctx.restore();
};

EW.drawWalls = function drawTexturedBrickWalls(ctx, G, ox, oy, cell) {
  const maze = G.maze, cfg = maze.cfg;
  ctx.lineCap = "square";
  for (const c of maze.cells) {
    const vis = EW.cellVisibility(G, c);
    if (vis <= 0.05) continue;
    const x = ox + c.x * cell, y = oy + c.y * cell;
    const segs = [];
    if (c.walls.n) segs.push([x, y, x + cell, y, "n"]);
    if (c.walls.w) segs.push([x, y, x, y + cell, "w"]);
    if (c.x === cfg.w - 1 && c.walls.e) segs.push([x + cell, y, x + cell, y + cell, "e"]);
    if (c.y === cfg.h - 1 && c.walls.s) segs.push([x, y + cell, x + cell, y + cell, "s"]);
    for (const [x1, y1, x2, y2] of segs) {
      ctx.globalAlpha = 0.25 + vis * 0.75;
      ctx.strokeStyle = cfg.wall; ctx.lineWidth = Math.max(5, cell * 0.24);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = cfg.wallTop; ctx.lineWidth = Math.max(2, cell * 0.09);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      // brick joints + rivets, placed by hash so they never shimmer
      ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1.4;
      for (let i = 1; i < 3; i++) {
        const bx = x1 + (x2 - x1) * i / 3, by = y1 + (y2 - y1) * i / 3;
        const horiz = y1 === y2;
        ctx.beginPath();
        ctx.moveTo(bx + (horiz ? 0 : -cell * 0.1), by + (horiz ? -cell * 0.1 : 0));
        ctx.lineTo(bx + (horiz ? 0 : cell * 0.1), by + (horiz ? cell * 0.1 : 0));
        ctx.stroke();
      }
      if (hash2(c.x * 7, c.y * 11) > 0.72) {
        ctx.fillStyle = cfg.accent; ctx.globalAlpha = (0.25 + vis * 0.75) * 0.8;
        ctx.beginPath(); ctx.arc((x1 + x2) / 2, (y1 + y2) / 2, 2.2, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  // Cracked walls glow with fracture lines: a shortcut begging to be broken.
  ctx.strokeStyle = "#ffd76a"; ctx.lineWidth = 2.2;
  for (const key of maze.cracked) {
    const [a, b] = key.split("|").map(s => s.split(",").map(Number));
    const nearCell = maze.at(a[0], a[1]);
    if (!nearCell || EW.cellVisibility(G, nearCell) < 0.3) continue;
    const mx = ox + (a[0] + b[0]) / 2 * cell + cell / 2;
    const my = oy + (a[1] + b[1]) / 2 * cell + cell / 2;
    const horizWall = a[1] !== b[1];
    ctx.save(); ctx.translate(mx, my); if (!horizWall) ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-cell * 0.42, 0); ctx.lineTo(-cell * 0.15, -cell * 0.12);
    ctx.lineTo(cell * 0.05, cell * 0.1); ctx.lineTo(cell * 0.42, -cell * 0.05);
    ctx.stroke();
    ctx.fillStyle = "#ffd76a"; ctx.font = "bold 13px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("E", 0, -cell * 0.2);
    ctx.restore();
  }
  // One-way tide gates: brass arrows you can only swim with.
  for (const gate of maze.gates.values()) {
    const gateCell = maze.at(gate.fromX, gate.fromY);
    if (!gateCell || EW.cellVisibility(G, gateCell) < 0.3) continue;
    const mx = ox + (gate.fromX + gate.toX) / 2 * cell + cell / 2;
    const my = oy + (gate.fromY + gate.toY) / 2 * cell + cell / 2;
    const ang = Math.atan2(gate.toY - gate.fromY, gate.toX - gate.fromX);
    ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
    ctx.fillStyle = "rgba(95,212,230,0.9)";
    ctx.beginPath(); ctx.moveTo(cell * 0.3, 0); ctx.lineTo(-cell * 0.18, -cell * 0.24);
    ctx.lineTo(-cell * 0.18, cell * 0.24); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Slammed gates (Warden phase 2+): iron bars across the passage.
  if (G.slammed) for (const key of G.slammed.keys()) {
    const [a, b] = key.split("|").map(s => s.split(",").map(Number));
    const mx = ox + (a[0] + b[0]) / 2 * cell + cell / 2;
    const my = oy + (a[1] + b[1]) / 2 * cell + cell / 2;
    ctx.save(); ctx.translate(mx, my);
    if (a[0] !== b[0]) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = "#39424f";
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * cell * 0.18 - 2.4, -cell * 0.3, 4.8, cell * 0.6);
    ctx.fillStyle = "#ff5a4e"; ctx.font = "bold 14px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("SLAMMED", 0, -cell * 0.38);
    ctx.restore();
  }
};

EW.drawPickupsAndGate = function drawShardsKeysAndBellGate(ctx, G, ox, oy, cell) {
  const maze = G.maze;
  for (const s of maze.shards) {
    if (s.taken) continue;
    const c = maze.at(Math.floor(s.x), Math.floor(s.y));
    if (!c || EW.cellVisibility(G, c) < 0.3) continue;
    const x = ox + s.x * cell, y = oy + s.y * cell + Math.sin(G.t * 3 + s.phase) * 2.4;
    ctx.save(); ctx.translate(x, y); ctx.rotate(G.t * 1.8 + s.phase);
    ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 10; ctx.fillStyle = "#ffd76a";
    const r = Math.max(4.5, cell * 0.16);
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.62, 0); ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.62, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const k of G.keys) {
    if (k.taken) continue;
    const c = maze.at(k.cx, k.cy);
    if (!c || EW.cellVisibility(G, c) < 0.2) continue;
    const x = ox + (k.cx + 0.5) * cell, y = oy + (k.cy + 0.5) * cell + Math.sin(G.t * 2.6) * 3;
    ctx.save(); ctx.translate(x, y);
    ctx.shadowColor = "#ffd76a"; ctx.shadowBlur = 18;
    ctx.strokeStyle = "#ffd76a"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-cell * 0.14, 0, cell * 0.17, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cell * 0.34, 0);
    ctx.moveTo(cell * 0.24, 0); ctx.lineTo(cell * 0.24, cell * 0.16);
    ctx.moveTo(cell * 0.34, 0); ctx.lineTo(cell * 0.34, cell * 0.2); ctx.stroke();
    ctx.restore();
  }
  for (const h of G.heartsOnFloor) {
    if (h.taken) continue;
    const x = ox + (h.cx + 0.5) * cell, y = oy + (h.cy + 0.5) * cell;
    ctx.fillStyle = "#ff5a7a"; ctx.font = Math.round(cell * 0.62) + "px Georgia, serif";
    ctx.textAlign = "center"; ctx.fillText("♥", x, y + cell * 0.22);
  }
  // THE BELL GATE — the way out, beacon-pulsing so it is always worth finding.
  const ex = maze.exit, x = ox + (ex.x + 0.5) * cell, y = oy + (ex.y + 0.5) * cell;
  const seen = EW.cellVisibility(G, ex) > 0.12 || G.gateOpen;
  const pulse = 1 + 0.16 * Math.sin(G.t * 4.4);
  ctx.save(); ctx.translate(x, y);
  ctx.globalAlpha = seen ? 1 : 0.35;
  const beam = ctx.createRadialGradient(0, 0, 2, 0, 0, cell * 1.5 * pulse);
  beam.addColorStop(0, G.gateOpen ? "rgba(109,255,168,0.55)" : "rgba(255,207,92,0.45)");
  beam.addColorStop(1, "rgba(255,207,92,0)");
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.arc(0, 0, cell * 1.5 * pulse, 0, 6.283); ctx.fill();
  ctx.shadowColor = G.gateOpen ? "#6dffa8" : "#ffcf5c"; ctx.shadowBlur = 20;
  ctx.strokeStyle = G.gateOpen ? "#6dffa8" : "#ffcf5c"; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.arc(0, cell * 0.3, cell * 0.42, Math.PI, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-cell * 0.42, cell * 0.3); ctx.lineTo(-cell * 0.42, cell * 0.48);
  ctx.moveTo(cell * 0.42, cell * 0.3); ctx.lineTo(cell * 0.42, cell * 0.48); ctx.stroke();
  ctx.fillStyle = G.gateOpen ? "#d8ffe9" : "#ffe9a8";
  ctx.font = Math.round(cell * 0.66) + "px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("🔔", 0, cell * 0.26);
  ctx.font = "bold " + Math.max(12, Math.round(cell * 0.34)) + "px Georgia, serif";
  ctx.fillStyle = G.gateOpen ? "#6dffa8" : "#ffcf5c";
  ctx.fillText(G.gateOpen ? "EXIT OPEN" : "EXIT 🔒 " + G.keysHeld + "/" + G.keysNeeded, 0, -cell * 0.52);
  ctx.restore();
};

EW.drawKeeper = function drawLanternKeeper(ctx, G, cell) {
  const p = G.player, s = EW.toScreen(G, p.x, p.y);
  const r = cell * 0.42;
  ctx.save(); ctx.translate(s.x, s.y);
  if (p.invulnT > 0 && Math.floor(G.t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  // cloak
  ctx.shadowColor = "rgba(255,180,80,0.8)"; ctx.shadowBlur = 16;
  ctx.fillStyle = "#2f7d9f";
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.15);
  ctx.quadraticCurveTo(r * 1.05, -r * 0.2, r * 0.8, r * 1.05);
  ctx.quadraticCurveTo(0, r * 1.3, -r * 0.8, r * 1.05);
  ctx.quadraticCurveTo(-r * 1.05, -r * 0.2, 0, -r * 1.15);
  ctx.fill();
  ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#ff8a5c";
  ctx.beginPath(); ctx.ellipse(0, -r * 0.08, r * 0.52, r * 0.2, 0, 0, 6.283); ctx.fill();
  // hood + face shadow
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#f2c894";
  ctx.beginPath(); ctx.arc(0, -r * 0.52, r * 0.44, 0, 6.283); ctx.fill();
  ctx.fillStyle = "#1d3648";
  ctx.beginPath(); ctx.arc(0, -r * 0.72, r * 0.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  // the lantern, held toward facing
  const lx = Math.cos(p.face) * r * 1.05, ly = Math.sin(p.face) * r * 0.7 + r * 0.18;
  ctx.strokeStyle = "#8a5a12"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(r * 0.4, r * 0.25); ctx.lineTo(lx, ly - r * 0.3); ctx.stroke();
  const flame = 1 + Math.sin(G.t * 11) * 0.16;
  ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 22;
  ctx.fillStyle = "#ffd76a";
  EW.roundRect(ctx, lx - r * 0.3, ly - r * 0.34 * flame, r * 0.6, r * 0.72 * flame, 4); ctx.fill();
  ctx.strokeStyle = "#5e430e"; ctx.lineWidth = 2; ctx.stroke();
  ctx.shadowBlur = 0; ctx.fillStyle = "#fff6d8";
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.16 * flame, 0, 6.283); ctx.fill();
  ctx.restore();
};
