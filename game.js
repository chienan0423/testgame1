const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function drawRoundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const SoundFX = {
  ctx: null,
  buffers: {},
  _loaded: false,
  files: {
    swing: './sounds/swing.wav',
    hit: './sounds/hit.wav',
    heavyHit: './sounds/heavy_hit.wav',
    magic: './sounds/magic.wav',
    breakBarrel: './sounds/break_barrel.wav'
  },
  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx && AC) this.ctx = new AC();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    if (this.ctx && !this._loaded) {
      this._loaded = true;
      Object.entries(this.files).forEach(([key, url]) => {
        fetch(url)
          .then(r => r.ok ? r.arrayBuffer() : null)
          .then(buf => buf ? this.ctx.decodeAudioData(buf) : null)
          .then(decoded => { if (decoded) this.buffers[key] = decoded; })
          .catch(() => {});
      });
    }
  },
  playBuf(key, vol = 0.85, rateJitter = 0.06) {
    if (!this.ctx || !this.buffers[key]) return false;
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = this.buffers[key];
    // 每次播放微調音高，連擊時聽起來更自然不死板
    src.playbackRate.value = 1 + (Math.random() - 0.5) * rateJitter * 2;
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.ctx.destination);
    src.start(0);
    return true;
  },
  tone(freq, dur, type = 'sine', vol = 0.08) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(); o.stop(this.ctx.currentTime + dur);
  },
  swing() { if (!this.playBuf('swing', 0.7, 0.08)) this.tone(260, 0.09, 'triangle', 0.06); },
  hit() { if (!this.playBuf('hit', 0.85, 0.08)) this.tone(150, 0.11, 'square', 0.08); },
  heavyHit() { if (!this.playBuf('heavyHit', 0.95, 0.05)) this.tone(105, 0.18, 'sawtooth', 0.1); },
  magic() { if (!this.playBuf('magic', 0.85, 0.04)) this.tone(520, 0.25, 'sine', 0.08); },
  breakBarrel() { if (!this.playBuf('breakBarrel', 0.85, 0.08)) this.tone(130, 0.14, 'square', 0.07); },
  jump() { this.tone(360, 0.12, 'sine', 0.06); },
  heal() { this.tone(660, 0.18, 'sine', 0.07); },
  equip() { this.tone(740, 0.14, 'triangle', 0.09); },
  playerHurt() { this.tone(120, 0.16, 'sawtooth', 0.08); },
  victory() { this.tone(523, 0.2); setTimeout(() => this.tone(659, 0.2), 180); setTimeout(() => this.tone(784, 0.35), 360); }
};

let scaleFactor = 1, offsetX = 0, offsetY = 0;
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = window.innerWidth, ch = window.innerHeight;
  canvas.width = cw * dpr; canvas.height = ch * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scaleFactor = Math.min(cw / VIEW_W, ch / VIEW_H);
  offsetX = (cw - VIEW_W * scaleFactor) * 0.5;
  offsetY = (ch - VIEW_H * scaleFactor) * 0.5;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// DOM
const startScreen = document.getElementById('start-screen');
const endScreen = document.getElementById('end-screen');
const hudLayer = document.getElementById('hud-layer');
const touchControls = document.getElementById('touch-controls');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnEquip = document.getElementById('btn-equip');
const btnShowcase = document.getElementById('btn-showcase');
const equipModal = document.getElementById('equip-modal');
const loadingWrap = document.getElementById('loading-wrap');
const loadingBar = document.getElementById('loading-progress-bar');
const loadingStatusText = document.getElementById('loading-status-text');
const loadingPctText = document.getElementById('loading-pct-text');
const playerHpBar = document.getElementById('player-hp-bar');
const playerHpText = document.getElementById('player-hp-text');
const playerSpBar = document.getElementById('player-sp-bar');
const enemyHud = document.getElementById('enemy-hud');
const enemyNameEl = document.getElementById('enemy-name');
const enemyHpBar = document.getElementById('enemy-hp-bar');
const enemyHpText = document.getElementById('enemy-hp-text');
const stageZoneText = document.getElementById('stage-zone-text');
const killCountEl = document.getElementById('kill-count');
const scoreTextEl = document.getElementById('score-text');
const goPrompt = document.getElementById('go-prompt');
const hudPortraitImg = document.getElementById('hud-portrait-img');
const hudPortraitSvg = document.getElementById('hud-portrait-svg');

function removeOffWhiteBg(img) {
  const off = document.createElement('canvas');
  off.width = img.naturalWidth || img.width;
  off.height = img.naturalHeight || img.height;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0);
  try {
    const imgData = octx.getImageData(0, 0, off.width, off.height);
    const d = imgData.data;
    const bgR = d[0], bgG = d[1], bgB = d[2];
    for (let i = 0; i < d.length; i += 4) {
      if (Math.abs(d[i] - bgR) < 24 && Math.abs(d[i + 1] - bgG) < 24 && Math.abs(d[i + 2] - bgB) < 24) d[i + 3] = 0;
    }
    octx.putImageData(imgData, 0, 0);
  } catch (e) {}
  return off;
}

const flashCache = new Map();
function getFlashSheet(sheet) {
  let c = flashCache.get(sheet);
  if (!c) {
    c = document.createElement('canvas');
    c.width = sheet.width; c.height = sheet.height;
    const g = c.getContext('2d');
    g.drawImage(sheet, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillRect(0, 0, c.width, c.height);
    flashCache.set(sheet, c);
  }
  return c;
}

const ASSETS = {
  bg_stage1: null, hero_actions: null, goblin_actions: null,
  bandit_actions: null, boss_actions: null, items_sheet: null,
  vfx_sheet: null, equip_sheet: null
};
let equipSheetSrc = null;
let assetsReady = false;

function updateLoadingUI(doneCount, totalCount) {
  const pct = Math.round((doneCount / totalCount) * 100);
  if (loadingBar) loadingBar.style.width = `${pct}%`;
  if (loadingPctText) loadingPctText.textContent = `${pct}%`;
  if (doneCount < totalCount) {
    btnStart.disabled = true; btnStart.textContent = '圖檔載入中...';
    if (loadingStatusText) loadingStatusText.textContent = '正在載入手繪圖檔...';
  } else {
    assetsReady = true; btnStart.disabled = false; btnStart.textContent = '開始冒險';
    btnStart.classList.add('cursor-pointer');
    if (loadingWrap) loadingWrap.classList.add('hidden');
  }
}

function loadAssetPromise(slot, candidates) {
  return new Promise((resolve) => {
    const tryNext = (idx) => {
      if (idx >= candidates.length) { resolve(false); return; }
      const img = new Image();
      img.onload = () => {
        const isPng = candidates[idx].toLowerCase().endsWith('.png');
        ASSETS[slot] = (slot === 'bg_stage1' || isPng) ? img : removeOffWhiteBg(img);
        if (slot === 'hero_actions') {
          hudPortraitImg.src = candidates[idx];
          hudPortraitImg.style.objectPosition = '6% 22%';
          hudPortraitImg.style.transform = 'scale(5.2)';
          hudPortraitImg.classList.remove('hidden');
          hudPortraitSvg.classList.add('hidden');
        }
        if (slot === 'equip_sheet') equipSheetSrc = candidates[idx];
        resolve(true);
      };
      img.onerror = () => tryNext(idx + 1);
      img.src = candidates[idx];
    };
    tryNext(0);
  });
}

async function preloadAllAssets() {
  const entries = Object.entries(ASSET_CANDIDATES);
  const total = entries.length;
  let done = 0;
  updateLoadingUI(done, total);
  await Promise.all(entries.map(([slot, list]) => loadAssetPromise(slot, list).then(() => { done++; updateLoadingUI(done, total); })));
}

// 輸入與裝備系統
const keys = {}, justPressed = {};
let ownedWeapons = new Set(['wood_staff']);
let ownedArmors = new Set(['swimsuit']);
let equippedWeaponId = 'wood_staff';
let equippedArmorId = 'swimsuit';

function getWeapon() { return EQUIPMENT_DB.weapons.find(w => w.id === equippedWeaponId) || EQUIPMENT_DB.weapons[0]; }
function getArmor() { return EQUIPMENT_DB.armors.find(a => a.id === equippedArmorId) || EQUIPMENT_DB.armors[0]; }

function buildEquipIconHTML(item) {
  if (equipSheetSrc) {
    // 3 columns x 2 rows sprite sheet using CSS background-position
    const px = item.col === 0 ? '0%' : (item.col === 1 ? '50%' : '100%');
    const py = item.row === 0 ? '0%' : '100%';
    return `<div class="equip-icon-box" style="background-image:url('${equipSheetSrc}');background-size:300% 200%;background-position:${px} ${py};background-repeat:no-repeat;"></div>`;
  }
  return `<div class="equip-icon-box text-2xl">${item.emoji}</div>`;
}

function renderEquipModal() {
  const wList = document.getElementById('equip-weapon-list');
  const aList = document.getElementById('equip-armor-list');
  wList.innerHTML = ''; aList.innerHTML = '';

  EQUIPMENT_DB.weapons.forEach(w => {
    const owned = ownedWeapons.has(w.id);
    const active = equippedWeaponId === w.id;
    const div = document.createElement('div');
    div.className = `equip-card ${active ? 'equipped' : ''} ${!owned ? 'locked' : ''}`;
    div.innerHTML = `${buildEquipIconHTML(w)}<div class="min-w-0 flex-1"><div class="text-xs font-black text-[#4a3525]">${w.name} ${active ? '<span class="text-[#3f7d3a]">[裝備中]</span>' : (!owned ? '(未獲得)' : '')}</div><div class="text-[11px] text-[#75543a]">${w.desc}</div></div>`;
    if (owned) div.onclick = () => { equippedWeaponId = w.id; SoundFX.equip(); renderEquipModal(); };
    wList.appendChild(div);
  });

  EQUIPMENT_DB.armors.forEach(a => {
    const owned = ownedArmors.has(a.id);
    const active = equippedArmorId === a.id;
    const div = document.createElement('div');
    div.className = `equip-card ${active ? 'equipped' : ''} ${!owned ? 'locked' : ''}`;
    div.innerHTML = `${buildEquipIconHTML(a)}<div class="min-w-0 flex-1"><div class="text-xs font-black text-[#4a3525]">${a.name} ${active ? '<span class="text-[#3f7d3a]">[裝備中]</span>' : (!owned ? '(未獲得)' : '')}</div><div class="text-[11px] text-[#75543a]">${a.desc}</div></div>`;
    if (owned) div.onclick = () => {
      equippedArmorId = a.id;
      const newMax = 100 + a.maxHpBonus;
      if (player) { player.maxHp = newMax; player.hp = Math.min(player.hp + 15, player.maxHp); }
      SoundFX.equip(); renderEquipModal(); updateHUD(true);
    };
    aList.appendChild(div);
  });

  const w = getWeapon(), a = getArmor();
  document.getElementById('stat-atk').textContent = w.atk;
  document.getElementById('stat-crit').textContent = `${Math.round(w.crit * 100)}%`;
  document.getElementById('stat-def').textContent = `${Math.round(a.def * 100)}%`;
  document.getElementById('stat-hp').textContent = 100 + a.maxHpBonus;
}

function togglePauseModal(forceState) {
  if (gameState !== 'playing' && gameState !== 'paused') return;
  const open = forceState !== undefined ? forceState : (gameState === 'playing');
  if (open) {
    gameState = 'paused'; releaseAllKeys();
    renderEquipModal();
    equipModal.classList.remove('hidden'); equipModal.classList.add('flex');
    btnPause.textContent = '▶ 繼續';
  } else {
    gameState = 'playing';
    equipModal.classList.add('hidden'); equipModal.classList.remove('flex');
    btnPause.textContent = '⏸ 暫停';
  }
}

btnEquip.addEventListener('click', () => togglePauseModal(true));
btnPause.addEventListener('click', () => togglePauseModal());
document.getElementById('btn-close-equip').addEventListener('click', () => togglePauseModal(false));
document.getElementById('btn-resume-equip').addEventListener('click', () => togglePauseModal(false));

window.addEventListener('keydown', (e) => {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyE' && (gameState === 'playing' || gameState === 'paused')) { togglePauseModal(); return; }
  if (!keys[e.code]) justPressed[e.code] = true;
  keys[e.code] = true;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function releaseAllKeys() {
  for (const k in keys) keys[k] = false;
  for (const k in justPressed) justPressed[k] = false;
  document.querySelectorAll('.touch-btn.active').forEach(b => b.classList.remove('active'));
}
window.addEventListener('blur', releaseAllKeys);

document.querySelectorAll('.touch-btn').forEach(btn => {
  const code = btn.getAttribute('data-key');
  const down = (e) => { e.preventDefault(); SoundFX.init(); if (!keys[code]) justPressed[code] = true; keys[code] = true; btn.classList.add('active'); };
  const up = (e) => { e.preventDefault(); keys[code] = false; btn.classList.remove('active'); };
  btn.addEventListener('touchstart', down, { passive: false });
  btn.addEventListener('touchend', up, { passive: false });
  btn.addEventListener('mousedown', down);
  btn.addEventListener('mouseup', up);
  btn.addEventListener('mouseleave', up);
  btn.addEventListener('touchcancel', up, { passive: false });
});

// 招式展示模式
let showcaseQueue = [];
let showcaseTimer = 0;
btnShowcase.addEventListener('click', () => {
  if (gameState !== 'playing') return;
  showcaseQueue = ['atk1', 'atk2', 'atk3', 'jumpkick', 'magic'];
  showcaseTimer = 0;
  player.sp = player.maxSp;
});

function rand(min, max) { return min + Math.random() * (max - min); }
function randInt(min, max) { return Math.floor(rand(min, max + 1)); }

let gameState = 'title', time = 0, hitstopTimer = 0, shakeTimer = 0, shakePower = 0;
let cameraX = 0, score = 0, kills = 0, currentZoneIndex = 0, zoneCleared = [false,false,false], zoneLocked = false, lastTargetEnemy = null, showGo = false;
let player, ZONES = [], enemies = [], props = [], pickups = [], particles = [], nextEnemyId = 1, atkBuffer = 0;
let remainingToSpawn = 0, nextSpawnTimer = 0;

function createEnemy(type, x, z) {
  const id = nextEnemyId++;
  if (type === 'goblin') return { id, type, name: '森林野性少女', x, z, y:0, vy:0, vx:0, facing:-1, hp:70, maxHp:70, state:'idle', stateTimer:0, attackCd:rand(0.8, 1.5), hitFlash:0, walkPhase:rand(0, 6), radius:38, height:SPRITE_SIZES.goblin, scoreVal:150, landSquash:0 };
  if (type === 'bandit') return { id, type, name: '粗壯山賊少女', x, z, y:0, vy:0, vx:0, facing:-1, hp:125, maxHp:125, state:'idle', stateTimer:0, attackCd:rand(1.0, 1.7), hitFlash:0, walkPhase:rand(0, 6), radius:44, height:SPRITE_SIZES.bandit, scoreVal:280, landSquash:0 };
  return { id, type:'boss', name: '戰神女酋長', x, z, y:0, vy:0, vx:0, facing:-1, hp:340, maxHp:340, state:'idle', stateTimer:0, attackCd:1.3, hitFlash:0, walkPhase:0, radius:60, height:SPRITE_SIZES.boss, scoreVal:1000, landSquash:0 };
}

function spawnRandomEnemy(zone, forceType = null) {
  const type = forceType || zone.pool[randInt(0, zone.pool.length - 1)];
  const fromRight = Math.random() < 0.72 || type === 'boss';
  const spawnX = fromRight ? zone.lockX + VIEW_W + rand(40, 140) : Math.max(40, zone.lockX - rand(40, 120));
  const spawnZ = rand(GROUND_TOP + 15, GROUND_BOTTOM - 15);
  enemies.push(createEnemy(type, spawnX, spawnZ));
  spawnDust(spawnX, spawnZ, 5);
}

function resetGame() {
  cameraX = 0; score = 0; kills = 0; currentZoneIndex = 0; zoneCleared = [false,false,false]; zoneLocked = false; showGo = false; lastTargetEnemy = null;
  shakeTimer = 0; hitstopTimer = 0; atkBuffer = 0; remainingToSpawn = 0; nextSpawnTimer = 0; showcaseQueue = []; releaseAllKeys();
  ownedWeapons = new Set(['wood_staff']); ownedArmors = new Set(['swimsuit']);
  equippedWeaponId = 'wood_staff'; equippedArmorId = 'swimsuit';
  ZONES = ZONES_TEMPLATE.map(z => ({ ...z, spawned: false }));
  player = { x:190, z:525, y:0, vy:0, facing:1, hp:100, maxHp:100, sp:100, maxSp:100, state:'idle', stateTimer:0, comboStep:0, comboWindow:0, attackHitIds:new Set(), invulnTimer:0, walkPhase:0, landSquash:0, stepTimer:0 };
  enemies = []; pickups = []; particles = [];
  props = [
    { id:1, type:'chest', x:680, z:470, hp:20, hitFlash:0, drop:'equip' },
    { id:2, type:'barrel', x:1360, z:470, hp:20, hitFlash:0, drop:'potion' },
    { id:3, type:'chest', x:1580, z:575, hp:20, hitFlash:0, drop:'equip' },
    { id:4, type:'barrel', x:1810, z:465, hp:20, hitFlash:0, drop:'potion' },
    { id:5, type:'chest', x:2480, z:575, hp:20, hitFlash:0, drop:'equip' }
  ];
  btnPause.textContent = '⏸ 暫停';
  updateHUD(true);
}

function spawnSpark(x, y, color = '#ffe57f', count = 8, size = 6) {
  for (let i = 0; i < count; i++) {
    const a = Math.random()*6.28, s = 80+Math.random()*220;
    particles.push({ type:'spark', x, y, vx:Math.cos(a)*s, vy:Math.sin(a)*s-35, life:0.35, maxLife:0.35, size, color });
  }
}
function spawnDust(x, z, count = 4) {
  for (let i = 0; i < count; i++) {
    particles.push({ type:'dust', x: x + rand(-18, 18), y: z + rand(-6, 6), vx: rand(-45, 45), vy: rand(-38, -12), life: rand(0.28, 0.45), maxLife: 0.45, size: rand(8, 15), color: 'rgba(222, 205, 170, 0.85)' });
  }
}
function spawnText(x, y, text, color = '#fff', size = 22) { particles.push({ type:'text', x, y, vx:0, vy:-85, life:0.7, maxLife:0.7, text, color, size }); }

function grantRandomEquipment(x, z) {
  const lockedW = EQUIPMENT_DB.weapons.filter(w => !ownedWeapons.has(w.id));
  const lockedA = EQUIPMENT_DB.armors.filter(a => !ownedArmors.has(a.id));
  const allLocked = [...lockedW.map(w => ({ kind:'w', item:w })), ...lockedA.map(a => ({ kind:'a', item:a }))];
  if (allLocked.length === 0) {
    player.hp = Math.min(player.maxHp, player.hp + 40);
    spawnText(x, z - 110, '+40 HP', '#7ae06c', 26);
    SoundFX.heal(); return;
  }
  const pick = allLocked[randInt(0, allLocked.length - 1)];
  if (pick.kind === 'w') ownedWeapons.add(pick.item.id);
  else ownedArmors.add(pick.item.id);
  SoundFX.equip();
  spawnText(x, z - 130, `獲得 ${pick.item.name}！`, '#ffe066', 24);
  spawnSpark(x, z - 60, '#ffe066', 18, 8);
}

function startGame() {
  if (!assetsReady) return;
  SoundFX.init(); resetGame(); gameState = 'playing';
  startScreen.classList.add('hidden'); endScreen.classList.add('hidden'); endScreen.classList.remove('flex');
  hudLayer.classList.remove('hidden'); hudLayer.classList.add('flex');
  if ('ontouchstart' in window || window.innerWidth < 900) { touchControls.classList.remove('hidden'); touchControls.classList.add('flex'); }
}
function endGame(victory) {
  gameState = victory ? 'victory' : 'gameover';
  if (victory) SoundFX.victory();
  document.getElementById('end-title').textContent = victory ? '🎉 關卡過關！' : '🌿 暫時撤退';
  document.getElementById('end-subtitle').textContent = victory ? '你與小萌寵成功擊敗了戰神女酋長！' : '別灰心，再試一次吧！';
  document.getElementById('end-score').textContent = score;
  document.getElementById('end-kills').textContent = kills;
  endScreen.classList.remove('hidden'); endScreen.classList.add('flex');
}
btnStart.addEventListener('click', startGame);
document.getElementById('btn-restart').addEventListener('click', startGame);

function performHit(rangeX, rangeZ, baseDmg, kb, knockUp, isHeavy) {
  const w = getWeapon();
  const effRangeX = rangeX + w.rangeBonus;
  enemies.forEach(e => {
    if (e.hp <= 0 || player.attackHitIds.has(e.id)) return;
    const dx = (e.x - player.x) * player.facing, dz = Math.abs(e.z - player.z);
    if (dx >= -35 && dx <= effRangeX && dz <= rangeZ) {
      player.attackHitIds.add(e.id);
      const isCrit = Math.random() < w.crit;
      const dmg = Math.round(baseDmg * (isCrit ? 1.6 : 1));
      e.hp = Math.max(0, e.hp - dmg); e.hitFlash = 0.14; e.vx = player.facing * kb;
      if (knockUp < 0) { e.vy = knockUp; e.state = 'knockdown'; e.stateTimer = 0.65; } else { e.state = 'hurt'; e.stateTimer = 0.28; }
      lastTargetEnemy = e; score += isHeavy ? 25 : 15; hitstopTimer = isHeavy ? 0.06 : 0.035;
      shakePower = isHeavy ? 9 : 4; shakeTimer = 0.12;
      spawnSpark(e.x, e.z + e.y - 65, isCrit ? '#ff8a80' : (isHeavy ? '#ffd54f' : '#fff'), isHeavy ? 14 : 9, isHeavy ? 8 : 6);
      spawnDust(e.x, e.z, 4);
      spawnText(e.x, e.z + e.y - 115, isCrit ? `CRIT ${dmg}!` : `${dmg}`, isCrit ? '#ff8a80' : (isHeavy ? '#ffe066' : '#fff'), isCrit ? 28 : 22);
      isHeavy ? SoundFX.heavyHit() : SoundFX.hit();
      if (e.hp <= 0) { kills++; e.stateTimer = 0; score += e.scoreVal; spawnText(e.x, e.z - 140, `+${e.scoreVal}`, '#a8f08c', 24); spawnDust(e.x, e.z, 8); if (Math.random() < 0.22) grantRandomEquipment(e.x, e.z); }
    }
  });
  props.forEach(p => {
    if (p.hp <= 0 || player.attackHitIds.has('p'+p.id)) return;
    const dx = (p.x - player.x) * player.facing, dz = Math.abs(p.z - player.z);
    if (dx >= -35 && dx <= effRangeX && dz <= rangeZ) {
      player.attackHitIds.add('p'+p.id); p.hp -= baseDmg; p.hitFlash = 0.14; SoundFX.breakBarrel();
      spawnSpark(p.x, p.z - 36, '#e8c488', 8, 5);
      if (p.hp <= 0) {
        score += 100; spawnDust(p.x, p.z, 8);
        if (p.drop === 'equip') grantRandomEquipment(p.x, p.z);
        else pickups.push({ x:p.x, z:p.z, y:-10, vy:-180, type:p.drop, life:20 });
      }
    }
  });
}

function hurtPlayer(rawDmg, dir) {
  if (player.invulnTimer > 0 || gameState !== 'playing') return;
  const dmg = Math.max(1, Math.round(rawDmg * (1 - getArmor().def)));
  player.hp = Math.max(0, player.hp - dmg); player.invulnTimer = 0.75; player.state = 'hurt'; player.stateTimer = 0.2;
  player.x += dir * 24; shakePower = 6; shakeTimer = 0.14; SoundFX.playerHurt();
  spawnSpark(player.x, player.z - 65, '#ff8a80', 8, 5);
  spawnText(player.x, player.z - 125, `-${dmg}`, '#ff9482', 24);
  if (player.hp <= 0) { gameState = 'dying'; shakeTimer = 0; updateHUD(true); setTimeout(() => endGame(false), 450); }
}

function update(dt) {
  time += dt;
  if (gameState !== 'playing') return;
  if (shakeTimer > 0) shakeTimer -= dt;
  if (hitstopTimer > 0) { hitstopTimer -= dt; return; }

  // 自動招式展示隊列
  if (showcaseQueue.length > 0) {
    showcaseTimer -= dt;
    if (showcaseTimer <= 0 && (player.state === 'idle' || player.state === 'walk')) {
      const move = showcaseQueue.shift();
      player.attackHitIds.clear();
      if (move === 'atk1') { player.state = 'attack'; player.comboStep = 1; player.stateTimer = 0.26; showcaseTimer = 0.34; SoundFX.swing(); spawnText(player.x, player.z - 165, '1 HIT!', '#ffe066', 26); }
      else if (move === 'atk2') { player.state = 'attack'; player.comboStep = 2; player.stateTimer = 0.28; showcaseTimer = 0.36; SoundFX.swing(); spawnText(player.x, player.z - 165, '2 HIT!', '#fff', 26); }
      else if (move === 'atk3') { player.state = 'attack'; player.comboStep = 3; player.stateTimer = 0.36; showcaseTimer = 0.48; SoundFX.heavyHit(); spawnText(player.x, player.z - 165, 'FINISHER!', '#ffab40', 30); spawnDust(player.x + player.facing * 50, player.z, 10); }
      else if (move === 'jumpkick') { player.vy = -510; player.y = -20; player.state = 'jumpkick'; showcaseTimer = 0.65; SoundFX.jump(); spawnText(player.x, player.z - 175, 'JUMP KICK!', '#80d8ff', 26); }
      else if (move === 'magic') { player.state = 'magic'; player.stateTimer = 0.5; showcaseTimer = 0.6; SoundFX.magic(); spawnText(player.x, player.z - 165, 'SP TORNADO!', '#69f0ae', 28); }
    }
  }

  let mx = 0, mz = 0;
  if (keys['ArrowLeft'] || keys['KeyA']) mx -= 1;
  if (keys['ArrowRight'] || keys['KeyD']) mx += 1;
  if (keys['ArrowUp'] || keys['KeyW']) mz -= 1;
  if (keys['ArrowDown'] || keys['KeyS']) mz += 1;
  if (justPressed['KeyJ'] || justPressed['KeyZ']) atkBuffer = 0.15;
  else if (atkBuffer > 0) atkBuffer -= dt;
  const pAtk = atkBuffer > 0;
  const pJump = justPressed['KeyK'] || justPressed['KeyX'];
  const pMag = justPressed['KeyL'] || justPressed['KeyC'];

  const w = getWeapon(), a = getArmor();
  player.sp = Math.min(player.maxSp, player.sp + 14 * dt);
  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (player.comboWindow > 0) player.comboWindow -= dt;
  if (player.landSquash > 0) player.landSquash = Math.max(0, player.landSquash - dt * 4);

  if (player.state === 'hurt') { player.stateTimer -= dt; if (player.stateTimer <= 0) player.state = 'idle'; }
  else if (player.state === 'magic') {
    player.stateTimer -= dt;
    if (player.stateTimer < 0.38 && player.stateTimer > 0.08) { const md = Math.round(w.atk * 1.8 + 10); performHit(175, 85, md, 320, -320, true); player.facing *= -1; performHit(165, 85, md, 320, -320, true); player.facing *= -1; }
    if (player.stateTimer <= 0) player.state = 'idle';
  } else if (player.state === 'attack') {
    player.stateTimer -= dt;
    if (player.stateTimer < 0.2 && player.stateTimer > 0.04) {
      const mult = player.comboStep === 3 ? 1.35 : (player.comboStep === 2 ? 0.85 : 0.65);
      const bonus = player.comboStep === 3 ? 6 : 0;
      const dmg = Math.round(w.atk * mult + bonus);
      performHit(150, 58, dmg, player.comboStep === 3 ? 300 : 95, player.comboStep === 3 ? -280 : 0, player.comboStep === 3);
    }
    if (player.stateTimer <= 0) player.state = 'idle';
  } else {
    if (mx !== 0 || mz !== 0) {
      const spd = 290 + a.speedBonus;
      player.x += mx * spd * dt; player.z += mz * (spd * 0.58) * dt;
      if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
      if (player.y === 0) {
        player.state = 'walk'; player.walkPhase += dt * 12;
        player.stepTimer -= dt; if (player.stepTimer <= 0) { spawnDust(player.x, player.z, 1); player.stepTimer = 0.22; }
      }
    } else if (player.y === 0) player.state = 'idle';

    if (pMag && player.sp >= 35 && player.y === 0) {
      player.sp -= 35; player.state = 'magic'; player.stateTimer = 0.48; player.attackHitIds.clear();
      SoundFX.magic(); spawnText(player.x, player.z - 165, 'SP TORNADO!', '#69f0ae', 26); spawnSpark(player.x, player.z - 65, '#ffe066', 14, 7);
    } else if (pAtk && player.state !== 'jumpkick') {
      atkBuffer = 0;
      if (player.y < -12) { player.state = 'jumpkick'; player.attackHitIds.clear(); SoundFX.swing(); spawnText(player.x, player.z - 170, 'JUMP KICK!', '#80d8ff', 24); }
      else {
        player.state = 'attack'; player.attackHitIds.clear();
        player.comboStep = player.comboWindow > 0 ? (player.comboStep % 3) + 1 : 1;
        player.stateTimer = player.comboStep === 3 ? 0.34 : 0.24;
        player.comboWindow = 0.55;
        player.x += player.facing * (player.comboStep === 2 ? 12 : 8);
        if (player.comboStep === 3) { SoundFX.heavyHit(); spawnText(player.x, player.z - 165, 'FINISHER!', '#ffab40', 28); spawnDust(player.x + player.facing * 50, player.z, 8); }
        else { SoundFX.swing(); spawnText(player.x, player.z - 165, player.comboStep === 2 ? '2 HIT!' : '1 HIT!', '#ffe066', 24); }
      }
    } else if (pJump && player.y === 0) {
      player.vy = -520; player.state = 'jump'; SoundFX.jump(); spawnDust(player.x, player.z, 4);
    }
  }

  if (player.y < 0 || player.vy < 0) {
    player.y += player.vy * dt; player.vy += 1350 * dt;
    if (player.state === 'jumpkick') performHit(140, 58, Math.round(w.atk * 1.15), 240, -220, true);
    if (player.y >= 0) {
      player.y = 0; player.vy = 0; player.landSquash = 1; spawnDust(player.x, player.z, 4);
      if (player.state === 'jump' || player.state === 'jumpkick') player.state = 'idle';
    }
  }

  player.z = Math.max(GROUND_TOP, Math.min(GROUND_BOTTOM, player.z));
  player.x = Math.max(cameraX + 55, Math.min(zoneLocked ? cameraX + VIEW_W - 55 : WORLD_W - 80, player.x));

  const az = ZONES[currentZoneIndex];
  if (az && !az.spawned && player.x >= az.triggerX) {
    az.spawned = true; zoneLocked = true; showGo = false;
    const total = randInt(az.minTotal, az.maxTotal);
    if (az.boss) { spawnRandomEnemy(az, 'boss'); spawnRandomEnemy(az); remainingToSpawn = Math.max(0, total - 1); }
    else { const firstWave = Math.min(2, total); for (let i = 0; i < firstWave; i++) spawnRandomEnemy(az); remainingToSpawn = total - firstWave; }
    nextSpawnTimer = rand(1.4, 2.6);
  }
  if (az && az.spawned && remainingToSpawn > 0) {
    nextSpawnTimer -= dt;
    if (nextSpawnTimer <= 0 || enemies.filter(e => e.hp > 0).length <= 1) { spawnRandomEnemy(az); remainingToSpawn--; nextSpawnTimer = rand(1.8, 3.2); }
  }

  const targetCamX = zoneLocked ? az.lockX : Math.max(cameraX, Math.min(WORLD_W - VIEW_W, player.x - VIEW_W * 0.36));
  cameraX += (targetCamX - cameraX) * Math.min(1, dt * 6);

  if (az && az.spawned && remainingToSpawn === 0 && enemies.every(e => e.hp <= 0) && !zoneCleared[currentZoneIndex]) {
    zoneCleared[currentZoneIndex] = true; zoneLocked = false;
    if (currentZoneIndex < ZONES.length - 1) { currentZoneIndex++; showGo = true; }
    else setTimeout(() => endGame(true), 600);
  }

  enemies.forEach(e => {
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.landSquash > 0) e.landSquash = Math.max(0, e.landSquash - dt * 4);
    if (e.y < 0 || e.vy < 0) { e.y += e.vy * dt; e.vy += 1250 * dt; if (e.y >= 0) { e.y = 0; e.vy = 0; e.landSquash = 0.8; spawnDust(e.x, e.z, 3); } }
    if (e.hp <= 0) { e.stateTimer += dt; return; }
    if (e.state === 'hurt' || e.state === 'knockdown') { e.x += e.vx * dt; e.vx *= Math.pow(0.06, dt); e.stateTimer -= dt; if (e.stateTimer <= 0 && e.y === 0) e.state = 'idle'; }
    else if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (e.stateTimer < 0.25 && e.stateTimer > 0.14 && Math.abs(player.x - e.x) < (e.type==='boss'?145:108) && Math.abs(player.z - e.z) < 48 && player.y > -45) hurtPlayer(e.type==='boss'?20:11, e.facing);
      if (e.stateTimer <= 0) e.state = 'idle';
    } else {
      const dx = player.x - e.x, dz = player.z - e.z;
      e.facing = dx >= 0 ? 1 : -1; e.attackCd -= dt;
      if (Math.abs(dx) > (e.type==='boss'?115:88) || Math.abs(dz) > 26) {
        e.x += Math.sign(dx) * (e.type==='goblin'?120:102) * dt; e.z += Math.sign(dz) * 78 * dt; e.walkPhase += dt * 8; e.state = 'walk';
      } else { e.state = 'idle'; if (e.attackCd <= 0) { e.state = 'attack'; e.stateTimer = 0.48; e.attackCd = rand(1.3, 1.9); } }
    }
    e.z = Math.max(GROUND_TOP, Math.min(GROUND_BOTTOM, e.z));
  });
  enemies = enemies.filter(e => e.hp > 0 || e.stateTimer < 0.6);

  pickups.forEach(pk => {
    pk.life -= dt;
    if (pk.y < 0 || pk.vy < 0) { pk.y += pk.vy * dt; pk.vy += 900 * dt; if (pk.y >= 0) { pk.y = 0; pk.vy = 0; } }
    if (Math.abs(pk.x - player.x) < 55 && Math.abs(pk.z - player.z) < 44) {
      if (pk.type === 'potion') { player.hp = Math.min(player.maxHp, player.hp + 35); spawnText(player.x, player.z - 125, '+35 HP', '#7ae06c', 24); }
      else { score += 200; spawnText(player.x, player.z - 125, '+200', '#ffe066', 24); }
      SoundFX.heal(); pk.life = 0;
    }
  });
  pickups = pickups.filter(pk => pk.life > 0);
  props.forEach(p => { if (p.hitFlash > 0) p.hitFlash -= dt; });
  props = props.filter(p => p.hp > 0);
  particles.forEach(pt => { pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; if (pt.type === 'spark') pt.vy += 300 * dt; });
  particles = particles.filter(pt => pt.life > 0);

  for (const k in justPressed) justPressed[k] = false;
  updateHUD();
}

let hudCache = '';
function updateHUD(force = false) {
  const t = enemies.find(e => e.type === 'boss' && e.hp > 0) || (lastTargetEnemy && lastTargetEnemy.hp > 0 ? lastTargetEnemy : null);
  const key = [Math.ceil(player.hp), player.maxHp, Math.round(player.sp), currentZoneIndex, kills, score, showGo, t && t.id, t && t.hp].join('|');
  if (!force && key === hudCache) return;
  hudCache = key;
  playerHpBar.style.width = `${Math.max(0, (player.hp/player.maxHp)*100)}%`;
  playerHpText.textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;
  playerSpBar.style.width = `${Math.max(0, (player.sp/player.maxSp)*100)}%`;
  stageZoneText.textContent = ZONES[currentZoneIndex].name;
  killCountEl.textContent = kills; scoreTextEl.textContent = score;
  goPrompt.classList.toggle('hidden', !showGo);
  if (t) {
    enemyHud.classList.remove('hidden'); enemyHud.classList.add('flex');
    enemyNameEl.textContent = t.name; enemyHpText.textContent = `${Math.ceil(t.hp)}/${t.maxHp}`;
    enemyHpBar.style.width = `${Math.max(0, (t.hp/t.maxHp)*100)}%`;
  } else { enemyHud.classList.add('hidden'); enemyHud.classList.remove('flex'); }
}

function drawBackground() {
  if (ASSETS.bg_stage1) {
    ctx.save(); ctx.translate(-cameraX, 0);
    ctx.drawImage(ASSETS.bg_stage1, 0, 0, ASSETS.bg_stage1.width, ASSETS.bg_stage1.height, 0, 0, WORLD_W, VIEW_H);
    ctx.restore();
    return;
  }
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_TOP);
  sky.addColorStop(0, '#cfe8e3'); sky.addColorStop(1, '#f8eed2');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, GROUND_TOP + 40);
  ctx.fillStyle = '#97c272'; ctx.fillRect(0, GROUND_TOP - 20, VIEW_W, VIEW_H - GROUND_TOP + 20);
  ctx.fillStyle = '#ead8b0'; ctx.fillRect(0, GROUND_TOP, VIEW_W, GROUND_BOTTOM - GROUND_TOP + 10);
}

// 通用切片繪製（frames=8 人物、frames=4 道具/特效）
function drawSheetFrame(sheet, frameIndex, frames, drawHeight, yOffset = 22) {
  const fw = sheet.width / frames;
  const fh = sheet.height;
  const sx = frameIndex * fw;
  const dw = (fw / fh) * drawHeight;
  ctx.drawImage(sheet, sx, 0, fw, fh, -dw * 0.5, -drawHeight + yOffset, dw, drawHeight);
}

function drawVfx(frameIndex, x, y, size, rotate = 0) {
  if (!ASSETS.vfx_sheet) return false;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.rotate(rotate);
  const fw = ASSETS.vfx_sheet.width / 4;
  const fh = ASSETS.vfx_sheet.height;
  const dw = (fw / fh) * size;
  ctx.drawImage(ASSETS.vfx_sheet, frameIndex * fw, 0, fw, fh, -dw * 0.5, -size * 0.5, dw, size);
  ctx.restore();
  return true;
}

function drawPlayer() {
  ctx.save();
  const shadowScale = Math.max(0.55, 1 + player.y / 300);
  ctx.fillStyle = 'rgba(58,42,26,0.3)';
  ctx.beginPath(); ctx.ellipse(player.x, player.z, 52 * shadowScale, 15 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();

  const a = getArmor(), w = getWeapon();

  // 防具專屬光環
  if (a.aura) {
    ctx.save();
    ctx.fillStyle = a.aura;
    const pulse = 1 + Math.sin(time * 6) * 0.08;
    ctx.beginPath(); ctx.ellipse(player.x, player.z - 8, 62 * pulse, 20 * pulse, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  if (player.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.translate(player.x, player.z + player.y);
  ctx.scale(player.facing, 1);

  if (ASSETS.hero_actions) {
    let frame = 0, bob = 0, tilt = 0, sx = 1, sy = 1;
    if (player.state === 'hurt') { frame = 7; }
    else if (player.state === 'jumpkick') { frame = 6; tilt = 0.08; sx = 1.04; sy = 0.96; }
    else if (player.state === 'attack' || player.state === 'magic') {
      frame = player.comboStep === 3 || player.state === 'magic' ? 5 : 4;
      tilt = 0.07; sx = 1.05; sy = 0.96;
    } else if (player.state === 'walk') {
      const seq = [1, 2, 3, 2];
      frame = seq[Math.floor(player.walkPhase) % 4];
      bob = -Math.abs(Math.sin(player.walkPhase)) * 8;
    } else if (player.state === 'jump') {
      frame = 6; sx = 0.93; sy = 1.07;
    } else {
      const br = Math.sin(time * 4.5); bob = br * 2; sx = 1 - br * 0.012; sy = 1 + br * 0.015;
    }
    if (player.landSquash > 0) { sx += player.landSquash * 0.14; sy -= player.landSquash * 0.12; }

    ctx.translate(0, bob); ctx.rotate(tilt); ctx.scale(sx, sy);

    // 武器微光
    if (w.glow) {
      ctx.save();
      ctx.shadowColor = w.glow;
      ctx.shadowBlur = 18;
      drawSheetFrame(ASSETS.hero_actions, frame, 8, SPRITE_SIZES.hero, 24);
      ctx.restore();
    } else {
      drawSheetFrame(ASSETS.hero_actions, frame, 8, SPRITE_SIZES.hero, 24);
    }

    // 華麗招式 VFX
    if (player.state === 'magic') {
      if (!drawVfx(3, 0, -100, 290, time * 8)) {
        ctx.strokeStyle = w.arcColor; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.ellipse(0, -85, 130, 42, 0, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (player.state === 'attack' && player.stateTimer < 0.24 && player.stateTimer > 0.02) {
      const vIdx = player.comboStep === 3 ? 2 : (player.comboStep === 2 ? 1 : 0);
      if (!drawVfx(vIdx, player.comboStep === 3 ? 115 : 95, -95, player.comboStep === 3 ? 240 : 185)) {
        ctx.strokeStyle = w.arcColor; ctx.lineWidth = player.comboStep === 3 ? 13 : 8;
        ctx.beginPath(); ctx.arc(40, -95, 90, -1.2, 0.5); ctx.stroke();
      }
    } else if (player.state === 'jumpkick') {
      drawVfx(0, 88, -75, 160, 0.35);
    }
    ctx.restore();
    return;
  }

  ctx.fillStyle = '#4e9168'; ctx.strokeStyle = '#4a3525'; ctx.lineWidth = 3;
  drawRoundRect(-28, -110, 56, 86, 18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fde3cb'; ctx.beginPath(); ctx.arc(0, -130, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawEnemy(e) {
  ctx.save();
  const shadowScale = Math.max(0.55, 1 + e.y / 300);
  ctx.fillStyle = 'rgba(58,42,26,0.28)';
  ctx.beginPath(); ctx.ellipse(e.x, e.z, e.radius * shadowScale, 13 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(e.x, e.z + e.y);
  ctx.scale(e.facing, 1); // v8 敵人 8 格圖檔統一朝右
  if (e.hp <= 0) ctx.globalAlpha = Math.max(0, 1 - e.stateTimer * 1.8);

  const sheet = e.type === 'boss' ? ASSETS.boss_actions
              : e.type === 'bandit' ? ASSETS.bandit_actions
              : ASSETS.goblin_actions;

  if (sheet) {
    let frame = 0, bob = 0, tilt = 0, sx = 1, sy = 1;
    if (e.state === 'hurt' || e.state === 'knockdown' || e.hp <= 0) {
      frame = 7; if (e.y < -8) tilt = -0.22;
    } else if (e.state === 'attack') {
      frame = 4; tilt = 0.06; sx = 1.05; sy = 0.96;
    } else if (e.state === 'walk') {
      const seq = [1, 2, 3, 2];
      frame = seq[Math.floor(e.walkPhase) % 4];
      bob = -Math.abs(Math.sin(e.walkPhase)) * 7;
    } else {
      const br = Math.sin(time * 4 + e.id); bob = br * 1.8; sx = 1 - br * 0.012; sy = 1 + br * 0.015;
    }
    if (e.landSquash > 0) { sx += e.landSquash * 0.12; sy -= e.landSquash * 0.1; }
    ctx.translate(0, bob); ctx.rotate(tilt); ctx.scale(sx, sy);
    drawSheetFrame(e.hitFlash > 0 ? getFlashSheet(sheet) : sheet, frame, 8, e.height, 24);
    ctx.restore();
    return;
  }

  ctx.strokeStyle = '#4a3525'; ctx.lineWidth = 3;
  ctx.fillStyle = e.hitFlash > 0 ? '#fff' : (e.type === 'bandit' ? '#735844' : (e.type === 'boss' ? '#5e9649' : '#85b865'));
  ctx.beginPath(); ctx.ellipse(0, -e.height * 0.4, e.radius, e.height * 0.35, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawProp(p) {
  ctx.save();
  ctx.fillStyle = 'rgba(58,42,26,0.24)';
  ctx.beginPath(); ctx.ellipse(p.x, p.z, 34, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(p.x, p.z);
  if (ASSETS.items_sheet) {
    drawSheetFrame(p.hitFlash > 0 ? getFlashSheet(ASSETS.items_sheet) : ASSETS.items_sheet, p.type === 'chest' ? 1 : 0, 4, 96, 14);
  } else {
    ctx.fillStyle = p.hitFlash > 0 ? '#fff' : (p.type === 'chest' ? '#c89b54' : '#b27f4e');
    ctx.strokeStyle = '#4a3525'; ctx.lineWidth = 3;
    drawRoundRect(-28, -56, 56, 56, 12); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawPickup(pk) {
  ctx.save();
  ctx.fillStyle = 'rgba(58,42,26,0.2)';
  ctx.beginPath(); ctx.ellipse(pk.x, pk.z, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(pk.x, pk.z + pk.y + Math.sin(time * 5) * 5);
  if (ASSETS.items_sheet) {
    drawSheetFrame(ASSETS.items_sheet, pk.type === 'potion' ? 2 : 3, 4, 58, 10);
  } else {
    ctx.fillStyle = pk.type === 'potion' ? '#6fe085' : '#ffda61';
    ctx.strokeStyle = '#4a3525'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, -18, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function render() {
  const cw = window.innerWidth, ch = window.innerHeight;
  ctx.clearRect(0, 0, cw, ch);
  ctx.save(); ctx.translate(offsetX, offsetY); ctx.scale(scaleFactor, scaleFactor);
  ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H); ctx.clip();
  if (shakeTimer > 0) ctx.translate((Math.random()-0.5)*shakePower*2, (Math.random()-0.5)*shakePower*2);
  drawBackground();
  ctx.save(); ctx.translate(-cameraX, 0);
  const list = [];
  if (player) list.push({ z: player.z, draw: drawPlayer });
  enemies.forEach(e => list.push({ z: e.z, draw: () => drawEnemy(e) }));
  props.forEach(p => list.push({ z: p.z, draw: () => drawProp(p) }));
  pickups.forEach(pk => list.push({ z: pk.z, draw: () => drawPickup(pk) }));
  list.sort((a, b) => a.z - b.z).forEach(i => i.draw());
  particles.forEach(pt => {
    ctx.save(); ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    if (pt.type === 'text') {
      ctx.font = `900 ${pt.size || 22}px "Noto Sans TC"`; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = '#4a3525'; ctx.strokeText(pt.text, pt.x, pt.y);
      ctx.fillStyle = pt.color; ctx.fillText(pt.text, pt.x, pt.y);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.type === 'dust' ? pt.size * (1.4 - (pt.life / pt.maxLife) * 0.4) : pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  });
  ctx.restore(); ctx.restore();
}

let lastTime = performance.now();
function gameLoop(now) {
  update(Math.min(0.05, (now - lastTime) / 1000)); lastTime = now; render();
  requestAnimationFrame(gameLoop);
}
window.addEventListener('DOMContentLoaded', () => {
  resetGame();
  preloadAllAssets();
  requestAnimationFrame(gameLoop);
});
