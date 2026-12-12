// hud-and-screens.js — every system state surfaced big in the HUD: score,
// CHAIN, tide timer, keys, hearts, flares, dash, boss HP + phase, objective.
"use strict";

EW.fmtTime = function formatTideTimer(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
};

EW.drawHud = function drawScoreChainTimerHud(ctx, G) {
  const cfg = G.maze.cfg;
  ctx.save();
  ctx.fillStyle = "rgba(10,14,20,0.95)"; EW.roundRect(ctx, 12, 10, 1256, 88, 12); ctx.fill();
  ctx.strokeStyle = "#6b5322"; ctx.lineWidth = 2; ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#ffcf5c"; ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("EMBERWICK", 28, 46);
  ctx.fillStyle = "#c9b183"; ctx.font = "bold 17px Georgia, serif";
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(cfg.name + " · STAGE " + (G.stage + 1) + "/5", 28, 76);

  const stat = (x, label, value, color, big) => {
    ctx.fillStyle = "#9a8a68"; ctx.font = "bold 14px Georgia, serif"; ctx.textAlign = "left";
    ctx.fillText(label, x, 34);
    ctx.fillStyle = color; ctx.font = "bold " + (big || 34) + "px Georgia, serif";
    ctx.fillText(value, x, 74);
  };
  stat(352, "SCORE", String(G.score).padStart(6, "0"), "#fff3c4");
  stat(532, "CHAIN", "x" + G.chain, G.chain >= 4 ? "#ff8a5c" : "#ffd76a", 40);
  if (G.chainT > 0) { // chain fuse bar
    ctx.fillStyle = "#3a2f1c"; ctx.fillRect(532, 82, 92, 7);
    ctx.fillStyle = "#ff8a5c"; ctx.fillRect(532, 82, 92 * Math.min(1, G.chainT / 6), 7);
  }
  const urgent = G.timeLeft < 30;
  stat(648, "⏳ TIDE TIMER", EW.fmtTime(G.timeLeft), urgent ? "#ff5a4e" : "#5fd4e6", 40);
  stat(824, "🔑 KEYS", G.keysHeld + " / " + G.keysNeeded, G.gateOpen ? "#6dffa8" : "#ffd76a");
  stat(926, "◆ SHARDS", String(G.shardsGot), "#ffb347");
  stat(1032, "✦ FLARES", String(G.player.flares), "#ffe9a8");
  // hearts + dash readiness
  ctx.textAlign = "left"; ctx.fillStyle = "#9a8a68"; ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("HEARTS", 1136, 34);
  ctx.font = "26px Georgia, serif";
  for (let i = 0; i < G.player.maxHearts; i++) {
    ctx.fillStyle = i < G.player.hearts ? "#ff5a7a" : "#3a2f3a";
    ctx.fillText("♥", 1136 + i * 28, 66);
  }
  const dashReady = G.player.dashCd <= 0;
  ctx.fillStyle = dashReady ? "#6dffa8" : "#5a6a72"; ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(dashReady ? "» DASH READY" : "» dash…", 1136, 90);
  ctx.restore();
};

EW.drawSidePanel = function drawObjectiveRosterRelicsPanel(ctx, G) {
  const px = 912, pw = 352;
  let y = 108;
  y += EW.drawMinimap(ctx, G, px, y, pw) + 10;

  ctx.save();
  ctx.fillStyle = "rgba(10,14,20,0.92)"; ctx.strokeStyle = "#6b5322"; ctx.lineWidth = 2;
  const objective = G.boss && G.boss.hp > 0 && G.stage === 4
    ? "OBJECTIVE: flare the Warden down, take " + G.keysNeeded + " keys, reach the Bell Gate."
    : G.gateOpen ? "OBJECTIVE: reach the glowing Bell Gate EXIT before the tide!"
    : "OBJECTIVE: find " + G.keysNeeded + " key(s) 🔑, open the Bell Gate, escape.";
  EW.roundRect(ctx, px, y, pw, 64, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff3c4"; ctx.font = "bold 17px Georgia, serif"; ctx.textAlign = "left";
  EW.wrapText(ctx, objective, px + 12, y + 24, pw - 24, 21);
  y += 74;

  // Incoming-hunter roster: who is in this maze with you.
  ctx.fillStyle = "rgba(10,14,20,0.92)";
  EW.roundRect(ctx, px, y, pw, 108, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ff8a5c"; ctx.font = "bold 17px Georgia, serif";
  ctx.fillText("HUNTERS IN THIS MAZE — " + G.hunters.length, px + 12, y + 24);
  ctx.font = "16px Georgia, serif";
  EW.HUNTER_TYPES.forEach((t, i) => {
    const n = G.hunters.filter(h => h.type.id === t.id).length;
    ctx.fillStyle = t.color;
    ctx.fillText("● " + t.name + (n ? " ×" + n : ""), px + 12, y + 50 + i * 21);
    ctx.fillStyle = "#c9b183"; ctx.fillText(t.blurb, px + 158, y + 50 + i * 21);
  });
  y += 118;

  // Relics owned + controls reminder.
  ctx.fillStyle = "rgba(10,14,20,0.92)";
  EW.roundRect(ctx, px, y, pw, 704 - y, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c792ff"; ctx.font = "bold 17px Georgia, serif";
  ctx.fillText("RELICS (" + G.relics.length + ")", px + 12, y + 24);
  ctx.textAlign = "right"; ctx.fillStyle = "#9a8a68"; ctx.font = "15px Georgia, serif";
  ctx.fillText(EW.audio.muted ? "🔇 muted (M)" : "🔊 sound (M)", px + pw - 12, y + 24);
  ctx.textAlign = "left"; ctx.font = "15px Georgia, serif"; ctx.fillStyle = "#e8d9ff";
  if (!G.relics.length) ctx.fillText("none yet — draft one after each stage", px + 12, y + 50);
  G.relics.slice(-6).forEach((id, i) => {
    const r = EW.RELIC_POOL.find(q => q.id === id);
    if (r) ctx.fillText(r.icon + " " + r.name, px + 12 + (i % 2) * 176, y + 50 + Math.floor(i / 2) * 21);
  });
  ctx.restore();
};

EW.wrapText = function wrapTextLines(ctx, text, x, y, maxW, lineH) {
  const words = text.split(" "); let line = "", yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lineH; line = ""; }
    line += w + " ";
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
};

EW.drawBossBar = function drawWardenHpPhaseBar(ctx, G) {
  const b = G.boss;
  if (!b || b.hp <= 0) return;
  ctx.save();
  const x = 196, y = 618, w = 520;
  ctx.fillStyle = "rgba(8,6,10,0.88)"; EW.roundRect(ctx, x - 12, y - 34, w + 24, 74, 10); ctx.fill();
  ctx.strokeStyle = "#ff2e63"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffb3c2"; ctx.font = "bold 21px Georgia, serif";
  ctx.fillText("🔔 " + b.name + " — PHASE " + b.phase + " / 3", x + w / 2, y - 10);
  ctx.fillStyle = "#2b1420"; ctx.fillRect(x, y, w, 22);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#ff2e63"); grad.addColorStop(1, "#ff8a5c");
  ctx.fillStyle = grad; ctx.fillRect(x, y, w * b.hp / b.maxHp, 22);
  ctx.strokeStyle = "#ffb3c2"; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, w, 22);
  for (const mark of [0.33, 0.66]) { // phase thresholds
    ctx.fillStyle = "#fff"; ctx.fillRect(x + w * mark - 1.5, y - 3, 3, 28);
  }
  ctx.fillStyle = "#fff"; ctx.font = "bold 17px Georgia, serif";
  ctx.fillText("HP " + b.hp + " / " + b.maxHp + " — click flares ✦ to wound it", x + w / 2, y + 17);
  ctx.restore();
};

EW.drawBanner = function drawCenterBanner(ctx, G) {
  if (G.bannerT <= 0 || !G.banner) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, G.bannerT * 1.8);
  ctx.font = "bold 27px Georgia, serif"; ctx.textAlign = "center";
  const w = Math.min(856, ctx.measureText(G.banner).width + 52);
  ctx.fillStyle = "rgba(10,10,16,0.88)";
  EW.roundRect(ctx, 456 - w / 2, 118, w, 52, 12); ctx.fill();
  ctx.strokeStyle = "#ffcf5c"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#fff3c4"; ctx.fillText(G.banner, 456, 153);
  ctx.restore();
};

EW.panel = function dimPanel(ctx, w, h) {
  ctx.fillStyle = "rgba(5,7,11,0.78)"; ctx.fillRect(0, 0, 1280, 720);
  const x = 640 - w / 2, y = 360 - h / 2;
  ctx.fillStyle = "rgba(13,17,25,0.97)"; EW.roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = "#c9a24a"; ctx.lineWidth = 2.6; ctx.stroke();
  return { x, y };
};

EW.drawTitle = function drawTitleHowToWinLose(ctx, G) {
  const { x, y } = EW.panel(ctx, 1020, 660);
  ctx.save(); ctx.textAlign = "center";
  ctx.fillStyle = "#ffcf5c"; ctx.font = "bold 76px Georgia, serif";
  ctx.shadowColor = "rgba(255,170,60,0.65)"; ctx.shadowBlur = 26;
  ctx.fillText("🔔 EMBERWICK", 640, y + 92);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#e8d9b8"; ctx.font = "italic 25px Georgia, serif";
  ctx.fillText("The Bell Below — escape the flooded bell-foundry before the tide bell tolls", 640, y + 130);
  ctx.font = "bold 22px Georgia, serif"; ctx.fillStyle = "#6dffa8";
  ctx.fillText("WIN: clear 5 maze stages, fell the Warden, ring your way out", 640, y + 172);
  ctx.fillStyle = "#ff8a7a";
  ctx.fillText("LOSE: the tide timer empties, or the hunters take your last heart", 640, y + 202);

  ctx.textAlign = "left"; ctx.fillStyle = "#fff3c4"; ctx.font = "bold 21px Georgia, serif";
  const lx = x + 56;
  ctx.fillText("HOW TO PLAY", lx, y + 252);
  ctx.font = "20px Georgia, serif"; ctx.fillStyle = "#e8dcc0";
  const lines = [
    "WASD / arrows — move (chalk trail + minimap fill as you go)",
    "Mouse click — throw a flare ✦: reveals map, stuns hunters, wounds the Warden",
    "Shift — dash · E — break a cracked gold wall (shortcut, costs tide time)",
    "Collect 🔑 keys to open the Bell Gate EXIT · ◆ shards build your CHAIN xN",
    "Dead ends bite: ambushes and traps — but caches reward the wrong turn",
    "Between stages draft 1 of 3 relics · P pause · M mute",
  ];
  lines.forEach((s, i) => ctx.fillText(s, lx, y + 286 + i * 30));

  ctx.fillStyle = "#5fd4e6"; ctx.font = "bold 20px Georgia, serif";
  ctx.fillText("THE FIVE STAGES", lx, y + 492);
  ctx.fillStyle = "#c9b183"; ctx.font = "19px Georgia, serif";
  EW.STAGES.forEach((s, i) => ctx.fillText(s.name, lx + (i % 3) * 300, y + 522 + Math.floor(i / 3) * 28));
  ctx.fillStyle = "#ff8a5c"; ctx.font = "bold 20px Georgia, serif";
  ctx.fillText("HUNTERS:  Silt Hound · Bell Wraith · Gear Spider — and THE WARDEN OF THE BELL", lx, y + 588);

  const pulse = 1 + Math.sin(G.t * 4) * 0.03;
  ctx.save(); ctx.translate(640, y + 628); ctx.scale(pulse, pulse);
  ctx.fillStyle = "#c9a24a"; EW.roundRect(ctx, -170, -26, 340, 52, 12); ctx.fill();
  ctx.fillStyle = "#1a1206"; ctx.font = "bold 27px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("▶  START — Enter / click", 0, 9);
  ctx.restore(); ctx.restore();
};

EW.drawDraft = function drawRelicDraftScreen(ctx, G) {
  const { x, y } = EW.panel(ctx, 1080, 520);
  ctx.save(); ctx.textAlign = "center";
  ctx.fillStyle = "#c792ff"; ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("✦ RELIC DRAFT ✦", 640, y + 72);
  ctx.fillStyle = "#e8dcc0"; ctx.font = "22px Georgia, serif";
  ctx.fillText("Stage " + G.stage + " escaped! Choose 1 of 3 relics for " +
               EW.STAGES[G.stage].name + "  (click or press 1 · 2 · 3)", 640, y + 112);
  G.draft.forEach((r, i) => {
    const cx = x + 60 + i * 330, cy = y + 150, w = 300, h = 290;
    const hover = G.mouse.x > cx && G.mouse.x < cx + w && G.mouse.y > cy && G.mouse.y < cy + h;
    ctx.fillStyle = hover ? "#2a2140" : "#1a1626";
    EW.roundRect(ctx, cx, cy, w, h, 14); ctx.fill();
    ctx.strokeStyle = hover ? "#ffd76a" : "#7a63a3"; ctx.lineWidth = hover ? 3.4 : 2.2; ctx.stroke();
    ctx.fillStyle = "#ffd76a"; ctx.font = "64px Georgia, serif";
    ctx.fillText(r.icon, cx + w / 2, cy + 92);
    ctx.fillStyle = "#fff3c4"; ctx.font = "bold 25px Georgia, serif";
    EW.wrapText(ctx, r.name, cx + w / 2, cy + 142, w - 36, 30);
    ctx.fillStyle = "#cbbfe0"; ctx.font = "19px Georgia, serif";
    // centered wrap
    const words = r.text.split(" "); let line = "", ly = cy + 196;
    for (const word of words) {
      if (ctx.measureText(line + word).width > w - 44 && line) {
        ctx.fillText(line.trim(), cx + w / 2, ly); ly += 25; line = "";
      }
      line += word + " ";
    }
    if (line.trim()) ctx.fillText(line.trim(), cx + w / 2, ly);
    ctx.fillStyle = "#8a7aa8"; ctx.font = "bold 19px Georgia, serif";
    ctx.fillText("press " + (i + 1), cx + w / 2, cy + h - 20);
    r._box = { x: cx, y: cy, w, h };
  });
  ctx.restore();
};

EW.drawEnd = function drawVictoryGradeOrDefeat(ctx, G) {
  const win = G.mode === "victory";
  const { y } = EW.panel(ctx, 860, 560);
  ctx.save(); ctx.textAlign = "center";
  ctx.fillStyle = win ? "#6dffa8" : "#ff5a4e"; ctx.font = "bold 62px Georgia, serif";
  ctx.shadowColor = win ? "rgba(109,255,168,0.6)" : "rgba(255,90,78,0.6)"; ctx.shadowBlur = 24;
  ctx.fillText(win ? "🔔 VICTORY — YOU RANG OUT" : "🌊 THE TIDE TOOK YOU", 640, y + 88);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#e8dcc0"; ctx.font = "italic 23px Georgia, serif";
  ctx.fillText(G.endReason || "", 640, y + 128);
  if (win) {
    ctx.fillStyle = "#ffd76a"; ctx.font = "bold 120px Georgia, serif";
    ctx.fillText(G.grade, 640, y + 262);
    ctx.font = "bold 21px Georgia, serif"; ctx.fillStyle = "#c9b183";
    ctx.fillText("KEEPER'S GRADE", 640, y + 296);
  }
  ctx.font = "bold 27px Georgia, serif"; ctx.fillStyle = "#fff3c4";
  const rows = [
    "SCORE  " + G.score,
    "TIME  " + EW.fmtTime(G.elapsed) + "   ·   ◆ SHARDS  " + G.shardsGot +
      "   ·   STAGE  " + (G.stage + 1) + " / 5",
    "RELICS  " + G.relics.length + "   ·   HEARTS LEFT  " + Math.max(0, G.player.hearts),
  ];
  rows.forEach((s, i) => ctx.fillText(s, 640, y + (win ? 352 : 220) + i * 42));
  ctx.fillStyle = "#c9a24a"; EW.roundRect(ctx, 470, y + 478, 340, 52, 12); ctx.fill();
  ctx.fillStyle = "#1a1206"; ctx.font = "bold 26px Georgia, serif";
  ctx.fillText("↻  PLAY AGAIN — R / click", 640, y + 513);
  ctx.restore();
};
