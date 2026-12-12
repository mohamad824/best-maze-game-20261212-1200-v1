// maze-generation.js — seeded procedural mazes that grow harder for a reason:
// bigger grids, fewer loops, more keys, cracked shortcuts, one-way tide gates.
"use strict";
window.EW = window.EW || {};

EW.STAGES = [
  { name: "I · CINDER COURT",  w: 15, h: 11, keys: 1, hunters: 2, time: 150, loops: 10, gates: 0,
    floor: "#2a2018", floor2: "#332619", wall: "#5a4030", wallTop: "#8a6544", accent: "#ffb347", water: "#3d2c1c" },
  { name: "II · FLOODED NAVE", w: 17, h: 12, keys: 2, hunters: 3, time: 165, loops: 8, gates: 2,
    floor: "#16242c", floor2: "#1b2e38", wall: "#2e4a56", wallTop: "#4d7a8a", accent: "#5fd4e6", water: "#1d4e5e" },
  { name: "III · GEARWORKS",   w: 19, h: 13, keys: 2, hunters: 4, time: 180, loops: 7, gates: 3,
    floor: "#241d2e", floor2: "#2d2440", wall: "#4a3a63", wallTop: "#7a63a3", accent: "#c792ff", water: "#352a4d" },
  { name: "IV · GLASS DEEP",   w: 21, h: 14, keys: 3, hunters: 5, time: 195, loops: 6, gates: 4,
    floor: "#12261f", floor2: "#173329", wall: "#26503f", wallTop: "#3f8567", accent: "#6dffa8", water: "#17453a" },
  { name: "V · THE BELL BELOW", w: 23, h: 15, keys: 2, hunters: 3, time: 260, loops: 8, gates: 3,
    floor: "#2b1418", floor2: "#381a20", wall: "#5e2a30", wallTop: "#94424a", accent: "#ffcf5c", water: "#4d1f26" },
];

EW.makeRng = function makeSeededRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
};

EW.edgeKey = function edgeKeyBetween(ax, ay, bx, by) {
  return ax < bx || (ax === bx && ay < by) ? ax + "," + ay + "|" + bx + "," + by
                                          : bx + "," + by + "|" + ax + "," + ay;
};

EW.generateMaze = function generateSeededMaze(stageIndex, seed) {
  const cfg = EW.STAGES[stageIndex];
  const rng = EW.makeRng(seed);
  const cells = [];
  for (let y = 0; y < cfg.h; y++) for (let x = 0; x < cfg.w; x++) {
    cells.push({ x, y, walls: { n: true, e: true, s: true, w: true },
                 explored: false, chalked: false, trapArmed: false, trapSprung: false });
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cfg.w || y >= cfg.h) ? null : cells[y * cfg.w + x];
  const dirs = [ { k: "n", dx: 0, dy: -1, o: "s" }, { k: "e", dx: 1, dy: 0, o: "w" },
                 { k: "s", dx: 0, dy: 1, o: "n" }, { k: "w", dx: -1, dy: 0, o: "e" } ];

  // Recursive-backtracker carve: a perfect maze first, then earned loops.
  const seen = new Set(["0," + (cfg.h - 1)]);
  const stack = [at(0, cfg.h - 1)];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = dirs.filter(d => { const n = at(cur.x + d.dx, cur.y + d.dy);
                                       return n && !seen.has(n.x + "," + n.y); });
    if (!options.length) { stack.pop(); continue; }
    const d = options[(rng() * options.length) | 0];
    const nxt = at(cur.x + d.dx, cur.y + d.dy);
    cur.walls[d.k] = false; nxt.walls[d.o] = false;
    seen.add(nxt.x + "," + nxt.y); stack.push(nxt);
  }
  // Loops: removing a few walls gives hunters and the player alternate routes.
  let loops = cfg.loops, guard = 0;
  while (loops > 0 && guard++ < 400) {
    const c = cells[(rng() * cells.length) | 0];
    const d = dirs[(rng() * 2) | 0]; // east or south only, each edge once
    const n = at(c.x + (d.k === "e" ? 1 : 0), c.y + (d.k === "s" ? 1 : 0));
    if (n && c.walls[d.k === "e" ? "e" : "s"]) {
      const k = d.k === "e" ? "e" : "s", o = k === "e" ? "w" : "n";
      c.walls[k] = false; n.walls[o] = false; loops--;
    }
  }

  const degree = c => dirs.filter(d => !c.walls[d.k]).length;
  const dist = EW.bfsDistances(cfg, cells, 0, cfg.h - 1);
  const byFar = cells.slice().sort((a, b) => dist[b.y * cfg.w + b.x] - dist[a.y * cfg.w + a.x]);
  const exit = byFar[0];
  const deadEnds = cells.filter(c => degree(c) === 1 && c !== exit && !(c.x === 0 && c.y === cfg.h - 1));

  // Keys hide in far dead ends, so the wrong turn is sometimes the right one.
  const keyCells = [];
  const shuffledDead = deadEnds.slice().sort((a, b) => dist[b.y * cfg.w + b.x] - dist[a.y * cfg.w + a.x]);
  for (const c of shuffledDead) {
    if (keyCells.length >= cfg.keys) break;
    if (keyCells.every(k => Math.abs(k.x - c.x) + Math.abs(k.y - c.y) > 5)) keyCells.push(c);
  }
  while (keyCells.length < cfg.keys) keyCells.push(byFar[3 + keyCells.length * 4]);

  // Remaining dead ends: half are trapped ambushes, half hold a shard cache.
  for (const c of deadEnds) {
    if (keyCells.includes(c)) continue;
    if (rng() < 0.5) c.trapArmed = true; else c.cache = 5 + ((rng() * 6) | 0);
  }

  // Cracked walls: shortcuts you can break open at a cost in time and noise.
  const cracked = new Set();
  guard = 0;
  while (cracked.size < 4 + stageIndex && guard++ < 300) {
    const c = cells[(rng() * cells.length) | 0];
    const east = rng() < 0.5;
    const n = east ? at(c.x + 1, c.y) : at(c.x, c.y + 1);
    if (n && c.walls[east ? "e" : "s"]) cracked.add(EW.edgeKey(c.x, c.y, n.x, n.y));
  }

  // One-way tide gates on open passages (later stages): route planning matters.
  const gates = new Map();
  guard = 0;
  while (gates.size < cfg.gates && guard++ < 300) {
    const c = cells[(rng() * cells.length) | 0];
    const east = rng() < 0.5;
    const n = east ? at(c.x + 1, c.y) : at(c.x, c.y + 1);
    if (n && !c.walls[east ? "e" : "s"] && dist[c.y * cfg.w + c.x] > 4) {
      gates.set(EW.edgeKey(c.x, c.y, n.x, n.y),
                { fromX: c.x, fromY: c.y, toX: n.x, toY: n.y });
    }
  }

  // Ember shards scattered off the direct line reward detours.
  const shards = [];
  for (const c of cells) {
    if (dist[c.y * cfg.w + c.x] > 2 && c !== exit && rng() < 0.30) {
      shards.push({ x: c.x + 0.5, y: c.y + 0.5, taken: false, phase: rng() * 6.28 });
    }
  }
  return { cfg, cells, at, exit, keyCells, cracked, gates, shards, dist, degree };
};

EW.bfsDistances = function bfsDistances(cfg, cells, sx, sy) {
  const dist = new Array(cfg.w * cfg.h).fill(-1);
  const q = [[sx, sy]]; dist[sy * cfg.w + sx] = 0;
  while (q.length) {
    const [x, y] = q.shift();
    const c = cells[y * cfg.w + x];
    const steps = [ ["n", 0, -1], ["e", 1, 0], ["s", 0, 1], ["w", -1, 0] ];
    for (const [k, dx, dy] of steps) {
      const nx = x + dx, ny = y + dy;
      if (c.walls[k] || nx < 0 || ny < 0 || nx >= cfg.w || ny >= cfg.h) continue;
      if (dist[ny * cfg.w + nx] === -1) { dist[ny * cfg.w + nx] = dist[y * cfg.w + x] + 1; q.push([nx, ny]); }
    }
  }
  return dist;
};

// Path for hunters and the warden: BFS honoring walls and slammed gates.
EW.pathfindCells = function pathfindHunterToPlayer(maze, sx, sy, tx, ty, blockedEdges) {
  const { cfg, cells } = maze;
  const prev = new Map(); const q = [[sx, sy]];
  prev.set(sx + "," + sy, null);
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) break;
    const c = cells[y * cfg.w + x];
    for (const [k, dx, dy] of [["n",0,-1],["e",1,0],["s",0,1],["w",-1,0]]) {
      const nx = x + dx, ny = y + dy;
      if (c.walls[k] || nx < 0 || ny < 0 || nx >= cfg.w || ny >= cfg.h) continue;
      if (blockedEdges && blockedEdges.has(EW.edgeKey(x, y, nx, ny))) continue;
      const id = nx + "," + ny;
      if (!prev.has(id)) { prev.set(id, x + "," + y); q.push([nx, ny]); }
    }
  }
  if (!prev.has(tx + "," + ty)) return [];
  const path = []; let cur = tx + "," + ty;
  while (cur) { const [x, y] = cur.split(",").map(Number); path.unshift({ x, y }); cur = prev.get(cur); }
  return path.slice(1);
};
