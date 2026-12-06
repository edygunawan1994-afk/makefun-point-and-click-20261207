// The Last Ferry Bell — a complete point and click adventure in one module.
// Painted canvas scenes, classic verbs, an inventory you combine, branching
// talk with Captain Bram, and a three-room puzzle chain: recover the sunken
// storm lantern, fill and light it, secure the ferry, hang the lantern on
// the mast and ring the bell so the last boat finds the harbour in the fog.
// All art and sound are generated in code; the game plays fully offline.

const W = 1600, H = 900;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");

const ITEMS = {
  rope:      { name: "coil of rope",     hue: "#c9a35f" },
  hook:      { name: "brass boat hook",  hue: "#d8a94e" },
  oil:       { name: "oil can",          hue: "#7fa6b8" },
  matches:   { name: "box of matches",   hue: "#c96f4a" },
  lantern:   { name: "storm lantern",    hue: "#8d99ae" },
  lanternFull:{ name: "filled lantern",  hue: "#e0b45c" },
  lanternLit:{ name: "lit lantern",      hue: "#ffd166" },
};
const VERBS = ["look", "talk", "take", "use"];

function freshState() {
  return {
    room: "dock", verb: "use", selected: null, hover: null,
    inventory: [], flags: {}, dialogue: null, toast: null,
    title: true, help: false, won: false, muted: false,
    bramStage: 0, walkTarget: null, pending: null, time: 0,
  };
}
let S = freshState();
const hero = { x: 620, y: 742, facing: 1, walkPhase: 0, moving: false };
const mouse = { x: 800, y: 450, inside: false };

// Hotspots: id, label, room, rect [x,y,w,h], walk-to x, optional when().
const HOTSPOTS = [
  { id: "bram", label: "Captain Bram", room: "dock", rect: [1080, 430, 190, 320], walkX: 1010 },
  { id: "rope", label: "coil of rope", room: "dock", rect: [300, 660, 170, 90], walkX: 430,
    when: () => !has("rope") && !S.flags.ropeUsed },
  { id: "glint", label: "glint in the water", room: "dock", rect: [120, 560, 260, 110], walkX: 330,
    when: () => !S.flags.lanternFound },
  { id: "bellPost", label: "harbour bell", room: "dock", rect: [1380, 380, 130, 300], walkX: 1330 },
  { id: "boathouseDoor", label: "boathouse door", room: "dock", rect: [760, 360, 150, 330], walkX: 820 },
  { id: "gangplank", label: "gangplank to the ferry", room: "dock", rect: [470, 600, 230, 150], walkX: 590 },
  { id: "lighthouse", label: "lighthouse", room: "dock", rect: [60, 90, 170, 330], walkX: 300 },
  { id: "hook", label: "brass boat hook", room: "boathouse", rect: [240, 300, 90, 380], walkX: 380,
    when: () => !has("hook") },
  { id: "oil", label: "oil can", room: "boathouse", rect: [560, 520, 130, 140], walkX: 640,
    when: () => !has("oil") },
  { id: "crate", label: "supply crate", room: "boathouse", rect: [900, 560, 240, 170], walkX: 960 },
  { id: "chart", label: "tide chart", room: "boathouse", rect: [1180, 260, 300, 220], walkX: 1240 },
  { id: "window", label: "foggy window", room: "boathouse", rect: [420, 220, 260, 220], walkX: 560 },
  { id: "dockDoor", label: "door to the dock", room: "boathouse", rect: [60, 380, 140, 340], walkX: 240 },
  { id: "mast", label: "ferry mast hook", room: "deck", rect: [740, 180, 140, 420], walkX: 720 },
  { id: "cleat", label: "mooring cleat", room: "deck", rect: [300, 640, 190, 110], walkX: 470 },
  { id: "ferryBell", label: "ferry bell", room: "deck", rect: [1080, 420, 170, 260], walkX: 1030 },
  { id: "wheel", label: "ship's wheel", room: "deck", rect: [1300, 470, 200, 240], walkX: 1260 },
  { id: "shore", label: "gangplank to shore", room: "deck", rect: [60, 600, 210, 160], walkX: 280 },
];
const has = (id) => S.inventory.includes(id);
const roomHotspots = () => HOTSPOTS.filter(h => h.room === S.room && (!h.when || h.when()));
const hotspotAt = (x, y) => roomHotspots().find(h =>
  x >= h.rect[0] && x <= h.rect[0] + h.rect[2] && y >= h.rect[1] && y <= h.rect[1] + h.rect[3]);

function say(speaker, line) {
  S.dialogue = { speaker, line, until: S.time + 6.5 };
  statusEl.textContent = speaker + ": " + line;
}
function toast(text) { S.toast = { text, until: S.time + 4.5 }; statusEl.textContent = text; }
function give(id) { if (!has(id)) S.inventory.push(id); }
function remove(id) { S.inventory = S.inventory.filter(i => i !== id); if (S.selected === id) S.selected = null; }

// ---- story logic -----------------------------------------------------------
const LOOKS = {
  bram: "Captain Bram has rung this harbour bell for forty years. Tonight his hands shake.",
  rope: "Good hemp rope, coiled neat. Bram always says a loose ferry is a lost ferry.",
  glint: "Something brass winks under the black water, just past the dock edge.",
  bellPost: "The harbour bell. Ring it when the ferry is lit and ready, not before.",
  boathouseDoor: "The boathouse: hooks, oil, charts, and forty years of tar smell.",
  gangplank: "The gangplank to the ferry Lark. She tugs at her moorings in the swell.",
  lighthouse: "The lighthouse sweeps the fog, but the channel markers are dark tonight.",
  hook: "A long brass boat hook. For fishing things — and people — out of the water.",
  oil: "Lamp oil, half full. Enough for one honest lantern.",
  crate: "A supply crate, stencilled: MATCHES · CANDLES · TEA. Bram's priorities, in order.",
  chart: "Tonight's tide chart. The last boat comes in with the fog, on the bell.",
  window: "Fog presses its face to the glass. The harbour is disappearing politely.",
  dockDoor: "Back out to the dock, the water, and the weather.",
  mast: "An iron hook on the mast, exactly lantern height. It is empty, and that is the problem.",
  cleat: "The mooring cleat. The Lark's old line has frayed to a thread.",
  ferryBell: "The ferry bell, green with salt. Its voice carries across water and fog.",
  wheel: "The Lark's wheel, polished by forty years of Bram's hands.",
  shore: "The gangplank back to shore. The fog is thicker than it was a minute ago.",
};

function talkBram() {
  const lines = [
    ["Captain Bram", "Nia. Fog's coming in like a debt collector. The Lark's lantern went overboard at dusk."],
    ["Captain Bram", "Fish it out, fill it, light it, hang it on the mast. And mind her mooring — she's pulling loose."],
    ["Nia", "Lantern, oil, matches, rope. Then the bell. I've got it, Captain."],
    ["Captain Bram", "Ring that bell when she's lit and tied fast, and the last boat will find us. Go on, apprentice."],
  ];
  const [who, line] = lines[Math.min(S.bramStage, lines.length - 1)];
  S.bramStage += 1;
  S.flags.bramTold = true;
  say(who, line);
  chime(520);
}

function combine(a, b) {
  const pair = [a, b].sort().join("+");
  if (pair === "lantern+oil") {
    remove("lantern"); remove("oil"); give("lanternFull");
    say("Nia", "Oil in, wick trimmed. Now it only needs a flame.");
    chime(660); return true;
  }
  if (pair === "lanternFull+matches") {
    remove("lanternFull"); give("lanternLit");
    say("Nia", "There. A small sun, exactly where we need one.");
    chime(880); return true;
  }
  if (pair === "lantern+matches") {
    say("Nia", "Lighting an empty lantern just makes expensive smoke. Oil first."); return true;
  }
  say("Nia", "Those two refuse to become anything together.");
  return true;
}

function applyVerb(verb, id, item) {
  if (S.won) return;
  if (item && verb === "use") {
    if (id === "glint" && item === "hook") {
      S.flags.lanternFound = true; give("lantern");
      say("Nia", "Got it! The storm lantern, cold and dripping. Empty, of course.");
      splash(); return;
    }
    if (id === "cleat" && item === "rope") {
      S.flags.ropeUsed = true; remove("rope");
      say("Nia", "Figure-eight around the cleat. The Lark settles like a horse tied for the night.");
      chime(440); return;
    }
    if (id === "mast" && item === "lanternLit") {
      S.flags.lanternHung = true; remove("lanternLit");
      say("Nia", "Hung high and burning steady. Now the bell, so they can hear us too.");
      chime(990); return;
    }
    if (id === "mast" && (item === "lantern" || item === "lanternFull")) {
      say("Nia", "An unlit lantern on the mast is just decoration for the fog."); return;
    }
    if (id === "bram") { say("Captain Bram", "Keep it, Nia. You'll need it more than my shelf does."); return; }
    say("Nia", "That doesn't help here. The fog, however, appreciates the effort.");
    return;
  }
  if (verb === "look") { say("Nia", LOOKS[id] || "Nothing unusual. Which, tonight, is unusual."); return; }
  if (verb === "talk") {
    if (id === "bram") return talkBram();
    say("Nia", "It has nothing to say. Very harbour-like of it."); return;
  }
  if (verb === "take") {
    if (id === "rope") { give("rope"); say("Nia", "Rope taken. Bram would approve of the coil staying neat."); chime(600); return; }
    if (id === "hook") { give("hook"); say("Nia", "Boat hook taken. Long, brass, and reassuringly pointy."); chime(600); return; }
    if (id === "oil") { give("oil"); say("Nia", "Oil can taken. Half full, which tonight counts as plenty."); chime(600); return; }
    if (id === "crate") {
      if (!has("matches") && !S.flags.matchesTaken) {
        S.flags.matchesTaken = true; give("matches");
        say("Nia", "Matches, dry as a sermon. The tea can wait until after the fog.");
        chime(700);
      } else say("Nia", "Candles and tea remain. Morale supplies, second priority.");
      return;
    }
    if (id === "glint") { say("Nia", "Too deep and too cold to grab by hand. I need something long."); return; }
    say("Nia", "That stays where it is. Harbour rules."); return;
  }
  // use, no item
  switch (id) {
    case "boathouseDoor": S.room = "boathouse"; hero.x = 300; toast("The boathouse"); break;
    case "dockDoor": S.room = "dock"; hero.x = 840; toast("The dock"); break;
    case "gangplank": S.room = "deck"; hero.x = 340; toast("Aboard the Lark"); break;
    case "shore": S.room = "dock"; hero.x = 600; toast("The dock"); break;
    case "crate": applyVerb("take", "crate", null); break;
    case "bram": talkBram(); break;
    case "glint": say("Nia", "Something brass down there. A boat hook would reach it."); break;
    case "cleat":
      say("Nia", S.flags.ropeUsed ? "Tied fast. The Lark isn't going anywhere without us."
        : "The old line is frayed through. This cleat wants a fresh rope."); break;
    case "mast":
      say("Nia", S.flags.lanternHung ? "The lantern burns above the deck, steady as a promise."
        : "The mast hook waits for a lit lantern."); break;
    case "bellPost": case "ferryBell": ringBell(); break;
    case "wheel": say("Nia", "Not tonight. Tonight we are the harbour, not the journey."); break;
    default: say("Nia", LOOKS[id] || "Nothing happens, beautifully.");
  }
}

function ringBell() {
  if (S.flags.lanternHung && S.flags.ropeUsed) {
    S.won = true; bellSound();
    say("Captain Bram", "There she is! The last boat, turning for our light. Well rung, apprentice.");
  } else if (!S.flags.lanternHung) {
    bellSound(true);
    say("Nia", "Ringing now just tells the fog where we are. Lantern first, lit and hung.");
  } else {
    bellSound(true);
    say("Nia", "She's lit but not tied fast. Rope on the cleat, then the bell.");
  }
}

// ---- audio (synthesised, no assets) ----------------------------------------
let audioCtx = null;
function audio() {
  if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}
function tone(freq, dur, type, gain, when = 0) {
  if (S.muted) return;
  const ac = audio(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  const t = ac.currentTime + when;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
}
const chime = (f) => { tone(f, 0.5, "sine", 0.08); tone(f * 2, 0.3, "sine", 0.03); };
const splash = () => { tone(180, 0.4, "triangle", 0.1); tone(120, 0.6, "sine", 0.08, 0.08); chime(740); };
function bellSound(dull) {
  tone(dull ? 392 : 523, 2.2, "sine", 0.14);
  tone(dull ? 587 : 784, 1.6, "sine", 0.06);
  if (!dull) { tone(523, 2.4, "sine", 0.12, 0.7); tone(659, 2.2, "sine", 0.08, 1.4); }
}

// ---- painting helpers -------------------------------------------------------
function grad(x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function ellipse(x, y, rx, ry, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}
function poly(points, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const p of points.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath(); ctx.fill();
}
function glow(x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, "rgba(255,190,90,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
const T = () => S.time;
function fogBands(baseY, count, alpha) {
  for (let i = 0; i < count; i++) {
    const y = baseY + i * 46, drift = Math.sin(T() * 0.12 + i * 1.7) * 60;
    ctx.fillStyle = `rgba(205,216,235,${alpha * 0.55})`;
    for (let x = -200; x < W + 200; x += 260) {
      ctx.beginPath();
      ctx.ellipse(x + drift + (i % 2) * 120, y, 240, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
function stars() {
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % W, y = (i * 97) % 300;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(T() * 0.8 + i));
    ctx.globalAlpha = tw * 0.8; ctx.fillRect(x, y, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
}
function water(y0) {
  ctx.fillStyle = grad(0, y0, 0, H, [[0, "#274b6d"], [0.5, "#1b3a5c"], [1, "#122a47"]]);
  ctx.fillRect(0, y0, W, H - y0);
  for (let i = 0; i < 70; i++) {
    const y = y0 + 14 + (i * 53) % (H - y0 - 30);
    const x = ((i * 211) + Math.sin(T() * 0.7 + i) * 26 + W) % W;
    const len = 26 + (i % 5) * 16;
    ctx.strokeStyle = i % 6 === 0 ? "rgba(255,196,110,0.55)" : "rgba(170,205,235,0.35)";
    ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
  }
}
function planks(x, y, w, h, toneA, toneB) {
  ctx.fillStyle = toneA; ctx.fillRect(x, y, w, h);
  const rows = Math.max(3, Math.round(h / 34));
  for (let i = 0; i <= rows; i++) {
    ctx.strokeStyle = toneB; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y + (h / rows) * i); ctx.lineTo(x + w, y + (h / rows) * i); ctx.stroke();
  }
  for (let i = 0; i < w / 130; i++) {
    ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + i * 130 + 40, y); ctx.lineTo(x + i * 130 + 40, y + h); ctx.stroke();
  }
}

// ---- characters -------------------------------------------------------------
function drawNia(x, y, facing, walking) {
  const bob = walking ? Math.abs(Math.sin(hero.walkPhase)) * 7 : Math.sin(T() * 1.6) * 2;
  const swing = walking ? Math.sin(hero.walkPhase) * 20 : 0;
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(facing, 1);
  ellipse(0, bob + 6, 52, 11, "rgba(0,0,0,0.35)");
  // boots and legs
  ctx.strokeStyle = "#33415c"; ctx.lineWidth = 17; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-6, -92); ctx.lineTo(-10 + swing, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -92); ctx.lineTo(14 - swing, -8); ctx.stroke();
  ctx.fillStyle = "#20242e";
  rr(-26 + swing, -14, 34, 13, 6); ctx.fill(); rr(-2 - swing, -14, 34, 13, 6); ctx.fill();
  // yellow raincoat
  poly([[-34, -196], [34, -196], [46, -78], [-46, -78]], "#f2b33d");
  poly([[-34, -196], [0, -196], [-4, -78], [-46, -78]], "#e09a26");
  ctx.fillStyle = "#c97f16"; ctx.fillRect(-46, -96, 92, 12);
  // arms
  ctx.strokeStyle = "#eaa72e"; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(-30, -182); ctx.lineTo(-48 - swing * 0.6, -104); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, -182); ctx.lineTo(50 + swing * 0.6, -104); ctx.stroke();
  ellipse(-50 - swing * 0.6, -100, 9, 9, "#e8b08a"); ellipse(52 + swing * 0.6, -100, 9, 9, "#e8b08a");
  // head, hair, scarf
  ellipse(2, -228, 30, 34, "#eebd97");
  ctx.fillStyle = "#4a2c1a";
  ctx.beginPath(); ctx.arc(-2, -240, 31, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  poly([[-30, -248], [-58, -160], [-34, -158], [-18, -226]], "#4a2c1a"); // braid side
  ellipse(14, -228, 3.4, 4.6, "#26221f"); // eye
  ctx.strokeStyle = "#a96a4a"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(16, -212, 8, 0.2, 1.5); ctx.stroke(); // smile
  ctx.fillStyle = "#b84a39"; rr(-26, -202, 58, 17, 8); ctx.fill(); // scarf
  poly([[18, -188], [38, -188], [34, -140], [20, -146]], "#a03e30");
  ctx.restore();
  if (has("lanternLit") || S.selected === "lanternLit") glow(x + facing * 56, y - 118, 150, "rgba(255,190,90,0.5)");
}
function drawBram(x, y) {
  const sway = Math.sin(T() * 1.1) * 2;
  ctx.save(); ctx.translate(x, y + sway);
  ellipse(0, 6, 56, 11, "rgba(0,0,0,0.35)");
  ctx.strokeStyle = "#2c3444"; ctx.lineWidth = 19; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-12, -100); ctx.lineTo(-16, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -100); ctx.lineTo(20, -8); ctx.stroke();
  ctx.fillStyle = "#1d212b"; rr(-34, -14, 38, 13, 6); ctx.fill(); rr(2, -14, 38, 13, 6); ctx.fill();
  poly([[-42, -212], [42, -212], [50, -88], [-50, -88]], "#33526b"); // oilskin coat
  poly([[-42, -212], [0, -212], [-4, -88], [-50, -88]], "#2a4359");
  ctx.strokeStyle = "#33526b"; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(-38, -196); ctx.lineTo(-58, -112); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(38, -196); ctx.lineTo(56, -128); ctx.stroke();
  ellipse(-60, -108, 9, 9, "#d9a37c"); ellipse(58, -124, 9, 9, "#d9a37c");
  ellipse(0, -246, 31, 35, "#dfa87e");
  poly([[-28, -238], [28, -238], [18, -176], [-18, -176]], "#d8d8dc"); // white beard
  ellipse(-11, -250, 3.6, 4.8, "#26221f"); ellipse(12, -250, 3.6, 4.8, "#26221f");
  ctx.fillStyle = "#24344d"; rr(-36, -292, 72, 20, 9); ctx.fill(); // cap
  poly([[-36, -276], [44, -276], [52, -264], [-30, -264]], "#1b2940");
  ctx.restore();
}
function drawLantern(x, y, s, lit) {
  if (lit) glow(x, y, 170 * s, "rgba(255,190,90,0.55)");
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = "#3c4657"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, -44, 17, Math.PI, 0); ctx.stroke();
  rr(-24, -34, 48, 66, 9); ctx.fillStyle = lit ? "#ffd98a" : "#aebfd2"; ctx.fill();
  ctx.strokeStyle = "#3c4657"; ctx.lineWidth = 5; rr(-24, -34, 48, 66, 9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, 32); ctx.stroke();
  if (lit) { ellipse(0, 2, 9, 17, "#fff3c4"); ellipse(0, 8, 5, 10, "#ff9d3c"); }
  ctx.fillStyle = "#3c4657"; rr(-28, -42, 56, 11, 5); ctx.fill(); rr(-28, 30, 56, 11, 5); ctx.fill();
  ctx.restore();
}
function drawItemIcon(id, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (id === "rope") {
    ctx.strokeStyle = "#c9a35f"; ctx.lineWidth = 8;
    for (const [r, dy] of [[27, 12], [22, 2], [16, -8]]) {
      ctx.beginPath(); ctx.ellipse(0, dy, r, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = "#a37f3e"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-20, 18); ctx.quadraticCurveTo(0, 30, 24, 20); ctx.stroke();
  } else if (id === "hook") {
    ctx.strokeStyle = "#d8a94e"; ctx.lineWidth = 8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-24, 30); ctx.lineTo(16, -22); ctx.stroke();
    ctx.beginPath(); ctx.arc(24, -26, 13, Math.PI * 0.8, Math.PI * 2.15); ctx.stroke();
  } else if (id === "oil") {
    poly([[-18, 30], [-14, -12], [14, -12], [18, 30]], "#7fa6b8");
    ctx.fillStyle = "#55788c"; rr(-8, -26, 16, 15, 4); ctx.fill();
    ctx.strokeStyle = "#46687c"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(14, -8); ctx.lineTo(30, -24); ctx.stroke();
  } else if (id === "matches") {
    rr(-28, -16, 56, 34, 5); ctx.fillStyle = "#c96f4a"; ctx.fill();
    ctx.fillStyle = "#f4e3c2"; rr(-28, -4, 56, 12, 3); ctx.fill();
    ctx.strokeStyle = "#e8c98a"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(8, -14); ctx.lineTo(26, -36); ctx.stroke();
    ellipse(28, -38, 6, 8, "#d64533");
  } else if (id.startsWith("lantern")) {
    drawLantern(0, 0, 0.95, id === "lanternLit");
  }
  ctx.restore();
}

// ---- rooms ------------------------------------------------------------------
function sky() {
  ctx.fillStyle = grad(0, 0, 0, 560, [[0, "#1c2a52"], [0.55, "#4a4a7d"], [0.85, "#c96f5a"], [1, "#e8975a"]]);
  ctx.fillRect(0, 0, W, 560);
  stars();
  ellipse(1330, 120, 46, 46, "#f4ecd8"); ellipse(1312, 108, 40, 40, "#26335e"); // crescent
  // gulls
  ctx.strokeStyle = "rgba(240,240,250,0.75)"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const gx = 260 + i * 230 + Math.sin(T() * 0.4 + i * 2) * 34;
    const gy = 150 + (i % 3) * 54 + Math.cos(T() * 0.9 + i) * 9;
    const flap = Math.sin(T() * 6 + i * 1.8) * 9;
    ctx.beginPath(); ctx.moveTo(gx - 24, gy + flap); ctx.quadraticCurveTo(gx, gy - 10, gx + 2, gy);
    ctx.quadraticCurveTo(gx + 8, gy - 10, gx + 28, gy + flap); ctx.stroke();
  }
}
function drawDock() {
  sky();
  // distant headland + lighthouse
  poly([[0, 528], [300, 478], [620, 528], [0, 552]], "#2c3a5e");
  poly([[96, 470], [128, 190], [178, 190], [202, 470]], "#e8e2d4");
  poly([[112, 360], [188, 360], [196, 430], [104, 430]], "#b84a39");
  poly([[122, 250], [180, 250], [186, 315], [116, 315]], "#b84a39");
  ctx.fillStyle = "#2c3444"; rr(122, 150, 62, 46, 7); ctx.fill();
  const beamA = Math.sin(T() * 0.35) * 0.5;
  ctx.save(); ctx.translate(153, 172); ctx.rotate(beamA);
  const bg = ctx.createLinearGradient(0, 0, 620, 0);
  bg.addColorStop(0, "rgba(255,236,170,0.5)"); bg.addColorStop(1, "rgba(255,236,170,0)");
  ctx.fillStyle = bg; poly([[0, -9], [620, -64], [620, 64], [0, 9]], bg); ctx.restore();
  glow(153, 172, 70, "rgba(255,236,170,0.65)");
  water(520);
  fogBands(470, 3, 0.16);
  // ferry hull behind dock
  const bobY = Math.sin(T() * 0.9) * 5;
  poly([[420, 560 + bobY], [1180, 560 + bobY], [1100, 660 + bobY], [500, 660 + bobY]], "#5d3b2e");
  ctx.fillStyle = "#7a4c38"; ctx.fillRect(420, 540 + bobY, 760, 26);
  ctx.fillStyle = "#e8e2d4"; rr(900, 440 + bobY, 210, 104, 10); ctx.fill();
  ctx.fillStyle = "#33526b"; poly([[886, 446 + bobY], [1005, 392 + bobY], [1124, 446 + bobY]], "#33526b");
  for (let i = 0; i < 3; i++) { ctx.fillStyle = "#ffd98a"; rr(926 + i * 58, 472 + bobY, 36, 40, 6); ctx.fill(); }
  ctx.strokeStyle = "#4a3428"; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(640, 545 + bobY); ctx.lineTo(640, 250 + bobY); ctx.stroke();
  if (S.flags.lanternHung) drawLantern(640, 300 + bobY, 0.9, true);
  // boathouse building
  ctx.fillStyle = "#6e4a35"; ctx.fillRect(700, 330, 330, 400);
  planks(700, 330, 330, 400, "rgba(0,0,0,0)", "rgba(0,0,0,0.22)");
  poly([[676, 338], [865, 232], [1054, 338]], "#46322c");
  ctx.fillStyle = "#54382a"; rr(762, 400, 146, 330, 8); ctx.fill();
  ctx.strokeStyle = "#33241c"; ctx.lineWidth = 5; rr(762, 400, 146, 330, 8); ctx.stroke();
  ellipse(884, 570, 9, 9, "#d8a94e");
  ctx.fillStyle = "#ffd98a"; rr(946, 420, 62, 74, 7); ctx.fill();
  ctx.strokeStyle = "#46322c"; ctx.lineWidth = 6; rr(946, 420, 62, 74, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(977, 420); ctx.lineTo(977, 494); ctx.stroke();
  glow(977, 457, 90, "rgba(255,200,110,0.4)");
  ctx.fillStyle = "#f4e3c2"; ctx.font = "700 30px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("BOATHOUSE", 865, 382);
  // dock boards
  planks(0, 690, W, 210, "#7a5a3e", "#5d4330");
  ctx.fillStyle = "rgba(255,190,110,0.13)"; ctx.fillRect(0, 690, W, 16);
  for (const px of [120, 520, 1120, 1500]) { ctx.fillStyle = "#4c3828"; rr(px, 640, 34, 130, 8); ctx.fill(); }
  // gangplank
  poly([[470, 730], [700, 640], [716, 668], [500, 762]], "#8a6849");
  // rope coil
  if (!has("rope") && !S.flags.ropeUsed) drawItemIcon("rope", 382, 700, 1.7);
  // glint in water
  if (!S.flags.lanternFound) {
    const pulse = 0.6 + 0.4 * Math.sin(T() * 3);
    glow(248, 606, 66, `rgba(255,210,120,${0.4 * pulse})`);
    ctx.strokeStyle = `rgba(255,224,150,${pulse})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(248, 612, 58 + Math.sin(T() * 2) * 8, 14, 0, 0, Math.PI * 2); ctx.stroke();
    drawLantern(248, 604, 0.55, false);
  }
  // harbour bell post
  ctx.fillStyle = "#4c3828"; rr(1428, 420, 26, 300, 8); ctx.fill(); rr(1368, 404, 150, 24, 9); ctx.fill();
  const swingB = S.won ? Math.sin(T() * 5) * 0.16 : Math.sin(T() * 0.8) * 0.03;
  ctx.save(); ctx.translate(1441, 428); ctx.rotate(swingB);
  poly([[-42, 66], [-30, 6], [30, 6], [42, 66]], "#c9a35f");
  ellipse(0, 74, 15, 12, "#a37f3e"); ctx.restore();
  drawBram(1172, 748);
  fogBands(620, 2, 0.1);
}
function drawBoathouse() {
  ctx.fillStyle = grad(0, 0, 0, H, [[0, "#4a382c"], [1, "#33261e"]]); ctx.fillRect(0, 0, W, H);
  planks(0, 0, W, 720, "rgba(0,0,0,0)", "rgba(0,0,0,0.28)");
  planks(0, 720, W, 180, "#6b4e36", "#4e3826");
  // beams
  ctx.fillStyle = "#3a2a20"; ctx.fillRect(0, 60, W, 34);
  for (const bx of [240, 760, 1280]) ctx.fillRect(bx, 0, 30, 720);
  // window with fog
  ctx.fillStyle = "#9db4cc"; rr(430, 230, 240, 200, 10); ctx.fill();
  ctx.fillStyle = "rgba(230,238,248,0.55)";
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(480 + i * 60 + Math.sin(T() * 0.3 + i) * 16, 300 + i * 30, 90, 26, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = "#3a2a20"; ctx.lineWidth = 12; rr(430, 230, 240, 200, 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(550, 230); ctx.lineTo(550, 430); ctx.moveTo(430, 330); ctx.lineTo(670, 330); ctx.stroke();
  // door
  ctx.fillStyle = "#54382a"; rr(66, 390, 132, 340, 8); ctx.fill();
  ctx.strokeStyle = "#33241c"; ctx.lineWidth = 5; rr(66, 390, 132, 340, 8); ctx.stroke();
  ellipse(176, 566, 8, 8, "#d8a94e");
  // shelves with jars, cans, coils
  for (const sy of [250, 420]) {
    ctx.fillStyle = "#5d4330"; ctx.fillRect(1080, sy + 96, 440, 18);
  }
  const jarCols = ["#7fa6b8", "#c96f4a", "#8fae7a", "#c9a35f", "#a38fc2"];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = jarCols[i]; rr(1106 + i * 82, 262, 52, 84, 12); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.28)"; rr(1114 + i * 82, 272, 13, 62, 6); ctx.fill();
  }
  drawItemIcon("rope", 1160, 470, 1.25); drawItemIcon("rope", 1300, 470, 1.0);
  ctx.fillStyle = "#7fa6b8"; rr(1408, 438, 58, 78, 10); ctx.fill();
  // tide chart (over shelf area right, drawn as pinned paper)
  ctx.save(); ctx.translate(1330, 370); ctx.rotate(-0.02);
  ctx.fillStyle = "#f0e4c8"; rr(-150, -108, 300, 216, 6); ctx.fill();
  ctx.strokeStyle = "#b8a67e"; ctx.lineWidth = 4; rr(-150, -108, 300, 216, 6); ctx.stroke();
  ctx.strokeStyle = "#5d7d9c"; ctx.lineWidth = 4; ctx.beginPath();
  for (let x = -128; x <= 128; x += 8) ctx.lineTo(x, Math.sin(x * 0.045) * 34 + 18);
  ctx.stroke();
  ctx.fillStyle = "#6b5636"; ctx.font = "700 25px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("TIDE CHART", 0, -66);
  ctx.font = "20px Georgia, serif"; ctx.fillText("last boat · fog · bell", 0, 88);
  ellipse(-132, -92, 8, 8, "#b84a39"); ellipse(132, -92, 8, 8, "#b84a39");
  ctx.restore();
  // hook on wall
  if (!has("hook")) {
    ctx.strokeStyle = "#d8a94e"; ctx.lineWidth = 11; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(286, 640); ctx.lineTo(286, 340); ctx.stroke();
    ctx.beginPath(); ctx.arc(312, 322, 27, Math.PI * 0.75, Math.PI * 2.1); ctx.stroke();
    glow(300, 470, 80, "rgba(255,210,120,0.22)");
  }
  // oil can on a stool
  ctx.fillStyle = "#4e3826"; rr(556, 640, 150, 20, 7); ctx.fill();
  rr(578, 660, 18, 70, 6); ctx.fill(); rr(664, 660, 18, 70, 6); ctx.fill();
  if (!has("oil")) drawItemIcon("oil", 626, 596, 1.65);
  // crate
  ctx.fillStyle = "#8a6849"; rr(906, 570, 228, 160, 8); ctx.fill();
  planks(906, 570, 228, 160, "rgba(0,0,0,0)", "rgba(0,0,0,0.3)");
  ctx.strokeStyle = "#5d4330"; ctx.lineWidth = 9; rr(906, 570, 228, 160, 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(906, 570); ctx.lineTo(1134, 730); ctx.moveTo(1134, 570); ctx.lineTo(906, 730); ctx.stroke();
  ctx.fillStyle = "#46322c"; ctx.font = "700 27px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("MATCHES · TEA", 1020, 660);
  // hanging lamp
  ctx.strokeStyle = "#2c211a"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(820, 94); ctx.lineTo(820, 190); ctx.stroke();
  drawLantern(820, 238, 1.05, true);
  glow(820, 238, 330, "rgba(255,190,90,0.34)");
}
function drawDeck() {
  sky(); water(500); fogBands(440, 4, 0.2);
  // distant last boat
  const boatX = S.won ? 1180 : 1330, boatY = 512 + Math.sin(T() * 0.8) * 4;
  poly([[boatX - 90, boatY], [boatX + 90, boatY], [boatX + 58, boatY + 34], [boatX - 58, boatY + 34]], "#31435f");
  ctx.strokeStyle = "#31435f"; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(boatX, boatY); ctx.lineTo(boatX, boatY - 86); ctx.stroke();
  drawLantern(boatX, boatY - 96, 0.55, true);
  // deck
  planks(0, 700, W, 200, "#7a5a3e", "#5d4330");
  ctx.fillStyle = "#5d3b2e"; ctx.fillRect(0, 668, W, 40);
  ctx.fillStyle = "#7a4c38"; ctx.fillRect(0, 668, W, 12);
  for (let x = 60; x < W; x += 150) { ctx.fillStyle = "#4c3828"; rr(x, 612, 20, 66, 7); ctx.fill(); }
  ctx.strokeStyle = "#c9a35f"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(0, 626); ctx.lineTo(W, 626); ctx.stroke();
  // cabin + wheel
  ctx.fillStyle = "#e8e2d4"; rr(1240, 430, 300, 280, 12); ctx.fill();
  poly([[1224, 438], [1390, 356], [1556, 438]], "#33526b");
  ctx.fillStyle = "#ffd98a"; rr(1290, 486, 70, 84, 8); ctx.fill(); rr(1400, 486, 70, 84, 8); ctx.fill();
  glow(1380, 528, 130, "rgba(255,200,110,0.35)");
  ctx.save(); ctx.translate(1392, 606); ctx.rotate(Math.sin(T() * 0.5) * 0.05);
  ctx.strokeStyle = "#6b4e36"; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * -92, Math.sin(a) * -92);
    ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 92); ctx.stroke();
  }
  ellipse(0, 0, 17, 17, "#c9a35f"); ctx.restore();
  // mast + rigging
  ctx.strokeStyle = "#4a3428"; ctx.lineWidth = 17; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(806, 710); ctx.lineTo(806, 150); ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(230,225,210,0.65)";
  ctx.beginPath(); ctx.moveTo(806, 160); ctx.lineTo(240, 660); ctx.moveTo(806, 160); ctx.lineTo(1420, 640); ctx.stroke();
  ctx.strokeStyle = "#3c4657"; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(806, 300, 24, Math.PI * 0.1, Math.PI * 1.35); ctx.stroke();
  if (S.flags.lanternHung) drawLantern(806, 356, 1.25, true);
  else { ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.font = "italic 24px Georgia, serif"; ctx.textAlign = "center"; ctx.fillText("empty hook", 806, 352); }
  // cleat + rope
  ctx.fillStyle = "#3c4657"; rr(356, 686, 96, 26, 10); ctx.fill();
  rr(388, 656, 30, 40, 9); ctx.fill();
  if (S.flags.ropeUsed) {
    ctx.strokeStyle = "#c9a35f"; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.ellipse(404, 684, 66, 24, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(404, 684); ctx.quadraticCurveTo(280, 620, 130, 648); ctx.stroke();
  }
  // ferry bell on post
  ctx.fillStyle = "#4c3828"; rr(1148, 470, 24, 250, 8); ctx.fill(); rr(1092, 452, 140, 22, 9); ctx.fill();
  const swingB = S.won ? Math.sin(T() * 5) * 0.18 : Math.sin(T() * 0.8 + 1) * 0.03;
  ctx.save(); ctx.translate(1160, 474); ctx.rotate(swingB);
  poly([[-46, 74], [-32, 6], [32, 6], [46, 74]], "#c9a35f");
  ellipse(0, 82, 16, 13, "#a37f3e"); ctx.restore();
  // gangplank to shore
  poly([[40, 756], [268, 660], [284, 690], [80, 792]], "#8a6849");
  fogBands(600, 2, 0.12);
}

// ---- interface ---------------------------------------------------------------
const VERB_BOX = { x: 36, y: 768, w: 118, h: 52, gap: 12 };
const INV_BOX = { x: 580, y: 768, slot: 92, gap: 12 };
function verbAt(x, y) {
  for (let i = 0; i < VERBS.length; i++) {
    const bx = VERB_BOX.x + i * (VERB_BOX.w + VERB_BOX.gap);
    if (x >= bx && x <= bx + VERB_BOX.w && y >= VERB_BOX.y && y <= VERB_BOX.y + VERB_BOX.h) return VERBS[i];
  }
  return null;
}
function invAt(x, y) {
  for (let i = 0; i < S.inventory.length; i++) {
    const bx = INV_BOX.x + i * (INV_BOX.slot + INV_BOX.gap);
    if (x >= bx && x <= bx + INV_BOX.slot && y >= INV_BOX.y && y <= INV_BOX.y + INV_BOX.slot) return S.inventory[i];
  }
  return null;
}
function sentence() {
  const h = S.hover ? HOTSPOTS.find(v => v.id === S.hover) : null;
  const item = S.selected ? ITEMS[S.selected].name : null;
  if (item && h) return "Use " + item + " with " + h.label;
  if (item) return "Use " + item + " with …";
  if (h) return (S.verb[0].toUpperCase() + S.verb.slice(1)) + " " + h.label;
  return { look: "Look at …", talk: "Talk to …", take: "Take …", use: "Use …" }[S.verb];
}
function drawUI() {
  // sentence bar
  ctx.fillStyle = "rgba(16,22,40,0.78)"; rr(430, 706, 740, 48, 24); ctx.fill();
  ctx.fillStyle = "#f4e9d2"; ctx.font = "600 27px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText(sentence(), 800, 739);
  // verbs
  VERBS.forEach((v, i) => {
    const bx = VERB_BOX.x + i * (VERB_BOX.w + VERB_BOX.gap);
    ctx.fillStyle = S.verb === v ? "#c96f4a" : "rgba(24,32,54,0.88)";
    rr(bx, VERB_BOX.y, VERB_BOX.w, VERB_BOX.h, 14); ctx.fill();
    ctx.strokeStyle = "rgba(244,233,210,0.5)"; ctx.lineWidth = 2; rr(bx, VERB_BOX.y, VERB_BOX.w, VERB_BOX.h, 14); ctx.stroke();
    ctx.fillStyle = "#fbf3df"; ctx.font = "700 25px Georgia, serif";
    ctx.fillText(v[0].toUpperCase() + v.slice(1), bx + VERB_BOX.w / 2, VERB_BOX.y + 35);
  });
  // inventory strip
  ctx.fillStyle = "rgba(16,22,40,0.72)"; rr(INV_BOX.x - 18, INV_BOX.y - 14, 760, 120, 20); ctx.fill();
  for (let i = 0; i < 7; i++) {
    const bx = INV_BOX.x + i * (INV_BOX.slot + INV_BOX.gap);
    ctx.fillStyle = "rgba(255,251,240,0.1)"; rr(bx, INV_BOX.y, INV_BOX.slot, INV_BOX.slot, 14); ctx.fill();
    const id = S.inventory[i];
    if (id) {
      if (S.selected === id) { ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 5; rr(bx, INV_BOX.y, INV_BOX.slot, INV_BOX.slot, 14); ctx.stroke(); }
      drawItemIcon(id, bx + INV_BOX.slot / 2, INV_BOX.y + INV_BOX.slot / 2 + 4, 1.05);
    }
  }
  // dialogue
  if (S.dialogue && T() < S.dialogue.until) {
    const lines = wrap(S.dialogue.line, 62);
    const bh = 64 + lines.length * 36;
    ctx.fillStyle = "rgba(18,24,44,0.92)"; rr(300, 44, 1000, bh, 22); ctx.fill();
    ctx.strokeStyle = "rgba(255,209,102,0.65)"; ctx.lineWidth = 3; rr(300, 44, 1000, bh, 22); ctx.stroke();
    ctx.fillStyle = "#ffd166"; ctx.font = "700 26px Georgia, serif"; ctx.textAlign = "left";
    ctx.fillText(S.dialogue.speaker, 340, 88);
    ctx.fillStyle = "#fbf3df"; ctx.font = "29px Georgia, serif";
    lines.forEach((l, i) => ctx.fillText(l, 340, 130 + i * 36));
  }
  if (S.toast && T() < S.toast.until && !S.dialogue) {
    ctx.fillStyle = "rgba(18,24,44,0.85)"; rr(560, 52, 480, 58, 29); ctx.fill();
    ctx.fillStyle = "#f4e9d2"; ctx.font = "italic 600 28px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText(S.toast.text, 800, 90);
  }
  // hover highlight
  const h = S.hover ? HOTSPOTS.find(v => v.id === S.hover) : null;
  if (h && h.room === S.room) {
    ctx.strokeStyle = "rgba(255,209,102,0.85)"; ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 9]); rr(h.rect[0], h.rect[1], h.rect[2], h.rect[3], 18); ctx.stroke(); ctx.setLineDash([]);
  }
}
function wrap(text, max) {
  const words = text.split(" "), lines = []; let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max) { lines.push(cur.trim()); cur = w; }
    else cur += " " + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
function drawTitle() {
  ctx.fillStyle = "rgba(10,14,30,0.45)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd98a"; ctx.font = "700 92px Georgia, serif";
  ctx.fillText("The Last Ferry Bell", 800, 300);
  ctx.fillStyle = "#f4e9d2"; ctx.font = "italic 34px Georgia, serif";
  ctx.fillText("Fog is coming. The lantern is in the water. The last boat is listening.", 800, 362);
  ctx.font = "600 30px Georgia, serif";
  ctx.fillText("Click to begin · Look / Talk / Take / Use · combine objects in your inventory", 800, 452);
  drawLantern(800, 580, 1.5, true);
}
function drawHelp() {
  ctx.fillStyle = "rgba(10,14,30,0.82)"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fbf3df"; ctx.textAlign = "left"; ctx.font = "700 44px Georgia, serif";
  ctx.fillText("How to play", 420, 220);
  ctx.font = "30px Georgia, serif";
  const rows = [
    "Click a hotspot to walk there and use the chosen verb.",
    "Right-click looks instantly. Keys 1–4 choose verbs.",
    "Click an inventory object, then another object or a hotspot, to combine.",
    "Tab cycles hotspots, Enter uses one, arrows or A/D walk.",
    "H help · M mute · R restart. Talk to Captain Bram — he knows the harbour.",
  ];
  rows.forEach((r, i) => ctx.fillText(r, 420, 300 + i * 58));
}
function drawWon() {
  ctx.fillStyle = "rgba(10,14,30,0.38)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd98a"; ctx.font = "700 76px Georgia, serif";
  ctx.fillText("The last boat finds the light", 800, 250);
  ctx.fillStyle = "#f4e9d2"; ctx.font = "italic 33px Georgia, serif";
  ctx.fillText("Lantern lit, ferry tied fast, bell rung true. Press R to play again.", 800, 316);
}
function drawCursor() {
  if (!mouse.inside) return;
  const { x, y } = mouse;
  glow(x, y, 44, "rgba(255,214,140,0.35)");
  ctx.strokeStyle = "#fff3d6"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 17, y); ctx.lineTo(x - 6, y); ctx.moveTo(x + 6, y); ctx.lineTo(x + 17, y);
  ctx.moveTo(x, y - 17); ctx.lineTo(x, y - 6); ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 17);
  ctx.stroke();
  ellipse(x, y, 3.4, 3.4, "#ffd166");
}
function render() {
  ctx.clearRect(0, 0, W, H);
  if (S.room === "dock") drawDock();
  else if (S.room === "boathouse") drawBoathouse();
  else drawDeck();
  drawNia(hero.x, hero.y, hero.facing, hero.moving);
  drawUI();
  if (S.title) drawTitle();
  if (S.help) drawHelp();
  if (S.won) drawWon();
  drawCursor();
}

// ---- input -------------------------------------------------------------------
function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / W, r.height / H);
  const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
  return { x: (ev.clientX - r.left - ox) / scale, y: (ev.clientY - r.top - oy) / scale };
}
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
function fit() {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
}
window.addEventListener("resize", resize); resize();

canvas.addEventListener("pointermove", (ev) => {
  const p = toGame(ev); mouse.x = p.x; mouse.y = p.y; mouse.inside = true;
  const h = hotspotAt(p.x, p.y);
  S.hover = h ? h.id : null;
});
canvas.addEventListener("pointerleave", () => { mouse.inside = false; S.hover = null; });
canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());
canvas.addEventListener("pointerdown", (ev) => {
  audio();
  const p = toGame(ev); mouse.x = p.x; mouse.y = p.y;
  if (S.title) { S.title = false; say("Nia", "Dusk, fog, and a lantern in the water. Captain Bram will know where to start."); return; }
  if (S.help) { S.help = false; return; }
  const v = verbAt(p.x, p.y);
  if (v) { S.verb = v; S.selected = null; chime(500); return; }
  const inv = invAt(p.x, p.y);
  if (inv) {
    if (S.selected && S.selected !== inv) { combine(S.selected, inv); S.selected = null; }
    else S.selected = S.selected === inv ? null : inv;
    return;
  }
  const h = hotspotAt(p.x, p.y);
  if (h) {
    const verb = ev.button === 2 ? "look" : S.verb;
    const item = verb === "use" ? S.selected : null;
    S.walkTarget = h.walkX;
    S.pending = { verb, id: h.id, item };
    if (Math.abs(hero.x - h.walkX) < 26) { S.pending = null; S.walkTarget = null; applyVerb(verb, h.id, item); if (item) S.selected = null; }
    return;
  }
  if (p.y > 560 && p.y < 700) { S.walkTarget = Math.max(120, Math.min(1480, p.x)); S.pending = null; }
});
let tabIndex = -1;
window.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  if (S.title) { S.title = false; return; }
  if (k >= "1" && k <= "4") { S.verb = VERBS[Number(k) - 1]; S.selected = null; }
  else if (k === "h") S.help = !S.help;
  else if (k === "m") { S.muted = !S.muted; toast(S.muted ? "Sound off" : "Sound on"); }
  else if (k === "r") { const muted = S.muted; S = freshState(); S.title = false; S.muted = muted; hero.x = 620; }
  else if (k === "arrowleft" || k === "a") { S.walkTarget = Math.max(120, hero.x - 190); S.pending = null; }
  else if (k === "arrowright" || k === "d") { S.walkTarget = Math.min(1480, hero.x + 190); S.pending = null; }
  else if (k === "tab") {
    ev.preventDefault();
    const list = roomHotspots(); tabIndex = (tabIndex + 1) % list.length;
    S.hover = list[tabIndex].id; mouse.x = list[tabIndex].rect[0] + list[tabIndex].rect[2] / 2;
    mouse.y = list[tabIndex].rect[1] + 30; mouse.inside = true;
  } else if (k === "enter" && S.hover) {
    const h = HOTSPOTS.find(v => v.id === S.hover);
    S.walkTarget = h.walkX; S.pending = { verb: S.verb, id: h.id, item: S.verb === "use" ? S.selected : null };
  }
});

// ---- screenshot staging (?shot=cover|dialogue|boathouse|finale) --------------
// Each shot drives the real puzzle logic, then poses Nia, so every frame is
// the game itself at a true moment of the story.
function stageShot(name) {
  S.title = false;
  if (name === "cover") {
    applyVerb("take", "rope", null);
    S.room = "boathouse"; applyVerb("take", "hook", null); S.room = "dock";
    hero.x = 560; hero.facing = 1; S.hover = "glint"; S.selected = "hook";
    mouse.x = 248; mouse.y = 600; mouse.inside = true;
    say("Nia", "Something brass winks under the black water. The boat hook should reach it.");
  } else if (name === "dialogue") {
    applyVerb("take", "rope", null);
    S.room = "boathouse"; applyVerb("take", "hook", null); S.room = "dock";
    hero.x = 990; hero.facing = 1; S.hover = "bram";
    mouse.x = 1172; mouse.y = 520; mouse.inside = true;
    talkBram();
  } else if (name === "boathouse") {
    S.room = "boathouse";
    applyVerb("take", "hook", null); applyVerb("take", "oil", null); applyVerb("take", "crate", null);
    hero.x = 820; hero.facing = -1; S.hover = "crate"; S.selected = "matches";
    mouse.x = 1020; mouse.y = 640; mouse.inside = true;
    say("Nia", "Hook, oil, matches. Everything a drowned lantern could ask for.");
  } else if (name === "finale") {
    S.room = "boathouse";
    applyVerb("take", "hook", null); applyVerb("take", "oil", null); applyVerb("take", "crate", null);
    S.room = "dock"; applyVerb("take", "rope", null);
    applyVerb("use", "glint", "hook"); combine("oil", "lantern"); combine("matches", "lanternFull");
    S.room = "deck"; applyVerb("use", "cleat", "rope"); applyVerb("use", "mast", "lanternLit");
    hero.x = 980; hero.facing = 1; S.hover = "ferryBell";
    mouse.x = 1160; mouse.y = 540; mouse.inside = true;
    ringBell();
  }
  S.dialogue.until = Number.MAX_SAFE_INTEGER;
}

// ---- main loop -----------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  S.time += dt;
  if (S.walkTarget !== null && !S.title) {
    const dx = S.walkTarget - hero.x;
    if (Math.abs(dx) < 8) {
      hero.moving = false; S.walkTarget = null;
      if (S.pending) { const p = S.pending; S.pending = null; applyVerb(p.verb, p.id, p.item); if (p.item) S.selected = null; }
    } else {
      hero.moving = true; hero.facing = dx > 0 ? 1 : -1;
      hero.x += Math.sign(dx) * Math.min(Math.abs(dx), 330 * dt);
      hero.walkPhase += dt * 11;
    }
  } else hero.moving = false;
  if (S.dialogue && S.time > S.dialogue.until) S.dialogue = null;
  fit(); render();
  requestAnimationFrame(frame);
}
const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);
requestAnimationFrame(frame);
