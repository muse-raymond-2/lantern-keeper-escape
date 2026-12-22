// The Lantern Keeper's Last Shift — an original point-and-click escape room.
// One room, three locks: a brass padlock, a 3-digit keypad, and a moon dial.
// The clue is hidden in plain sight in the harbour painting: 3 bells, 1 gull, 4 waves.
// Everything is drawn in code on a 1280x720 canvas; no assets, no network.
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const S = {
  started: false, won: false, startAt: 0, elapsed: 0, hints: 0,
  inv: [],            // 'brass-key' | 'note' | 'oil-can'
  chain: false,       // padlock open
  keypad: false,      // keypad lock open
  dial: false,        // moon dial lock open
  dialPos: 1,         // 0..7, moon aligns at 0 (top)
  padOpen: false,     // keypad panel shown
  padEntry: '',
  rugLifted: false, drawerOpen: false, lampLit: true,
  msg: 'Dawn is coming. Three locks stand between you and the shore.',
  msgAt: 0, shake: 0, hover: null,
};
if (shot === 'start') { /* title screen */ }
if (shot === 'room') {
  S.started = true; S.startAt = performance.now() - 52000;
  S.inv = ['brass-key', 'note']; S.rugLifted = true; S.drawerOpen = true; S.chain = true;
  S.msg = 'Chain open. The painting counts: 3 bells, 1 gull, 4 waves.';
}
if (shot === 'play') {
  S.started = true; S.startAt = performance.now() - 94000;
  S.inv = ['brass-key', 'note']; S.rugLifted = true; S.drawerOpen = true;
  S.chain = true; S.padOpen = true; S.padEntry = '31'; S.dialPos = 6;
  S.msg = 'The painting counts it out: bells, gull, waves…';
}
if (shot === 'end') {
  S.started = true; S.won = true; S.elapsed = 187;
  S.inv = ['brass-key', 'note', 'oil-can'];
  S.chain = S.keypad = S.dial = true; S.rugLifted = true; S.drawerOpen = true;
  S.msg = 'You step into the first light of morning.';
}

// ---------- tiny synth ----------
let AC = null;
function tone(f, d = 0.12, type = 'sine', g = 0.05, when = 0) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime + when, o = AC.createOscillator(), v = AC.createGain();
    o.type = type; o.frequency.value = f;
    v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(v).connect(AC.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* silent */ }
}
const snd = {
  click: () => tone(660, 0.06, 'triangle'),
  pick: () => { tone(880, 0.1, 'triangle'); tone(1320, 0.14, 'triangle', 0.04, 0.07); },
  unlock: () => { tone(523, 0.12, 'triangle'); tone(784, 0.16, 'triangle', 0.05, 0.1); tone(1046, 0.22, 'sine', 0.05, 0.2); },
  wrong: () => tone(160, 0.2, 'sawtooth', 0.03),
  dial: () => tone(440 + S.dialPos * 40, 0.07, 'square', 0.02),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.05, i * 0.14)),
};

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function fill(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function circ(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
function text(s, x, y, size = 20, c = '#f3e9d2', align = 'left', weight = '600') {
  ctx.fillStyle = c; ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function glow(x, y, r, c) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function say(m) { S.msg = m; S.msgAt = performance.now(); document.getElementById('status').textContent = m; }
function locksOpen() { return (S.chain ? 1 : 0) + (S.keypad ? 1 : 0) + (S.dial ? 1 : 0); }
function fmt(sec) { return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`; }

// ---------- the room ----------
function drawRoom(t) {
  // wall + floor
  const wall = ctx.createLinearGradient(0, 0, 0, 560);
  wall.addColorStop(0, '#274b5c'); wall.addColorStop(1, '#1b3547');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, 560);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
  for (let x = 80; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 560); ctx.stroke(); }
  const floor = ctx.createLinearGradient(0, 560, 0, 720);
  floor.addColorStop(0, '#5a4030'); floor.addColorStop(1, '#3c2a1e');
  ctx.fillStyle = floor; ctx.fillRect(0, 560, W, 160);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(i * 160 - 40, 720); ctx.lineTo(i * 140 + 60, 560); ctx.stroke(); }
  fill(0, 552, W, 10, '#12242f');

  drawWindow(t);
  drawPainting();
  drawShelf();
  drawDesk(t);
  drawRug();
  drawDoor(t);
  drawCoat();
}

function drawWindow(t) {
  const x = 70, y = 80, w = 300, h = 330;
  fill(x - 12, y - 12, w + 24, h + 24, '#0f2233');
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, S.won ? '#f7c873' : '#0d2b45');
  sky.addColorStop(0.62, S.won ? '#f2a65a' : '#155263');
  sky.addColorStop(1, S.won ? '#e8836b' : '#0e3a4d');
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
  // moon / sun
  circ(x + 228, y + 74, 30, S.won ? '#fff3c4' : '#f4ecd8');
  if (!S.won) circ(x + 216, y + 66, 26, '#0d2b45');
  // stars
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 40; i++) {
    const sx = x + ((i * 73) % w), sy = y + ((i * 41) % 180);
    ctx.globalAlpha = S.won ? 0.15 : 0.35 + 0.4 * Math.abs(Math.sin(t / 900 + i));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // sea + lighthouse beam
  fill(x, y + 232, w, h - 232, S.won ? '#2e7d8c' : '#0a3049');
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    for (let px = 0; px <= w; px += 12)
      ctx.lineTo(x + px, y + 248 + i * 17 + Math.sin(px / 34 + t / 500 + i) * 3);
    ctx.stroke();
  }
  const bx = x + 52, by = y + 226;
  ctx.fillStyle = '#e8e2d4'; ctx.beginPath();
  ctx.moveTo(bx - 13, by); ctx.lineTo(bx - 8, by - 92); ctx.lineTo(bx + 8, by - 92); ctx.lineTo(bx + 13, by); ctx.closePath(); ctx.fill();
  fill(bx - 11, by - 62, 22, 15, '#c94f42'); fill(bx - 10, by - 32, 20, 14, '#c94f42');
  fill(bx - 9, by - 106, 18, 15, '#22303c'); circ(bx, by - 98, 6, '#ffd873');
  const ang = Math.sin(t / 2600) * 0.5 - 0.12;
  ctx.save(); ctx.translate(bx, by - 98); ctx.rotate(ang);
  const beam = ctx.createLinearGradient(0, 0, 250, 0);
  beam.addColorStop(0, 'rgba(255,216,115,0.5)'); beam.addColorStop(1, 'rgba(255,216,115,0)');
  ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(250, -34); ctx.lineTo(250, 34); ctx.closePath(); ctx.fill();
  ctx.restore();
  // frame cross + sill plant
  fill(x + w / 2 - 5, y, 10, h, '#0f2233'); fill(x, y + h / 2 - 5, w, 10, '#0f2233');
  fill(x - 18, y + h + 12, w + 36, 14, '#17384d');
  circ(x + 44, y + h - 2, 13, '#2e7d5b'); circ(x + 62, y + h - 8, 10, '#35936b');
  fill(x + 38, y + h + 2, 22, 16, '#b45a3c');
}

function bell(x, y, s, c = '#e9b949') {
  ctx.fillStyle = c; ctx.beginPath();
  ctx.moveTo(x - s, y + s); ctx.quadraticCurveTo(x - s, y - s * 0.4, x, y - s);
  ctx.quadraticCurveTo(x + s, y - s * 0.4, x + s, y + s); ctx.closePath(); ctx.fill();
  circ(x, y + s + 3, s * 0.28, c); fill(x - s * 1.15, y + s - 2, s * 2.3, 4, c);
}

function drawPainting() {
  // THE CLUE, hidden in plain sight: 3 bells, 1 gull, 4 waves.
  const x = 430, y = 92, w = 300, h = 196;
  fill(x - 10, y - 10, w + 20, h + 20, '#8a6a35'); fill(x - 4, y - 4, w + 8, h + 8, '#c9a45c');
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#bfe0e8'); g.addColorStop(0.55, '#7fb6c9'); g.addColorStop(1, '#2e7d8c');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  circ(x + 252, y + 40, 22, '#ffdf8a');
  // 3 bells on the harbour post
  fill(x + 38, y + 46, 8, 104, '#5a4030'); fill(x + 16, y + 40, 118, 8, '#5a4030');
  bell(x + 42, y + 66, 13); bell(x + 78, y + 66, 13); bell(x + 114, y + 66, 13);
  // 1 gull
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 168, y + 62);
  ctx.quadraticCurveTo(x + 188, y + 40, x + 206, y + 60);
  ctx.quadraticCurveTo(x + 224, y + 40, x + 244, y + 62); ctx.stroke();
  circ(x + 206, y + 62, 6, '#ffffff');
  // 4 waves
  ctx.strokeStyle = '#eaf7fa'; ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    for (let px = 0; px <= w - 24; px += 8)
      ctx.lineTo(x + 12 + px, y + 122 + i * 19 + Math.sin(px / 26 + i * 1.7) * 5);
    ctx.stroke();
  }
  text('“The tide keeps time.”', x + w / 2, y + h + 30, 19, '#d9c9a3', 'center', 'italic 600');
}

function drawShelf() {
  const x = 770, y = 120;
  fill(x, y + 96, 196, 12, '#4a3423'); fill(x, y + 196, 196, 12, '#4a3423');
  const cols = ['#b45a3c', '#2e7d8c', '#e9b949', '#5b7a4e', '#7a4e7d', '#c94f42', '#3c6e91'];
  cols.forEach((c, i) => { fill(x + 12 + i * 25, y + 34 + (i % 3) * 6, 20, 62 - (i % 3) * 6, c); });
  // oil can on lower shelf (collectible flavour)
  if (!S.inv.includes('oil-can')) {
    fill(x + 30, y + 158, 34, 38, '#8a94a0'); fill(x + 40, y + 146, 14, 14, '#6b7683');
    ctx.strokeStyle = '#aeb8c2'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x + 62, y + 160); ctx.lineTo(x + 84, y + 140); ctx.stroke();
    text('oil', x + 47, y + 178, 13, '#22303c', 'center');
  }
  // ship in a bottle
  rr(x + 108, y + 150, 76, 46, 20); ctx.fillStyle = 'rgba(160,210,225,0.35)'; ctx.fill();
  ctx.strokeStyle = '#cfe8f0'; ctx.lineWidth = 2; ctx.stroke();
  fill(x + 128, y + 178, 40, 7, '#5a4030'); fill(x + 146, y + 158, 4, 22, '#5a4030');
  ctx.fillStyle = '#f3e9d2'; ctx.beginPath();
  ctx.moveTo(x + 150, y + 158); ctx.lineTo(x + 166, y + 176); ctx.lineTo(x + 150, y + 176); ctx.closePath(); ctx.fill();
}

function drawDesk(t) {
  const x = 420, y = 428;
  fill(x, y, 330, 18, '#6b4a2f'); fill(x + 14, y + 18, 18, 118, '#4a3423'); fill(x + 298, y + 18, 18, 118, '#4a3423');
  // drawer
  fill(x + 176, y + 24, 140, 52, S.drawerOpen ? '#2c1e13' : '#7a5638');
  ctx.strokeStyle = '#3c2a1e'; ctx.lineWidth = 3; ctx.strokeRect(x + 176, y + 24, 140, 52);
  circ(x + 246, y + 50, 7, '#e9b949');
  if (S.drawerOpen && !S.inv.includes('note')) {
    rr(x + 196, y + 34, 62, 34, 3); ctx.fillStyle = '#f3e9d2'; ctx.fill();
    ctx.strokeStyle = '#8a94a0'; ctx.lineWidth = 2;
    [42, 50, 58].forEach(dy => { ctx.beginPath(); ctx.moveTo(x + 204, y + dy); ctx.lineTo(x + 250, y + dy); ctx.stroke(); });
  }
  // logbook + mug
  rr(x + 96, y - 16, 92, 16, 3); ctx.fillStyle = '#7a3b2e'; ctx.fill();
  fill(x + 104, y - 13, 76, 4, '#f3e9d2');
  fill(x + 206, y - 26, 30, 26, '#2e7d8c');
  ctx.strokeStyle = '#2e7d8c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x + 242, y - 13, 10, -1.2, 1.2); ctx.stroke();
  // the lantern
  const lx = x + 52, ly = y - 6;
  if (S.lampLit) glow(lx, ly - 44, 190 + Math.sin(t / 300) * 12, 'rgba(255,190,90,0.34)');
  fill(lx - 24, ly - 8, 48, 10, '#22303c');
  rr(lx - 19, ly - 76, 38, 68, 8);
  ctx.fillStyle = S.lampLit ? 'rgba(255,205,110,0.9)' : 'rgba(120,140,155,0.5)'; ctx.fill();
  ctx.strokeStyle = '#22303c'; ctx.lineWidth = 4; ctx.stroke();
  if (S.lampLit) { circ(lx, ly - 42, 11, '#fff3c4'); circ(lx, ly - 46, 6, '#ff9d45'); }
  ctx.strokeStyle = '#22303c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(lx, ly - 84, 15, Math.PI, 0); ctx.stroke();
  // chair
  fill(x + 118, y + 74, 86, 14, '#5a4030'); fill(x + 126, y + 88, 12, 66, '#4a3423'); fill(x + 184, y + 88, 12, 66, '#4a3423');
  fill(x + 118, y + 18, 12, 62, '#5a4030'); fill(x + 192, y + 18, 12, 62, '#5a4030');
}

function drawRug() {
  const x = 400, y = 592;
  ctx.save(); ctx.translate(x + 190, y + 46); ctx.scale(1, 0.34);
  circ(0, 0, 190, '#7a3b2e'); circ(0, 0, 158, '#96503c'); circ(0, 0, 120, '#7a3b2e'); circ(0, 0, 82, '#c9a45c');
  ctx.restore();
  if (S.rugLifted) {
    ctx.fillStyle = '#96503c'; ctx.beginPath();
    ctx.moveTo(x + 300, y + 66); ctx.lineTo(x + 382, y + 30); ctx.lineTo(x + 386, y + 78); ctx.closePath(); ctx.fill();
    fill(x + 306, y + 58, 62, 18, '#3c2a1e');
  }
  if (S.rugLifted && !S.inv.includes('brass-key')) drawKey(x + 336, y + 66, 1);
}

function drawKey(x, y, s = 1, c = '#e9b949') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-0.5);
  ctx.strokeStyle = c; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(-16, 0, 10, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(30, 0); ctx.stroke();
  fill(20, 0, 6, 13, c); fill(30, 0, 6, 17, c);
  ctx.restore();
}

function drawCoat() {
  const x = 1010, y = 356;
  circ(x + 30, y, 7, '#e9b949');
  ctx.fillStyle = '#33566b'; ctx.beginPath();
  ctx.moveTo(x + 30, y + 6); ctx.lineTo(x - 6, y + 44); ctx.lineTo(x + 2, y + 168);
  ctx.lineTo(x + 58, y + 168); ctx.lineTo(x + 66, y + 44); ctx.closePath(); ctx.fill();
  fill(x + 12, y + 104, 36, 30, '#274b5c');
  ctx.strokeStyle = '#e9b949'; ctx.lineWidth = 3; ctx.strokeRect(x + 12, y + 104, 36, 30);
  fill(x + 24, y + 30, 12, 60, '#e9b949');
}

function drawDoor(t) {
  const x = 1086, y = 96, w = 158, h = 470;
  fill(x - 12, y - 12, w + 24, h + 12, '#12242f');
  if (S.won) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#ffe9b0'); g.addColorStop(0.6, '#f7b267'); g.addColorStop(1, '#e8836b');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    circ(x + w / 2, y + 150, 42, '#fff7d6');
    fill(x, y + 330, w, 140, '#2e7d8c');
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      for (let px = 0; px <= w; px += 10) ctx.lineTo(x + px, y + 356 + i * 26 + Math.sin(px / 24 + t / 400) * 3);
      ctx.stroke();
    }
    // door swung open
    ctx.fillStyle = '#4a3423'; ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 58, y + 34); ctx.lineTo(x - 58, y + h - 20); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
    glow(x + w / 2, y + 220, 260, 'rgba(255,200,110,0.35)');
    return;
  }
  const dg = ctx.createLinearGradient(x, 0, x + w, 0);
  dg.addColorStop(0, '#6b4a2f'); dg.addColorStop(0.5, '#7d5836'); dg.addColorStop(1, '#5a4030');
  ctx.fillStyle = dg; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 3;
  [40, 79, 118].forEach(dx => { ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.lineTo(x + dx, y + h); ctx.stroke(); });
  ctx.strokeRect(x + 18, y + 26, w - 36, 150); ctx.strokeRect(x + 18, y + 330, w - 36, 112);
  // round porthole window
  circ(x + w / 2, y + 100, 34, '#0d2b45');
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(x + w / 2, y + 100, 34, 0, 7); ctx.stroke();
  circ(x + w / 2 + 12, y + 86, 9, '#f4ecd8');
  // ---- lock 1: chain + brass padlock ----
  ctx.strokeStyle = S.chain ? 'rgba(160,170,180,0.35)' : '#9aa6b2'; ctx.lineWidth = 7;
  ctx.beginPath();
  if (S.chain) { ctx.moveTo(x - 4, y + 196); ctx.quadraticCurveTo(x + 30, y + 268, x + 6, y + 322); }
  else { ctx.moveTo(x - 6, y + 206); ctx.quadraticCurveTo(x + w / 2, y + 248, x + w + 6, y + 206); }
  ctx.stroke();
  const px = x + w / 2, py = y + 238;
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(px, py - 16, 17, Math.PI, S.chain ? -0.4 : 0); ctx.stroke();
  rr(px - 26, py - 16, 52, 46, 8); ctx.fillStyle = S.chain ? '#7d9b6a' : '#e9b949'; ctx.fill();
  circ(px, py + 4, 7, '#3c2a1e'); fill(px - 3, py + 4, 6, 14, '#3c2a1e');
  text(S.chain ? 'OPEN' : 'PADLOCK', px, py + 46, 14, S.chain ? '#9fd08a' : '#f3e9d2', 'center');
  // ---- lock 2: keypad ----
  const kx = x + 22, ky = y + 296;
  rr(kx, ky, 52, 70, 7); ctx.fillStyle = '#22303c'; ctx.fill();
  ctx.strokeStyle = S.keypad ? '#7d9b6a' : '#4a6a7d'; ctx.lineWidth = 3; ctx.stroke();
  fill(kx + 8, ky + 8, 36, 16, S.keypad ? '#9fd08a' : '#bfe0e8');
  text(S.keypad ? 'OK' : '•••', kx + 26, ky + 17, 14, '#12242f', 'center');
  ctx.fillStyle = '#d9e6ec';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) circ(kx + 14 + c * 12, ky + 36 + r * 11, 3.4, '#d9e6ec');
  text(S.keypad ? 'OPEN' : 'KEYPAD', kx + 20, ky + 84, 13, S.keypad ? '#9fd08a' : '#f3e9d2', 'center');
  // ---- lock 3: moon dial ----
  const dx = x + 112, dy = y + 330;
  circ(dx, dy, 34, '#22303c');
  ctx.strokeStyle = S.dial ? '#7d9b6a' : '#c9a45c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(dx, dy, 34, 0, 7); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    circ(dx + Math.cos(a) * 25, dy + Math.sin(a) * 25, 3, '#8a94a0');
  }
  const ma = (S.dialPos / 8) * Math.PI * 2 - Math.PI / 2;
  const mx = dx + Math.cos(ma) * 25, my = dy + Math.sin(ma) * 25;
  circ(mx, my, 9, '#f4ecd8'); circ(mx - 4, my - 3, 7, '#22303c');
  // target notch at top
  ctx.fillStyle = S.dial ? '#9fd08a' : '#e9b949';
  ctx.beginPath(); ctx.moveTo(dx - 7, dy - 46); ctx.lineTo(dx + 7, dy - 46); ctx.lineTo(dx, dy - 36); ctx.closePath(); ctx.fill();
  text(S.dial ? 'OPEN' : 'DIAL', dx + 4, dy + 52, 13, S.dial ? '#9fd08a' : '#f3e9d2', 'center');
  // handle
  circ(x + 18, y + 262, 9, '#c9a45c');
}

// ---------- HUD ----------
function drawHUD(t) {
  // top bar
  ctx.fillStyle = 'rgba(10,22,34,0.88)'; ctx.fillRect(0, 0, W, 58);
  text("THE LANTERN KEEPER'S LAST SHIFT", 24, 30, 21, '#f3e9d2');
  const sec = S.won ? S.elapsed : S.started ? (performance.now() - S.startAt) / 1000 : 0;
  text(`⏱ ${fmt(sec)}`, 872, 30, 21, '#bfe0e8', 'center');
  text(`🔒 ${locksOpen()} / 3 locks open`, 1010, 30, 21, locksOpen() === 3 ? '#9fd08a' : '#e9b949', 'center');
  rr(1148, 12, 108, 36, 9); ctx.fillStyle = '#2e5a6b'; ctx.fill();
  text('💡 HINT', 1202, 31, 18, '#ffffff', 'center');
  // message toast
  const age = performance.now() - S.msgAt;
  if (S.started && !S.won) {
    ctx.fillStyle = 'rgba(10,22,34,0.82)';
    rr(240, 66, 800, 42, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(233,185,73,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    text(S.msg, 640, 88, 20, '#f3e9d2', 'center', 'italic 600');
  }
  // inventory bar
  ctx.fillStyle = 'rgba(10,22,34,0.92)'; ctx.fillRect(0, 648, W, 72);
  text('INVENTORY', 24, 684, 17, '#8fb6c9');
  const slots = [
    ['brass-key', 'Brass key'], ['note', "Keeper's note"], ['oil-can', 'Oil can'],
  ];
  slots.forEach(([id, label], i) => {
    const x = 170 + i * 190, y = 658;
    rr(x, y, 172, 52, 10);
    ctx.fillStyle = S.inv.includes(id) ? '#274b5c' : 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.strokeStyle = S.inv.includes(id) ? '#e9b949' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2; ctx.stroke();
    if (S.inv.includes(id)) {
      if (id === 'brass-key') drawKey(x + 34, y + 26, 0.62);
      if (id === 'note') { rr(x + 18, y + 12, 36, 28, 3); ctx.fillStyle = '#f3e9d2'; ctx.fill(); text('3·1·4?', x + 36, y + 27, 12, '#7a3b2e', 'center'); }
      if (id === 'oil-can') { fill(x + 22, y + 16, 26, 28, '#8a94a0'); text('oil', x + 35, y + 31, 12, '#22303c', 'center'); }
      text(label, x + 104, y + 27, 17, '#f3e9d2', 'center');
    } else text('— empty —', x + 86, y + 27, 16, 'rgba(255,255,255,0.3)', 'center');
  });
  text('Click things in the room to search · keys 1-9 type on the keypad', 1256, 684, 16, '#8fb6c9', 'right');
}

function drawKeypad() {
  if (!S.padOpen || S.keypad) return;
  ctx.fillStyle = 'rgba(6,14,22,0.55)'; ctx.fillRect(0, 0, W, H);
  const x = 490, y = 168, w = 300, h = 392;
  rr(x, y, w, h, 18); ctx.fillStyle = '#1b3547'; ctx.fill();
  ctx.strokeStyle = '#e9b949'; ctx.lineWidth = 3; ctx.stroke();
  text('KEYPAD LOCK', x + w / 2, y + 36, 24, '#f3e9d2', 'center');
  text('Three digits. The room remembers.', x + w / 2, y + 66, 16, '#8fb6c9', 'center', 'italic 600');
  rr(x + 40, y + 88, w - 80, 54, 10); ctx.fillStyle = '#0d2b45'; ctx.fill();
  const shown = (S.padEntry + '___').slice(0, 3).split('').join('  ');
  text(shown, x + w / 2, y + 116, 36, '#9fe8c9', 'center');
  for (let i = 0; i < 9; i++) {
    const bx = x + 46 + (i % 3) * 76, by = y + 162 + Math.floor(i / 3) * 62;
    rr(bx, by, 62, 50, 10); ctx.fillStyle = '#2e5a6b'; ctx.fill();
    text(String(i + 1), bx + 31, by + 26, 26, '#ffffff', 'center');
  }
  rr(x + 46, y + 348, 62, 34, 9); ctx.fillStyle = '#7a3b2e'; ctx.fill();
  text('⌫', x + 77, y + 366, 20, '#ffffff', 'center');
  rr(x + 122, y + 348, 62, 34, 9); ctx.fillStyle = '#2e5a6b'; ctx.fill();
  text('0', x + 153, y + 366, 22, '#ffffff', 'center');
  rr(x + 198, y + 348, 62, 34, 9); ctx.fillStyle = '#4a3423'; ctx.fill();
  text('✕', x + 229, y + 366, 20, '#ffffff', 'center');
}

function drawTitle(t) {
  ctx.fillStyle = 'rgba(6,14,22,0.45)'; ctx.fillRect(0, 0, W, H);
  rr(290, 128, 700, 392, 22); ctx.fillStyle = 'rgba(13,35,51,0.94)'; ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3; ctx.stroke();
  bell(640, 196, 26);
  text("THE LANTERN KEEPER'S", 640, 262, 44, '#f3e9d2', 'center', '700');
  text('LAST SHIFT', 640, 312, 52, '#e9b949', 'center', '700');
  text('One room. Three locks. Dawn in minutes.', 640, 362, 22, '#bfe0e8', 'center', 'italic 600');
  text('Find the brass key · crack the keypad from the painting · align the moon dial', 640, 398, 18, '#8fb6c9', 'center');
  const pulse = 1 + Math.sin(t / 280) * 0.03;
  ctx.save(); ctx.translate(640, 462); ctx.scale(pulse, pulse);
  rr(-130, -30, 260, 60, 14); ctx.fillStyle = '#c94f42'; ctx.fill();
  text('▶  START THE SHIFT', 0, 2, 23, '#ffffff', 'center', '700');
  ctx.restore();
}

function drawWin() {
  ctx.fillStyle = 'rgba(6,14,22,0.35)'; ctx.fillRect(0, 0, W, H);
  rr(340, 196, 600, 300, 22); ctx.fillStyle = 'rgba(13,35,51,0.94)'; ctx.fill();
  ctx.strokeStyle = '#e9b949'; ctx.lineWidth = 3; ctx.stroke();
  text('🌅 YOU ESCAPED!', 640, 262, 46, '#ffd873', 'center', '700');
  text(`Out the door in ${fmt(S.elapsed)} · hints used: ${S.hints}`, 640, 322, 23, '#f3e9d2', 'center');
  text('The lantern stays lit. The shore is yours.', 640, 360, 20, '#bfe0e8', 'center', 'italic 600');
  rr(510, 398, 260, 56, 14); ctx.fillStyle = '#2e7d5b'; ctx.fill();
  text('↻  PLAY AGAIN', 640, 427, 22, '#ffffff', 'center', '700');
}

// ---------- interaction ----------
function inBox(mx, my, x, y, w, h) { return mx >= x && mx <= x + w && my >= y && my <= y + h; }
function checkWin() {
  if (locksOpen() === 3 && !S.won) {
    S.won = true; S.elapsed = (performance.now() - S.startAt) / 1000;
    say('All three locks open. You step into the first light of morning.');
    snd.win();
  }
}
function padPress(d) {
  if (d === 'back') { S.padEntry = S.padEntry.slice(0, -1); snd.click(); return; }
  if (S.padEntry.length >= 3) return;
  S.padEntry += d; tone(520 + Number(d) * 45, 0.08, 'triangle');
  if (S.padEntry.length === 3) {
    if (S.padEntry === '314') {
      S.keypad = true; S.padOpen = false;
      say('Click-clunk! The keypad lock springs open.'); snd.unlock(); checkWin();
    } else {
      say('Buzz. Wrong code — the painting counts bells, then gull, then waves.');
      snd.wrong(); S.shake = 10; S.padEntry = '';
    }
  }
}
const HINTS = [
  'Hint: something glints under the corner of the rug.',
  'Hint: count the painting — bells, gull, waves. That order is the keypad code.',
  'Hint: click the moon dial until the moon sits under the gold notch.',
  'Hint: the desk drawer and the shelf are worth a search, too.',
];
function onClick(mx, my) {
  if (!S.started) {
    if (inBox(mx, my, 510, 432, 260, 60)) {
      S.started = true; S.startAt = performance.now();
      say('Search the room. Three locks, one door, dawn coming.'); snd.click();
    }
    return;
  }
  if (S.won) { if (inBox(mx, my, 510, 398, 260, 56)) location.reload(); return; }
  if (inBox(mx, my, 1148, 12, 108, 36)) { say(HINTS[Math.min(S.hints, 3)]); S.hints++; snd.click(); return; }
  if (S.padOpen && !S.keypad) {
    const x = 490, y = 168;
    for (let i = 0; i < 9; i++) {
      const bx = x + 46 + (i % 3) * 76, by = y + 162 + Math.floor(i / 3) * 62;
      if (inBox(mx, my, bx, by, 62, 50)) { padPress(String(i + 1)); return; }
    }
    if (inBox(mx, my, x + 46, y + 348, 62, 34)) { padPress('back'); return; }
    if (inBox(mx, my, x + 122, y + 348, 62, 34)) { padPress('0'); return; }
    if (inBox(mx, my, x + 198, y + 348, 62, 34)) { S.padOpen = false; snd.click(); return; }
    return;
  }
  // door locks
  if (inBox(mx, my, 1118, 300, 100, 90)) {           // padlock
    if (S.chain) say('The padlock hangs open.');
    else if (S.inv.includes('brass-key')) {
      S.chain = true; say('The brass key turns. Chain lock open — two to go!'); snd.unlock(); checkWin();
    } else { say('A heavy brass padlock. It wants a brass key.'); snd.wrong(); }
    return;
  }
  if (inBox(mx, my, 1100, 384, 70, 96)) {            // keypad
    if (S.keypad) say('The keypad glows green: open.');
    else { S.padOpen = true; S.padEntry = ''; say('Three digits. Somewhere in this room, the count is written in plain sight.'); snd.click(); }
    return;
  }
  if (inBox(mx, my, 1156, 384, 90, 104)) {           // dial
    if (S.dial) { say('The moon sits in the notch. Dial lock open.'); return; }
    S.dialPos = (S.dialPos + 1) % 8; snd.dial();
    if (S.dialPos === 0) {
      S.dial = true; say('The moon clicks into the notch. Dial lock open!'); snd.unlock(); checkWin();
    } else say(`The dial turns… ${8 - S.dialPos} click${8 - S.dialPos === 1 ? '' : 's'} from the notch.`);
    return;
  }
  if (inBox(mx, my, 1086, 96, 170, 470)) {
    say(locksOpen() === 3 ? 'The door swings wide.' :
      `The door holds fast: ${locksOpen()} of 3 locks open.`); snd.click(); return;
  }
  // rug + key
  if (inBox(mx, my, 560, 570, 230, 80)) {
    if (!S.rugLifted) { S.rugLifted = true; say('You lift the rug corner — a brass key! Click it to take it.'); snd.click(); }
    else if (!S.inv.includes('brass-key')) {
      S.inv.push('brass-key'); say('Brass key taken. That padlock on the door looks its size.'); snd.pick();
    } else say('Just floorboards and dust under the rug now.');
    return;
  }
  // painting
  if (inBox(mx, my, 420, 82, 320, 230)) {
    say('The harbour painting: 3 bells, 1 gull, 4 waves. “The tide keeps time.”'); snd.click(); return;
  }
  // drawer + note
  if (inBox(mx, my, 596, 452, 140, 52)) {
    if (!S.drawerOpen) { S.drawerOpen = true; say('The desk drawer slides open — a folded note inside.'); snd.click(); }
    else if (!S.inv.includes('note')) {
      S.inv.push('note');
      say('Keeper’s note: “Bells first, gull second, waves last. Count the painting.”'); snd.pick();
    } else say('The drawer is empty now.');
    return;
  }
  // shelf oil can
  if (inBox(mx, my, 790, 250, 90, 80)) {
    if (!S.inv.includes('oil-can')) { S.inv.push('oil-can'); say('Oil can taken. A keeper never leaves it behind.'); snd.pick(); }
    else say('Logbooks, charts, and a ship in a bottle.');
    return;
  }
  // lantern
  if (inBox(mx, my, 440, 340, 70, 100)) {
    S.lampLit = !S.lampLit;
    say(S.lampLit ? 'The lantern flares back to life.' : 'You dim the lantern. The moon takes over.');
    snd.click(); return;
  }
  // coat
  if (inBox(mx, my, 1000, 356, 80, 180)) { say('Your oilskin coat. Pockets: lint, a fishhook, no keys.'); snd.click(); return; }
  // window
  if (inBox(mx, my, 58, 68, 330, 360)) { say('The beam sweeps the water. Dawn is close — hurry.'); snd.click(); return; }
  say('Nothing there. Try the rug, the painting, the desk — and the three locks.');
}
cv.addEventListener('click', e => {
  const r = cv.getBoundingClientRect();
  onClick((e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height);
});
addEventListener('keydown', e => {
  if (S.padOpen && !S.keypad) {
    if (/^[0-9]$/.test(e.key)) padPress(e.key);
    if (e.key === 'Backspace') padPress('back');
    if (e.key === 'Escape') S.padOpen = false;
  } else if (!S.started && (e.key === 'Enter' || e.key === ' ')) onClick(640, 462);
});

// ---------- main loop ----------
function frame(t) {
  ctx.save();
  if (S.shake > 0) { ctx.translate((Math.random() - 0.5) * S.shake, 0); S.shake *= 0.85; if (S.shake < 0.4) S.shake = 0; }
  drawRoom(t);
  ctx.restore();
  if (S.started || shot) drawHUD(t);
  drawKeypad();
  if (!S.started) drawTitle(t);
  if (S.won) drawWin();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
