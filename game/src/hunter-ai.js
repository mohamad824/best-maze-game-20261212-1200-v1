// hunter-ai.js — the named hunter roster. Each pathfinds through the maze
// toward the keeper (BFS), each with its own temperament and silhouette.
"use strict";

EW.HUNTER_TYPES = [
  { id: "hound",  name: "Silt Hound",   color: "#ff8a5c", speed: 2.55, blurb: "fast, relentless, smells chalk" },
  { id: "wraith", name: "Bell Wraith",  color: "#bfe9ff", speed: 2.05, blurb: "drifts through dim corridors" },
  { id: "spider", name: "Gear Spider",  color: "#c792ff", speed: 2.9, blurb: "pauses… then lunges" },
];

EW.spawnHunter = function spawnHunter(G, cx, cy, ambush) {
  const type = EW.HUNTER_TYPES[G.hunters.length % EW.HUNTER_TYPES.length];
  G.hunters.push({ type, x: cx + 0.5, y: cy + 0.5, path: [], repathT: Math.random() * 0.3,
                   stunT: ambush ? 0.8 : 0, burstT: Math.random() * 2, face: 0, wobble: Math.random() * 6.28 });
};

EW.placeHunters = function placeStageHunters(G) {
  G.hunters = [];
  const { cfg, dist } = G.maze;
  const far = G.maze.cells.filter(c => dist[c.y * cfg.w + c.x] > cfg.w * 0.55)
                          .sort((a, b) => dist[b.y * cfg.w + b.x] - dist[a.y * cfg.w + a.x]);
  for (let i = 0; i < G.maze.cfg.hunters && far.length; i++) {
    const c = far[Math.min(far.length - 1, i * 7 + 2)];
    EW.spawnHunter(G, c.x, c.y, false);
  }
};

EW.updateHunters = function updateHuntersPathfinding(G, dt) {
  const p = G.player;
  const quiet = G.relics.includes("quiet") ? 0.82 : 1;
  for (const h of G.hunters) {
    h.wobble += dt * 6;
    if (h.stunT > 0) { h.stunT -= dt; continue; }
    h.repathT -= dt;
    if (h.repathT <= 0) {
      h.repathT = 0.45;
      h.path = EW.pathfindCells(G.maze, Math.floor(h.x), Math.floor(h.y),
                                Math.floor(p.x), Math.floor(p.y), G.slammed);
    }
    let speed = h.type.speed * quiet * (1 + G.stage * 0.05);
    if (h.type.id === "spider") {           // pause… then lunge
      h.burstT += dt;
      speed *= (h.burstT % 2.4) < 0.9 ? 0.25 : 1.22;
    }
    if (h.type.id === "wraith" && Math.hypot(h.x - p.x, h.y - p.y) < p.light * 0.7) {
      speed *= 0.72;                        // lantern light slows the wraith
    }
    let tx = p.x, ty = p.y;
    if (h.path.length) { tx = h.path[0].x + 0.5; ty = h.path[0].y + 0.5;
      if (Math.hypot(tx - h.x, ty - h.y) < 0.12) h.path.shift(); }
    const d = Math.hypot(tx - h.x, ty - h.y);
    if (d > 0.03) {
      h.face = Math.atan2(ty - h.y, tx - h.x);
      EW.moveEntity(G, h, (tx - h.x) / d * speed * dt, (ty - h.y) / d * speed * dt, 0.26);
    }
    if (Math.hypot(h.x - p.x, h.y - p.y) < 0.52) {
      EW.damagePlayer(G, h.type.name.toUpperCase() + " CAUGHT YOU");
      h.stunT = 1.0;                        // it recoils after the bite
    }
  }
};

// Distinct silhouettes, readable at a glance: hound, wraith, spider.
EW.drawHunter = function drawHunterSilhouette(ctx, G, h, sx, sy, cell) {
  const r = cell * 0.34;
  ctx.save(); ctx.translate(sx, sy + Math.sin(h.wobble) * 2);
  if (h.stunT > 0) { ctx.globalAlpha = 0.55; }
  ctx.shadowColor = h.type.color; ctx.shadowBlur = 14;
  if (h.type.id === "hound") {
    ctx.rotate(h.face);
    ctx.fillStyle = "#3a2418";
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.72, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = h.type.color;
    ctx.beginPath(); ctx.arc(r * 1.15, 0, r * 0.52, 0, 6.283); ctx.fill();      // head
    ctx.beginPath(); ctx.moveTo(r * 0.95, -r * 0.5); ctx.lineTo(r * 0.7, -r * 1.05);
    ctx.lineTo(r * 1.3, -r * 0.55); ctx.closePath(); ctx.fill();               // ear
    ctx.strokeStyle = h.type.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-r * 1.2, 0);
    ctx.quadraticCurveTo(-r * 1.9, -r * 0.7, -r * 2.1, -r * 0.1); ctx.stroke(); // tail
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(r * 1.3, -r * 0.16, 2.6, 0, 6.283); ctx.fill();
  } else if (h.type.id === "wraith") {
    const sway = Math.sin(h.wobble * 0.7) * 3;
    ctx.fillStyle = "rgba(191,233,255,0.88)";
    ctx.beginPath();
    ctx.arc(sway, -r * 0.25, r * 0.85, Math.PI, 0);
    ctx.lineTo(r * 0.85 + sway, r * 0.9);
    for (let i = 0; i < 4; i++) ctx.lineTo(sway + r * (0.45 - i * 0.42), r * (0.55 + (i % 2) * 0.4));
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#10222e";
    ctx.beginPath(); ctx.arc(sway - r * 0.3, -r * 0.3, r * 0.16, 0, 6.283);
    ctx.arc(sway + r * 0.3, -r * 0.3, r * 0.16, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath(); ctx.arc(sway, r * 0.35, r * 0.2, 0, 6.283); ctx.fill();    // its little bell
  } else {
    ctx.strokeStyle = h.type.color; ctx.lineWidth = 3; ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1, k = i % 4;
      const lift = Math.sin(h.wobble + i * 1.7) * r * 0.22;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(side * r * 0.9, (k - 1.5) * r * 0.55 + lift);
      ctx.lineTo(side * r * 1.45, (k - 1.5) * r * 0.95 + lift); ctx.stroke();
    }
    ctx.fillStyle = "#2a1c3d";
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, 6.283); ctx.fill();
    ctx.strokeStyle = h.type.color; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = "#ff5a4e";
    for (const [ex, ey] of [[-0.28,-0.2],[0.28,-0.2],[0,0.08]]) {
      ctx.beginPath(); ctx.arc(ex * r, ey * r, 2.8, 0, 6.283); ctx.fill();
    }
    // gear teeth on its back
    ctx.strokeStyle = "#e8d9ff"; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + h.wobble * 0.15;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4);
      ctx.lineTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); ctx.stroke();
    }
  }
  if (h.stunT > 0) {
    ctx.shadowBlur = 0; ctx.fillStyle = "#ffd76a";
    ctx.font = "bold " + Math.round(cell * 0.5) + "px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("✦ ✦", 0, -r * 1.5);
  }
  ctx.restore();
};
