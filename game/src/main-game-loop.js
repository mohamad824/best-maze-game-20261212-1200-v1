// main-game-loop.js — run state, stage flow, input, the timed-and-counted
// loop, win/lose, and deterministic screenshot staging (?shot=cover etc).
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const G = {
  mode: "title", stage: 0, seed: 20261212, t: 0, elapsed: 0,
  score: 0, chain: 1, chainStreak: 0, chainT: 0, chainSaved: false,
  shardsGot: 0, keys: [], keysHeld: 0, keysNeeded: 1, gateOpen: false,
  heartsOnFloor: [], hunters: [], boss: null, slammed: new Map(),
  floodRow: -1, floodT: 0, particles: [], floaters: [], relics: [], draft: [],
  banner: "", bannerT: 0, shake: 0, hurtFlash: 0, deadEndT: 0, flickerT: 0,
  flareFlash: null, lastCell: "", endReason: "", grade: "C",
  mouse: { x: 0, y: 0 }, frozen: false, exitWarnT: 0,
  player: EW.newPlayer(), maze: null, timeLeft: 150,
};
EW.G = G;

EW.startStage = function startStage(index) {
  G.stage = index;
  G.maze = EW.generateMaze(index, G.seed + index * 1013);
  const cfg = G.maze.cfg;
  G.player.x = 0.5; G.player.y = cfg.h - 0.5;
  G.player.vx = 0; G.player.vy = 0; G.player.invulnT = 1;
  G.player.flares += 1 + (G.relics.includes("flares") ? 1 : 0);
  G.keys = G.maze.keyCells.map(c => ({ cx: c.x, cy: c.y, taken: false }));
  G.keysNeeded = cfg.keys; G.keysHeld = 0; G.gateOpen = false;
  G.chainSaved = false; G.lastCell = ""; G.exitWarnT = 0;
  const far = G.maze.cells.filter(c => G.maze.dist[c.y * cfg.w + c.x] > cfg.w * 0.4);
  const heartCell = far[(far.length / 2) | 0] || G.maze.exit;
  G.heartsOnFloor = [{ cx: heartCell.x, cy: heartCell.y, taken: false }];
  G.slammed = new Map(); G.floodRow = -1; G.floodT = 0; G.boss = null;
  EW.placeHunters(G);
  if (index === 4) EW.spawnWarden(G);
  G.timeLeft = cfg.time + (G.relics.includes("tide") ? 25 : 0);
  EW.revealAround(G, 0, cfg.h - 1, 3);
  G.banner = cfg.name + " — find " + cfg.keys + " key(s), reach the Bell Gate";
  G.bannerT = 2.6;
  G.mode = "play";
};

EW.startRun = function startFreshRun() {
  G.score = 0; G.chain = 1; G.chainStreak = 0; G.chainT = 0;
  G.shardsGot = 0; G.elapsed = 0; G.relics = [];
  G.particles = []; G.floaters = [];
  G.player = EW.newPlayer();
  G.seed = (Date.now() % 900000) + 1000;
  EW.startStage(0);
  EW.sfx.bell();
};

EW.endRun = function endRunWinOrLose(G2, win, reason) {
  if (G.mode === "victory" || G.mode === "lose") return;
  G.mode = win ? "victory" : "lose";
  G.endReason = reason;
  if (win) {
    const par = G.score + G.player.hearts * 800 - G.elapsed * 4;
    G.grade = par > 26000 ? "S" : par > 19000 ? "A" : par > 13000 ? "B" : "C";
    EW.sfx.victory();
  } else EW.sfx.lose();
};

EW.completeStage = function completeStageThroughGate() {
  const bonus = Math.ceil(G.timeLeft) * 10;
  G.score += bonus;
  EW.sfx.gate();
  if (G.stage >= 4) {
    EW.endRun(G, true, "Five stages, one Warden, and the bell rang you out into dawn.");
    return;
  }
  G.banner = "STAGE CLEAR — tide bonus +" + bonus;
  G.bannerT = 2.4;
  G.stage += 1;
  EW.offerRelicDraft(G);
};

const input = { up: false, down: false, left: false, right: false, dash: false };
const KEYMAP = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",
                 KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
                 ShiftLeft: "dash", ShiftRight: "dash" };

window.addEventListener("keydown", e => {
  EW.ensureAudio();
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === "KeyM") EW.audio.muted = !EW.audio.muted;
  if (e.code === "KeyP" && (G.mode === "play" || G.mode === "pause")) {
    G.mode = G.mode === "play" ? "pause" : "play";
  }
  if (e.code === "Enter" && G.mode === "title") EW.startRun();
  if (e.code === "KeyR" && (G.mode === "victory" || G.mode === "lose")) EW.startRun();
  if (e.code === "KeyE" && G.mode === "play") EW.tryBreakCrackedWall(G);
  if (G.mode === "draft" && ["Digit1", "Digit2", "Digit3"].includes(e.code)) {
    const pick = G.draft[Number(e.code.slice(-1)) - 1];
    if (pick) { EW.applyRelic(G, pick); EW.startStage(G.stage); }
  }
});
window.addEventListener("keyup", e => { if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false; });

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * 1280 / r.width, y: (e.clientY - r.top) * 720 / r.height };
}
canvas.addEventListener("mousemove", e => { G.mouse = canvasPos(e); });
canvas.addEventListener("mousedown", e => {
  EW.ensureAudio();
  const pos = canvasPos(e); G.mouse = pos;
  if (G.mode === "title") { EW.startRun(); return; }
  if (G.mode === "victory" || G.mode === "lose") { EW.startRun(); return; }
  if (G.mode === "draft") {
    const pick = G.draft.find(r => r._box && pos.x > r._box.x && pos.x < r._box.x + r._box.w &&
                                   pos.y > r._box.y && pos.y < r._box.y + r._box.h);
    if (pick) { EW.applyRelic(G, pick); EW.startStage(G.stage); }
    return;
  }
  if (G.mode === "play") {
    const cell = EW.cellSize(G);
    const ox = EW.VIEW.x + (EW.VIEW.w - cell * G.maze.cfg.w) / 2;
    const oy = EW.VIEW.y + (EW.VIEW.h - cell * G.maze.cfg.h) / 2;
    const cx = Math.floor((pos.x - ox) / cell), cy = Math.floor((pos.y - oy) / cell);
    if (G.maze.at(cx, cy)) EW.fireFlare(G, cx, cy);
  }
});

function update(dt) {
  G.t += dt;
  G.bannerT = Math.max(0, G.bannerT - dt);
  G.shake = Math.max(0, G.shake - dt * 1.8);
  G.hurtFlash = Math.max(0, G.hurtFlash - dt * 1.6);
  G.deadEndT = Math.max(0, G.deadEndT - dt);
  G.flickerT = Math.max(0, G.flickerT - dt);
  if (G.flareFlash) { G.flareFlash.t -= dt; if (G.flareFlash.t <= 0) G.flareFlash = null; }
  for (const pt of G.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += dt * 1.4; pt.life -= dt; }
  G.particles = G.particles.filter(pt => pt.life > 0);
  for (const f of G.floaters) { f.y -= dt * 0.7; f.t -= dt; }
  G.floaters = G.floaters.filter(f => f.t > 0);
  if (G.mode !== "play") return;

  G.elapsed += dt;
  G.timeLeft -= dt;
  if (G.timeLeft <= 0) { EW.endRun(G, false, "The tide bell tolled and the foundry filled."); return; }
  if (G.timeLeft < 30 && Math.ceil(G.timeLeft) !== Math.ceil(G.timeLeft + dt)) EW.tone(1180, 0.09, "sine", 0.05);

  EW.updatePlayer(G, dt, input);
  EW.updateHunters(G, dt);
  EW.updateWarden(G, dt);

  const cx = Math.floor(G.player.x), cy = Math.floor(G.player.y);
  if (cx === G.maze.exit.x && cy === G.maze.exit.y) {
    if (G.gateOpen) EW.completeStage();
    else if (G.exitWarnT <= 0) {
      G.exitWarnT = 2.4;
      G.banner = G.boss && G.boss.hp > 0
        ? "THE GATE IS SEALED — fell the Warden and hold " + G.keysNeeded + " keys"
        : "THE BELL GATE IS LOCKED — " + G.keysHeld + " / " + G.keysNeeded + " keys";
      G.bannerT = 2;
      EW.sfx.deadEnd();
    }
  }
  G.exitWarnT = Math.max(0, G.exitWarnT - dt);
}

function render() {
  ctx.fillStyle = "#07090d"; ctx.fillRect(0, 0, 1280, 720);
  EW.drawWorld(ctx, G);
  EW.drawHud(ctx, G);
  EW.drawSidePanel(ctx, G);
  EW.drawBossBar(ctx, G);
  EW.drawBanner(ctx, G);
  if (G.mode === "title") EW.drawTitle(ctx, G);
  if (G.mode === "draft") EW.drawDraft(ctx, G);
  if (G.mode === "victory" || G.mode === "lose") EW.drawEnd(ctx, G);
  if (G.mode === "pause") {
    EW.panel(ctx, 460, 220);
    ctx.fillStyle = "#fff3c4"; ctx.font = "bold 44px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("⏸ PAUSED", 640, 352);
    ctx.font = "21px Georgia, serif"; ctx.fillStyle = "#c9b183";
    ctx.fillText("P to resume · the tide waits for no one else", 640, 392);
  }
}

// Deterministic staging for screenshots: real game states, seeded, frozen.
function stageShot(kind) {
  G.frozen = true; G.t = 12.34; G.seed = 20261212;
  if (kind === "title") {
    EW.startStage(0); G.mode = "title";
    G.score = 0; G.bannerT = 0;
    for (const c of G.maze.cells) if ((c.x + c.y) % 2 === 0) c.explored = true;
    return;
  }
  if (kind === "map") {
    G.relics = ["lantern", "magnet"];
    EW.startStage(2);
    G.score = 12480; G.chain = 5; G.chainT = 4.2; G.shardsGot = 64;
    G.keysHeld = 1; G.timeLeft = 96; G.elapsed = 231; G.player.flares = 4;
    G.player.x = 9.5; G.player.y = 7.5; G.player.face = -0.6; G.player.invulnT = 0;
    for (const c of G.maze.cells) {
      if (c.x < 13 && Math.hypot(c.x - 6, c.y - 8) < 8.5) { c.explored = true; if ((c.x * 3 + c.y) % 3 === 0) c.chalked = true; }
    }
    G.hunters[0].x = 7.5; G.hunters[0].y = 6.5;
    if (G.hunters[1]) { G.hunters[1].x = 11.5; G.hunters[1].y = 8.5; }
    G.banner = "KEY 1 / 2 — the minimap fills as you explore"; G.bannerT = 3;
    return;
  }
  if (kind === "draft") {
    G.relics = ["lantern", "quiet"];
    EW.startStage(2);
    G.score = 19850; G.shardsGot = 91; G.elapsed = 318;
    for (const c of G.maze.cells) c.explored = (c.x + c.y) % 3 !== 0;
    G.draft = [EW.RELIC_POOL[3], EW.RELIC_POOL[7], EW.RELIC_POOL[0]];
    G.mode = "draft"; G.bannerT = 0;
    return;
  }
  // cover: the climax — Warden phase 3 at low HP, CHAIN x8, dense HUD.
  G.relics = ["lantern", "magnet", "dash", "chain", "stun"];
  EW.startStage(4);
  G.score = 48250; G.chain = 8; G.chainT = 5.1; G.shardsGot = 137;
  G.keysHeld = 2; G.timeLeft = 47; G.elapsed = 612;
  G.player.hearts = 2; G.player.maxHearts = 4; G.player.flares = 2; G.player.invulnT = 0;
  G.player.light = 5.6;
  const exit = G.maze.exit;
  G.player.x = Math.max(1.5, exit.x - 5.5); G.player.y = Math.max(1.5, exit.y - 0.5);
  G.player.face = 0.2;
  G.boss.x = exit.x - 2.3; G.boss.y = Math.max(1.5, exit.y - 2.3);
  G.boss.hp = 18; G.boss.phase = 3;
  G.floodRow = Math.max(0, exit.y - 4); G.floodT = 2;
  for (const c of G.maze.cells) {
    c.explored = true;
    if ((c.x * 5 + c.y * 3) % 4 === 0) c.chalked = true;
  }
  G.hunters[0].x = G.player.x - 2.2; G.hunters[0].y = G.player.y + 1.4;
  if (G.hunters[1]) { G.hunters[1].x = G.player.x + 1.4; G.hunters[1].y = G.player.y + 2.6; }
  if (G.hunters[2]) { G.hunters[2].x = G.player.x - 3.6; G.hunters[2].y = G.player.y - 2.2; }
  EW.updateGateState(G); G.gateOpen = false; // sealed until the Warden falls
  G.flareFlash = { x: G.boss.x, y: G.boss.y, t: 0.5 };
  G.floaters = [{ x: G.boss.x, y: G.boss.y - 1, text: "WARDEN -14", t: 1, color: "#ff8fa3" },
                { x: G.player.x + 0.6, y: G.player.y - 0.8, text: "+80", t: 0.9, color: "#ffd76a" }];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.399, r = 0.4 + (i % 9) * 0.16;
    G.particles.push({ x: G.boss.x + Math.cos(a) * r, y: G.boss.y + Math.sin(a) * r,
      vx: 0, vy: 0, life: 0.9, max: 1, color: i % 2 ? "#ffd76a" : "#ff8fa3", size: 3.2 });
  }
  G.banner = "PHASE 3 — THE TIDE TAKES THE FOUNDRY"; G.bannerT = 3;
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot); else { EW.startStage(0); G.mode = "title"; G.bannerT = 0; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.frozen) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
