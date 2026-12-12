// tools-and-relics.js — the tools that change your route, and the relic draft
// between stages: flare, chalk trail, dash, cracked walls, 14 named relics.
"use strict";

EW.RELIC_POOL = [
  { id: "lantern",  name: "Widewick Lantern",   icon: "◉", text: "+1.2 lantern light radius. See the dead end coming." },
  { id: "heart",    name: "Second Heartwick",   icon: "♥", text: "+1 max heart, and heal 1 now." },
  { id: "dash",     name: "Gale Soles",         icon: "»", text: "Dash recharges 45% faster." },
  { id: "magnet",   name: "Ember Magnet",       icon: "◎", text: "Shards drift to you from 2 cells away." },
  { id: "quiet",    name: "Muffled Boots",      icon: "≈", text: "Hunters move 18% slower. They lose your echo." },
  { id: "flares",   name: "Flare Bandolier",    icon: "✦", text: "+3 flare charges now and each stage." },
  { id: "chalk",    name: "Everchalk",          icon: "✎", text: "Chalk marks also reveal the minimap around them." },
  { id: "chain",    name: "Chainkeeper's Knot", icon: "∞", text: "CHAIN survives one hit per stage." },
  { id: "tide",     name: "Tideglass",          icon: "◐", text: "+25 seconds on every stage timer." },
  { id: "greed",    name: "Gilded Wick",        icon: "◆", text: "Shards are worth double score." },
  { id: "wall",     name: "Mason's Mercy",      icon: "▦", text: "Breaking cracked walls costs no time." },
  { id: "speed",    name: "Keeper's Stride",    icon: "➤", text: "+12% movement speed." },
  { id: "stun",     name: "Blinding Salt",      icon: "✺", text: "Flares stun hunters twice as long." },
  { id: "map",      name: "Cartographer's Eye", icon: "▤", text: "Minimap reveals a wider ring as you walk." },
];

EW.applyRelic = function applyChosenRelic(G, relic) {
  G.relics.push(relic.id);
  const p = G.player;
  if (relic.id === "heart") { p.maxHearts++; p.hearts = Math.min(p.maxHearts, p.hearts + 1); }
  if (relic.id === "flares") p.flares += 3;
  if (relic.id === "lantern") p.light += 1.2;
  if (relic.id === "speed") p.speed *= 1.12;
  G.banner = "RELIC — " + relic.name; G.bannerT = 2.4;
  EW.sfx.draft();
};

EW.offerRelicDraft = function offerThreeRelics(G) {
  const owned = new Set(G.relics);
  const pool = EW.RELIC_POOL.filter(r => !owned.has(r.id) || r.id === "flares" || r.id === "heart");
  const picks = [];
  const rng = EW.makeRng(G.seed + G.stage * 977 + G.score);
  while (picks.length < 3 && pool.length) {
    picks.push(pool.splice((rng() * pool.length) | 0, 1)[0]);
  }
  G.draft = picks; G.mode = "draft";
};

// Flare: click anywhere — reveals the map there, stuns hunters, wounds the Warden.
EW.fireFlare = function fireFlareAtCell(G, cx, cy) {
  const p = G.player;
  if (p.flares <= 0) { G.banner = "NO FLARES LEFT"; G.bannerT = 1.2; return; }
  p.flares--;
  EW.sfx.flare();
  EW.revealAround(G, cx, cy, 3);
  const stun = G.relics.includes("stun") ? 6 : 3;
  for (const h of G.hunters) {
    if (Math.hypot(h.x - (cx + 0.5), h.y - (cy + 0.5)) < 3.6) h.stunT = Math.max(h.stunT, stun);
  }
  if (G.boss && Math.hypot(G.boss.x - (cx + 0.5), G.boss.y - (cy + 0.5)) < 2.6) {
    EW.damageWarden(G, 14);
  }
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * 6.283, sp = 1 + Math.random() * 3.4;
    G.particles.push({ x: cx + 0.5, y: cy + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                       life: 0.7 + Math.random() * 0.5, max: 1.2, color: "#ffd76a", size: 3 });
  }
  G.flareFlash = { x: cx + 0.5, y: cy + 0.5, t: 0.55 };
};

// Cracked wall: press E beside one to smash a shortcut. Costs 6s of tide + noise.
EW.tryBreakCrackedWall = function tryBreakCrackedWall(G) {
  const p = G.player, maze = G.maze;
  const cx = Math.floor(p.x), cy = Math.floor(p.y);
  const sides = [ ["e", cx + 1, cy], ["w", cx - 1, cy], ["s", cx, cy + 1], ["n", cx, cy - 1] ];
  for (const [k, nx, ny] of sides) {
    const key = EW.edgeKey(cx, cy, nx, ny);
    if (!maze.cracked.has(key)) continue;
    const cell = maze.at(cx, cy), other = maze.at(nx, ny);
    if (!cell || !other) continue;
    cell.walls[k] = false;
    other.walls[{ e: "w", w: "e", s: "n", n: "s" }[k]] = false;
    maze.cracked.delete(key);
    if (!G.relics.includes("wall")) G.timeLeft = Math.max(1, G.timeLeft - 6);
    G.banner = "CRACKED WALL BROKEN — SHORTCUT OPEN"; G.bannerT = 1.8;
    G.shake = Math.max(G.shake, 0.35);
    EW.sfx.crack();
    for (const h of G.hunters) h.repathT = 0; // noise draws them
    for (let i = 0; i < 26; i++) {
      G.particles.push({ x: (cx + nx) / 2 + 0.5, y: (cy + ny) / 2 + 0.5,
        vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3,
        life: 0.6, max: 0.6, color: "#cbb287", size: 3 });
    }
    return true;
  }
  G.banner = "NO CRACKED WALL BESIDE YOU"; G.bannerT = 1.0;
  return false;
};
