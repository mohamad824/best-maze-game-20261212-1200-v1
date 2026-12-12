// fog-and-map.js — lantern fog of war, and the minimap that fills as you go.
"use strict";

// Mark cells explored around a point: this is what fills the minimap.
EW.revealAround = function fillMinimapAsExplored(G, cx, cy, radius) {
  const maze = G.maze;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      const c = maze.at(x, y);
      if (c && Math.hypot(x - cx, y - cy) <= radius + 0.4) c.explored = true;
    }
  }
};

EW.cellVisibility = function cellVisibility(G, cell) {
  const p = G.player;
  const d = Math.hypot(cell.x + 0.5 - p.x, cell.y + 0.5 - p.y);
  if (d <= p.light) return 1;                    // inside the lantern glow
  if (cell.explored) return 0.64;                // remembered, dimmed
  return 0.14;                                   // unknown: a silhouette at best
};

// The labelled minimap panel: explored corridors fill in, exit appears once
// found (or once every key is held), hunters show only inside lantern range.
EW.drawMinimap = function drawFillingMinimap(ctx, G, px, py, pw) {
  const maze = G.maze, cfg = maze.cfg;
  const titleH = 30, ph = titleH + pw * cfg.h / cfg.w + 8;
  ctx.save();
  ctx.fillStyle = "rgba(10,14,20,0.92)";
  ctx.strokeStyle = "#6b5322"; ctx.lineWidth = 2;
  EW.roundRect(ctx, px, py, pw, ph, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffcf5c"; ctx.font = "bold 19px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("MINIMAP — fills as you explore", px + 12, py + 22);

  const cw = (pw - 16) / cfg.w, ch = cw;
  const ox = px + 8, oy = py + titleH;
  for (const c of maze.cells) {
    const x = ox + c.x * cw, y = oy + c.y * ch;
    ctx.fillStyle = c.explored ? "#243447" : "#0d1219";
    ctx.fillRect(x, y, cw, ch);
    if (!c.explored) continue;
    if (c.chalked) { ctx.fillStyle = "rgba(255,240,200,0.75)";
      ctx.beginPath(); ctx.arc(x + cw / 2, y + ch / 2, Math.max(1.6, cw * 0.14), 0, 6.283); ctx.fill(); }
    ctx.strokeStyle = "#8fb7c9"; ctx.lineWidth = Math.max(1.4, cw * 0.16);
    ctx.beginPath();
    if (c.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + cw, y); }
    if (c.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + ch); }
    if (c.walls.e) { ctx.moveTo(x + cw, y); ctx.lineTo(x + cw, y + ch); }
    if (c.walls.s) { ctx.moveTo(x, y + ch); ctx.lineTo(x + cw, y + ch); }
    ctx.stroke();
  }
  // Keys you have seen, exit once found or unlocked.
  for (const k of G.keys) {
    if (k.taken || !maze.at(k.cx, k.cy).explored) continue;
    ctx.fillStyle = "#ffd76a"; ctx.font = "bold " + Math.max(11, cw) + "px Georgia, serif";
    ctx.textAlign = "center"; ctx.fillText("🔑", ox + (k.cx + 0.5) * cw, oy + (k.cy + 0.72) * ch);
  }
  const exitSeen = maze.exit.explored || G.keysHeld >= G.keysNeeded;
  if (exitSeen) {
    const ex = ox + (maze.exit.x + 0.5) * cw, ey = oy + (maze.exit.y + 0.5) * ch;
    const pulse = 1 + 0.25 * Math.sin(G.t * 5);
    ctx.fillStyle = G.gateOpen ? "#6dffa8" : "#ffcf5c";
    ctx.beginPath(); ctx.arc(ex, ey, cw * 0.42 * pulse, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#14100a"; ctx.font = "bold " + Math.max(11, cw * 0.9) + "px Georgia, serif";
    ctx.textAlign = "center"; ctx.fillText("🔔", ex, ey + cw * 0.34);
  }
  for (const h of G.hunters) {
    if (Math.hypot(h.x - G.player.x, h.y - G.player.y) > G.player.light + 1) continue;
    ctx.fillStyle = "#ff5a4e";
    ctx.beginPath(); ctx.arc(ox + h.x * cw, oy + h.y * ch, Math.max(2.4, cw * 0.22), 0, 6.283); ctx.fill();
  }
  if (G.boss && G.boss.hp > 0) {
    ctx.fillStyle = "#ff2e63";
    ctx.beginPath(); ctx.arc(ox + G.boss.x * cw, oy + G.boss.y * ch, Math.max(3.4, cw * 0.34), 0, 6.283); ctx.fill();
  }
  // Player arrow.
  const p = G.player, ax = ox + p.x * cw, ay = oy + p.y * ch;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(p.face);
  ctx.fillStyle = "#fff3c4"; ctx.strokeStyle = "#8a5a12"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cw * 0.5, 0); ctx.lineTo(-cw * 0.34, -cw * 0.3);
  ctx.lineTo(-cw * 0.34, cw * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  return ph;
};

EW.roundRect = function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
