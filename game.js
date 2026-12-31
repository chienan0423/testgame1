// 森之冒險者：核心遊戲邏輯、8格動畫、裝備系統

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
  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx && AC) this.ctx = new AC();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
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
  swing() { this.tone(260, 0.09, 'triangle', 0.06); },
  hit() { this.tone(150, 0.11, 'square', 0.08); },
  crit() { this.tone(680, 0.08, 'sawtooth', 0.09); setTimeout(() => this.tone(880, 0.1, 'triangle', 0.08), 40); },
  heavyHit() { this.tone(105, 0.18, 'sawtooth', 0.1); },
  jump() { this.tone(360, 0.12, 'sine', 0.06); },
  magic() { this.tone(520, 0.25, 'sine', 0.08); },
  heal() { this.tone(660, 0.18, 'sine', 0.07); },
  equip() { this.tone(587, 0.1, 'sine', 0.08); setTimeout(() => this.tone(880, 0.14, 'sine', 0.08), 70); },
  breakBarrel() { this.tone(130, 0.14, 'square', 0.07); },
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
const equipModal = document.getElementById('equip-modal');
const equipListEl = document.getElementById('equip-list');
const equipAtkBadge = document.getElementById('equip-atk-badge');
const equipActiveSummary = document.getElementById('equip-active-summary');
const comboBanner = document.getElementById('combo-banner');
const comboTitleEl = document.getElementById('combo-title');
const comboSubtitleEl = document.getElementById('combo-subtitle');

let comboBannerTimer = 0;
function showComboBanner(title, subtitle) {
  if (!comboBanner) return;
  comboTitleEl.textContent = title;
  comboSubtitleEl.textContent = subtitle;
  comboBanner.classList.remove('hidden');
  comboBanner.classList.remove('combo-pop');
  void comboBanner.offsetWidth;
  comboBanner.classList.add('combo-pop');
  comboBannerTimer = 1.1;
}

// 招式展示佇列：依序自動演練 J -> JJ -> JJJ -> K飛踢 -> L旋風
let showcaseQueue = [];
let showcaseTimer = 0;
function startShowcase() {
  if (gameState !== 'playing' || !player) return;
  showcaseQueue = ['atk1', 'atk2', 'atk3', 'jumpkick', 'magic'];
  showcaseTimer = 0.05;
  showComboBanner('SHOWCASE', '招式展示開始！');
}
document.getElementById('btn-showcase').addEventListener('click', startShowcase);


// 去背與閃白快取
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
      const dr = Math.abs(d[i] - bgR), dg = Math.abs(d[i + 1] - bgG), db = Math.abs(d[i + 2] - bgB);
      if (dr < 24 && dg < 24 && db < 24) d[i + 3] = 0;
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

const ASSETS = { bg_stage1: null, hero_actions: null, goblin_actions: null, bandit_actions: null, boss_actions: null, items_sheet: null };
let assetsReady = false;

function updateLoadingUI(doneCount, totalCount) {
  const pct = Math.round((doneCount / totalCount) * 100);
  if (loadingBar) loadingBar.style.width = `${pct}%`;
  if (loadingPctText) loadingPctText.textContent = `${pct}%`;
  if (doneCount < totalCount) {
    btnStart.disabled = true;
    btnStart.textContent = '圖檔載入中...';
    if (loadingStatusText) loadingStatusText.textContent = '正在載入手繪圖檔...';
  } else {
    assetsReady = true;
    btnStart.disabled = false;
    btnStart.textContent = '開始冒險';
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
          hudPortraitImg.style.objectPosition = '6% 20%';
          hudPortraitImg.style.transform = 'scale(5.5)';
          hudPortraitImg.classList.remove('hidden');
          hudPortraitSvg.classList.add('hidden');
        }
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
  let done = 0;
  updateLoadingUI(done, entries.length);
  await Promise.all(entries.map(([slot, list]) => loadAssetPromise(slot, list).then(() => { done++; updateLoadingUI(done, entries.length); })));
}

// 輸入
const keys = {}, justPressed = {};
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyE' && (gameState === 'playing' || gameState === 'paused')) {
    e.preventDefault();
    toggleEquipModal();
    return;
  }
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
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
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAllKeys(); });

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
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

function rand(min, max) { return min + Math.random() * (max - min); }
function randInt(min, max) { return Math.floor(rand(min, max + 1)); }

// --- 裝備系統 ---
let ownedEquipIds = new Set(['staff_wood', 'armor_basic']);
let equipped = { weapon: 'staff_wood', armor: 'armor_basic' };

function getEquipStats() {
  const w = EQUIPMENT_DB.find(i => i.id === equipped.weapon) || EQUIPMENT_DB[0];
  const a = EQUIPMENT_DB.find(i => i.id === equipped.armor) || EQUIPMENT_DB[3];
  return {
    weapon: w,
    armor: a,
    atkBonus: w.atk + a.atk,
    defRate: Math.min(0.6, w.def + a.def),
    maxHpBonus: w.hp + a.hp,
    spdMult: w.spd * a.spd,
    rangeBonus: w.range + a.range,
    critRate: Math.min(0.6, w.crit + a.crit)
  };
}

function applyEquipStats() {
  const st = getEquipStats();
  if (player) {
    const newMax = 100 + st.maxHpBonus;
    if (newMax > player.maxHp) player.hp += (newMax - player.maxHp);
    player.maxHp = newMax;
    player.hp = Math.min(player.hp, player.maxHp);
  }
  equipAtkBadge.textContent = `ATK +${st.atkBonus}`;
  equipActiveSummary.textContent = `${st.weapon.icon}${st.weapon.name} ｜ ${st.armor.icon}${st.armor.name}`;
  document.getElementById('stat-atk').textContent = `+${st.atkBonus}`;
  document.getElementById('stat-def').textContent = `${Math.round(st.defRate * 100)}%`;
  document.getElementById('stat-hp').textContent = `${100 + st.maxHpBonus}`;
  document.getElementById('stat-spd').textContent = `${Math.round(st.spdMult * 100)}%`;
}

function renderEquipModal() {
  applyEquipStats();
  equipListEl.innerHTML = '';
  EQUIPMENT_DB.forEach(item => {
    const owned = ownedEquipIds.has(item.id);
    const isEquipped = equipped[item.slot] === item.id;
    const card = document.createElement('button');
    card.className = `text-left rounded-xl p-3 border-2 transition ${
      isEquipped ? 'bg-[#e2f0d5] border-[#56934c]' :
      owned ? 'bg-[#fffaf0] border-[#c8b087] hover:bg-[#fff2cf] cursor-pointer' :
      'bg-[#e8e0cf]/60 border-[#bfb39d] opacity-60 cursor-not-allowed'
    }`;
    card.innerHTML = `
      <div class="flex items-center justify-between mb-1">
        <span class="font-black text-sm text-[#4a3525]">${item.icon} ${item.name}</span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${
          isEquipped ? 'bg-[#56934c] text-white' : (owned ? 'bg-[#e6d5b2] text-[#5a402b]' : 'bg-[#bfb39d] text-white')
        }">${isEquipped ? '裝備中' : (owned ? '可裝備' : '未獲得')}</span>
      </div>
      <div class="text-[11px] text-[#6b4c35]">${item.desc}</div>
    `;
    if (owned && !isEquipped) {
      card.addEventListener('click', () => {
        equipped[item.slot] = item.id;
        SoundFX.equip();
        renderEquipModal();
        hudCache = '';
        updateHUD();
      });
    }
    equipListEl.appendChild(card);
  });
}

function toggleEquipModal() {
  if (equipModal.classList.contains('hidden')) {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    releaseAllKeys();
    renderEquipModal();
    equipModal.classList.remove('hidden');
    equipModal.classList.add('flex');
  } else {
    equipModal.classList.add('hidden');
    equipModal.classList.remove('flex');
    if (gameState === 'paused') gameState = 'playing';
  }
}

document.getElementById('btn-open-equip').addEventListener('click', toggleEquipModal);
document.getElementById('btn-close-equip').addEventListener('click', toggleEquipModal);
document.getElementById('btn-done-equip').addEventListener('click', toggleEquipModal);

// 掉落裝備
function grantRandomEquipment(x, z) {
  const locked = EQUIPMENT_DB.filter(i => !ownedEquipIds.has(i.id));
  if (locked.length === 0) return false;
  const pick = locked[randInt(0, locked.length - 1)];
  ownedEquipIds.add(pick.id);
  SoundFX.equip();
  spawnText(x, z - 125, `獲得：${pick.icon}${pick.name}`, '#ffe066');
  return true;
}

// 遊戲狀態
let gameState = 'title', time = 0, hitstopTimer = 0, shakeTimer = 0, shakePower = 0;
let cameraX = 0, score = 0, kills = 0, currentZoneIndex = 0, zoneCleared = [false,false,false], zoneLocked = false, lastTargetEnemy = null, showGo = false;
let player, enemies = [], props = [], pickups = [], particles = [], nextEnemyId = 1, atkBuffer = 0;
let remainingToSpawn = 0, nextSpawnTimer = 0;

function createEnemy(type, x, z) {
  const id = nextEnemyId++;
  if (type === 'goblin') return { id, type, name: '森林野性少女', x, z, y:0, vy:0, vx:0, facing:-1, hp:48, maxHp:48, state:'idle', stateTimer:0, attackCd:rand(0.8, 1.5), attackVariant:0, hitFlash:0, walkPhase:rand(0, 6), radius:42, height:160, scoreVal:150, landSquash:0 };
  if (type === 'bandit') return { id, type, name: '粗壯山賊少女', x, z, y:0, vy:0, vx:0, facing:-1, hp:82, maxHp:82, state:'idle', stateTimer:0, attackCd:rand(1.0, 1.7), attackVariant:0, hitFlash:0, walkPhase:rand(0, 6), radius:48, height:180, scoreVal:280, landSquash:0 };
  return { id, type:'boss', name: '戰神女酋長', x, z, y:0, vy:0, vx:0, facing:-1, hp:240, maxHp:240, state:'idle', stateTimer:0, attackCd:1.3, attackVariant:0, hitFlash:0, walkPhase:0, radius:66, height:220, scoreVal:1000, landSquash:0 };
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
  shakeTimer = 0; hitstopTimer = 0; atkBuffer = 0; remainingToSpawn = 0; nextSpawnTimer = 0; releaseAllKeys();
  ZONES.forEach(z => z.spawned = false);
  ownedEquipIds = new Set(['staff_wood', 'armor_basic']);
  equipped = { weapon: 'staff_wood', armor: 'armor_basic' };
  player = { x:190, z:525, y:0, vy:0, facing:1, hp:100, maxHp:100, sp:100, maxSp:100, state:'idle', stateTimer:0, comboStep:0, comboWindow:0, attackHitIds:new Set(), invulnTimer:0, walkPhase:0, landSquash:0, stepTimer:0 };
  applyEquipStats();
  enemies = []; pickups = []; particles = [];
  props = [
    { id:1, type:'barrel', x:1360, z:470, hp:20, hitFlash:0, drop:'potion' },
    { id:2, type:'chest', x:1580, z:575, hp:20, hitFlash:0, drop:'equip' },
    { id:3, type:'barrel', x:1810, z:465, hp:20, hitFlash:0, drop:'potion' },
    { id:4, type:'chest', x:2480, z:575, hp:20, hitFlash:0, drop:'equip' }
  ];
  hudCache = '';
  updateHUD();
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
function spawnText(x, y, text, color = '#fff') { particles.push({ type:'text', x, y, vx:0, vy:-85, life:0.75, maxLife:0.75, text, color }); }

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
  document.getElementById('end-subtitle').textContent = victory ? '你成功擊敗了戰神女酋長！' : '別灰心，再試一次吧！';
  document.getElementById('end-score').textContent = score;
  document.getElementById('end-kills').textContent = kills;
  endScreen.classList.remove('hidden'); endScreen.classList.add('flex');
}
btnStart.addEventListener('click', startGame);
document.getElementById('btn-restart').addEventListener('click', startGame);

function performHit(rangeX, rangeZ, baseDmg, kb, knockUp, isHeavy) {
  const st = getEquipStats();
  const effRangeX = rangeX + st.rangeBonus;

  enemies.forEach(e => {
    if (e.hp <= 0 || player.attackHitIds.has(e.id)) return;
    const dx = (e.x - player.x) * player.facing, dz = Math.abs(e.z - player.z);
    if (dx >= -25 && dx <= effRangeX && dz <= rangeZ) {
      player.attackHitIds.add(e.id);
      const isCrit = Math.random() < st.critRate;
      const dmg = Math.round((baseDmg + st.atkBonus) * (isCrit ? 1.55 : 1));
      e.hp = Math.max(0, e.hp - dmg); e.hitFlash = 0.14; e.vx = player.facing * kb;
      if (knockUp < 0) { e.vy = knockUp; e.state = 'knockdown'; e.stateTimer = 0.65; } else { e.state = 'hurt'; e.stateTimer = 0.28; }
      lastTargetEnemy = e; score += isHeavy ? 25 : 15; hitstopTimer = isHeavy || isCrit ? 0.065 : 0.035;
      shakePower = isHeavy || isCrit ? 9 : 4; shakeTimer = 0.12;
      spawnSpark(e.x, e.z + e.y - 70, isCrit ? '#ffea00' : (st.weapon.glow || '#fff'), isCrit ? 14 : 9, isCrit ? 8 : 6);
      spawnDust(e.x, e.z, 3);
      spawnText(e.x, e.z + e.y - 125, isCrit ? `暴擊 ${dmg}!` : `${dmg}`, isCrit ? '#ffea00' : (isHeavy ? '#ffe066' : '#fff'));
      if (isCrit) SoundFX.crit(); else if (isHeavy) SoundFX.heavyHit(); else SoundFX.hit();
      if (e.hp <= 0) {
        kills++; e.stateTimer = 0; score += e.scoreVal;
        spawnText(e.x, e.z - 145, `+${e.scoreVal}`, '#a8f08c');
        spawnDust(e.x, e.z, 8);
        if (Math.random() < 0.22) grantRandomEquipment(e.x, e.z);
      }
    }
  });
  props.forEach(p => {
    if (p.hp <= 0 || player.attackHitIds.has('p'+p.id)) return;
    const dx = (p.x - player.x) * player.facing, dz = Math.abs(p.z - player.z);
    if (dx >= -25 && dx <= effRangeX && dz <= rangeZ) {
      player.attackHitIds.add('p'+p.id); p.hp -= (baseDmg + st.atkBonus); p.hitFlash = 0.14; SoundFX.breakBarrel();
      spawnSpark(p.x, p.z - 34, '#e8c488', 6, 5);
      if (p.hp <= 0) {
        score += 100; spawnDust(p.x, p.z, 7);
        if (p.drop === 'equip') {
          if (!grantRandomEquipment(p.x, p.z)) {
            pickups.push({ x:p.x, z:p.z, y:-10, vy:-180, type:'potion', life:20 });
          }
        } else {
          pickups.push({ x:p.x, z:p.z, y:-10, vy:-180, type:p.drop, life:20 });
        }
      }
    }
  });
}

function hurtPlayer(rawDmg, dir) {
  if (player.invulnTimer > 0 || gameState !== 'playing') return;
  const st = getEquipStats();
  const dmg = Math.max(1, Math.round(rawDmg * (1 - st.defRate)));
  player.hp = Math.max(0, player.hp - dmg); player.invulnTimer = 0.75; player.state = 'hurt'; player.stateTimer = 0.22;
  player.x += dir * 24; shakePower = 6; shakeTimer = 0.14; SoundFX.playerHurt();
  spawnSpark(player.x, player.z - 65, '#ff8a80', 8, 5);
  spawnText(player.x, player.z - 125, `-${dmg}`, '#ff9482');
  if (player.hp <= 0) { gameState = 'dying'; shakeTimer = 0; updateHUD(); setTimeout(() => endGame(false), 450); }
}

function update(dt) {
  time += dt;
  if (gameState !== 'playing') return;
  if (shakeTimer > 0) shakeTimer -= dt;
  if (hitstopTimer > 0) { hitstopTimer -= dt; return; }

  if (comboBannerTimer > 0) {
    comboBannerTimer -= dt;
    if (comboBannerTimer <= 0 && comboBanner) comboBanner.classList.add('hidden');
  }

  // 自動招式展示邏輯
  if (showcaseQueue.length > 0 && player.state === 'idle' && player.y === 0) {
    showcaseTimer -= dt;
    if (showcaseTimer <= 0) {
      const move = showcaseQueue.shift();
      player.attackHitIds.clear();
      if (move === 'atk1') {
        player.state = 'attack'; player.comboStep = 1; player.stateTimer = 0.28; player.comboWindow = 0.6;
        SoundFX.swing(); player.x += player.facing * 12;
        showComboBanner('1 HIT', '輕擊・金弧橫掃斬');
        showcaseTimer = 0.42;
      } else if (move === 'atk2') {
        player.state = 'attack'; player.comboStep = 2; player.stateTimer = 0.3; player.comboWindow = 0.6;
        SoundFX.swing(); player.x += player.facing * 16;
        showComboBanner('2 HIT', '二連擊・雙重反手斬');
        showcaseTimer = 0.44;
      } else if (move === 'atk3') {
        player.state = 'attack'; player.comboStep = 3; player.stateTimer = 0.42; player.comboWindow = 0.5;
        SoundFX.heavyHit(); player.x += player.facing * 20;
        spawnDust(player.x + player.facing * 65, player.z, 10);
        spawnSpark(player.x + player.facing * 75, player.z - 18, '#ffd54f', 14, 8);
        shakePower = 7; shakeTimer = 0.16;
        showComboBanner('FINISHER!', '終結技・大地衝擊波');
        showcaseTimer = 0.65;
      } else if (move === 'jumpkick') {
        player.vy = -520; player.state = 'jumpkick'; SoundFX.jump();
        spawnDust(player.x, player.z, 5);
        showComboBanner('JUMP KICK!', '空中飛踢・貫穿衝擊');
        showcaseTimer = 0.65;
      } else if (move === 'magic') {
        player.state = 'magic'; player.stateTimer = 0.55; SoundFX.magic();
        spawnSpark(player.x, player.z - 70, '#7ae06c', 18, 7);
        spawnSpark(player.x, player.z - 70, '#ffe066', 14, 6);
        showComboBanner('SP TORNADO!', '魔法旋風・翡翠暴風');
        showcaseTimer = 0.5;
      }
    }
  }


  const st = getEquipStats();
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

  player.sp = Math.min(player.maxSp, player.sp + 14 * dt);
  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (player.comboWindow > 0) player.comboWindow -= dt;
  if (player.landSquash > 0) player.landSquash = Math.max(0, player.landSquash - dt * 4);

  if (player.state === 'hurt') { player.stateTimer -= dt; if (player.stateTimer <= 0) player.state = 'idle'; }
  else if (player.state === 'magic') {
    player.stateTimer -= dt;
    if (player.stateTimer < 0.34 && player.stateTimer > 0.1) { performHit(170, 82, 34, 320, -320, true); player.facing *= -1; performHit(160, 82, 34, 320, -320, true); player.facing *= -1; }
    if (player.stateTimer <= 0) player.state = 'idle';
  } else if (player.state === 'attack') {
    player.stateTimer -= dt;
    if (player.stateTimer < 0.18 && player.stateTimer > 0.04) performHit(145, 56, player.comboStep === 3 ? 26 : 16, player.comboStep === 3 ? 280 : 110, player.comboStep === 3 ? -280 : 0, player.comboStep === 3);
    if (player.stateTimer <= 0) player.state = 'idle';
  } else {
    if (mx !== 0 || mz !== 0) {
      player.x += mx * 290 * st.spdMult * dt; player.z += mz * 170 * st.spdMult * dt;
      if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
      if (player.y === 0) {
        player.state = 'walk';
        player.walkPhase += dt * 11 * st.spdMult;
        player.stepTimer -= dt;
        if (player.stepTimer <= 0) { spawnDust(player.x, player.z, 1); player.stepTimer = 0.22; }
      }
    } else if (player.y === 0) player.state = 'idle';

    if (pMag && player.sp >= 35 && player.y === 0) {
      player.sp -= 35; player.state = 'magic'; player.stateTimer = 0.48; player.attackHitIds.clear();
      SoundFX.magic(); spawnSpark(player.x, player.z - 60, '#7ae06c', 16, 7); spawnSpark(player.x, player.z - 60, '#ffe066', 12, 6);
      showComboBanner('SP TORNADO!', '魔法旋風・翡翠暴風');
    } else if (pAtk && player.state !== 'jumpkick') {
      atkBuffer = 0;
      if (player.y < -12) {
        player.state = 'jumpkick'; player.attackHitIds.clear(); SoundFX.swing();
        showComboBanner('JUMP KICK!', '空中飛踢・貫穿衝擊');
      } else {
        player.state = 'attack'; player.attackHitIds.clear();
        player.comboStep = player.comboWindow > 0 ? (player.comboStep % 3) + 1 : 1;
        player.stateTimer = player.comboStep === 3 ? 0.36 : 0.24;
        player.comboWindow = 0.56;
        if (player.comboStep === 1) {
          SoundFX.swing(); player.x += player.facing * 10;
          showComboBanner('1 HIT', '輕擊・金弧橫掃斬');
        } else if (player.comboStep === 2) {
          SoundFX.swing(); player.x += player.facing * 14;
          showComboBanner('2 HIT', '二連擊・雙重反手斬');
        } else {
          SoundFX.heavyHit(); player.x += player.facing * 18;
          spawnDust(player.x + player.facing * 65, player.z, 9);
          spawnSpark(player.x + player.facing * 72, player.z - 20, '#ffd54f', 12, 7);
          shakePower = 6; shakeTimer = 0.14;
          showComboBanner('FINISHER!', '終結技・大地衝擊波');
        }
      }
    } else if (pJump && player.y === 0) {
      player.vy = -530; player.state = 'jump'; SoundFX.jump(); spawnDust(player.x, player.z, 4);
    }
  }

  if (player.y < 0 || player.vy < 0) {
    player.y += player.vy * dt; player.vy += 1350 * dt;
    if (player.state === 'jumpkick') performHit(135, 58, 22, 240, -220, true);
    if (player.y >= 0) {
      player.y = 0; player.vy = 0; player.landSquash = 1;
      spawnDust(player.x, player.z, 4);
      if (player.state === 'jump' || player.state === 'jumpkick') player.state = 'idle';
    }
  }

  player.z = Math.max(GROUND_TOP, Math.min(GROUND_BOTTOM, player.z));
  player.x = Math.max(cameraX + 55, Math.min(zoneLocked ? cameraX + VIEW_W - 55 : WORLD_W - 80, player.x));

  const az = ZONES[currentZoneIndex];
  if (az && !az.spawned && player.x >= az.triggerX) {
    az.spawned = true; zoneLocked = true; showGo = false;
    const total = randInt(az.minTotal, az.maxTotal);
    if (az.boss) {
      spawnRandomEnemy(az, 'boss');
      spawnRandomEnemy(az);
      remainingToSpawn = Math.max(0, total - 1);
    } else {
      const firstWave = Math.min(2, total);
      for (let i = 0; i < firstWave; i++) spawnRandomEnemy(az);
      remainingToSpawn = total - firstWave;
    }
    nextSpawnTimer = rand(1.4, 2.6);
  }

  if (az && az.spawned && remainingToSpawn > 0) {
    nextSpawnTimer -= dt;
    const aliveCount = enemies.filter(e => e.hp > 0).length;
    if (nextSpawnTimer <= 0 || aliveCount <= 1) {
      spawnRandomEnemy(az); remainingToSpawn--; nextSpawnTimer = rand(1.8, 3.2);
    }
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
    if (e.y < 0 || e.vy < 0) {
      e.y += e.vy * dt; e.vy += 1250 * dt;
      if (e.y >= 0) { e.y = 0; e.vy = 0; e.landSquash = 0.8; spawnDust(e.x, e.z, 3); }
    }
    if (e.hp <= 0) { e.stateTimer += dt; return; }
    if (e.state === 'hurt' || e.state === 'knockdown') { e.x += e.vx * dt; e.vx *= Math.pow(0.06, dt); e.stateTimer -= dt; if (e.stateTimer <= 0 && e.y === 0) e.state = 'idle'; }
    else if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (e.stateTimer < 0.25 && e.stateTimer > 0.14 && Math.abs(player.x - e.x) < (e.type==='boss'?145:105) && Math.abs(player.z - e.z) < 46 && player.y > -35) hurtPlayer(e.type==='boss'?18:10, e.facing);
      if (e.stateTimer <= 0) e.state = 'idle';
    } else {
      const dx = player.x - e.x, dz = player.z - e.z;
      e.facing = dx >= 0 ? 1 : -1; e.attackCd -= dt;
      if (Math.abs(dx) > (e.type==='boss'?115:85) || Math.abs(dz) > 26) {
        e.x += Math.sign(dx) * (e.type==='goblin'?115:98) * dt; e.z += Math.sign(dz) * 75 * dt; e.walkPhase += dt * 9; e.state = 'walk';
      } else { e.state = 'idle'; if (e.attackCd <= 0) { e.state = 'attack'; e.attackVariant = Math.random() < 0.45 ? 1 : 0; e.stateTimer = 0.48; e.attackCd = rand(1.3, 1.9); } }
    }
    e.z = Math.max(GROUND_TOP, Math.min(GROUND_BOTTOM, e.z));
  });
  enemies = enemies.filter(e => e.hp > 0 || e.stateTimer < 0.6);

  pickups.forEach(pk => {
    pk.life -= dt;
    if (pk.y < 0 || pk.vy < 0) { pk.y += pk.vy * dt; pk.vy += 900 * dt; if (pk.y >= 0) { pk.y = 0; pk.vy = 0; } }
    if (Math.abs(pk.x - player.x) < 56 && Math.abs(pk.z - player.z) < 44) {
      if (pk.type === 'potion') { player.hp = Math.min(player.maxHp, player.hp + 35); spawnText(player.x, player.z - 120, '+35 HP', '#7ae06c'); }
      else { score += 200; spawnText(player.x, player.z - 120, '+200', '#ffe066'); }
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
function updateHUD() {
  const t = enemies.find(e => e.type === 'boss' && e.hp > 0) || (lastTargetEnemy && lastTargetEnemy.hp > 0 ? lastTargetEnemy : null);
  const key = [Math.ceil(player.hp), player.maxHp, Math.round(player.sp), currentZoneIndex, kills, score, showGo, t && t.id, t && t.hp].join('|');
  if (key === hudCache) return;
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

function drawSheetFrame(sheet, frameIndex, totalFrames, drawHeight, yOffset = 26) {
  const fw = sheet.width / totalFrames;
  const fh = sheet.height;
  const safeFrame = Math.min(totalFrames - 1, Math.max(0, frameIndex));
  const sx = safeFrame * fw;
  const dw = (fw / fh) * drawHeight;
  ctx.drawImage(sheet, sx, 0, fw, fh, -dw * 0.5, -drawHeight + yOffset, dw, drawHeight);
}

const RUN_SEQ = [1, 2, 3, 2];

function drawPlayer() {
  const st = getEquipStats();
  ctx.save();
  const shadowScale = Math.max(0.55, 1 + player.y / 280);
  ctx.fillStyle = 'rgba(58,42,26,0.28)';
  ctx.beginPath(); ctx.ellipse(player.x, player.z, 44 * shadowScale, 14 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();
  if (player.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.translate(player.x, player.z + player.y);
  ctx.scale(player.facing, 1);

  if (player.state === 'magic') {
    ctx.save();
    // 翡翠綠 + 金黃色雙層龍捲風氣場
    for (let ring = 0; ring < 3; ring++) {
      const ry = -32 - ring * 44;
      const rx = 95 + ring * 26 + Math.sin(time * 32 + ring) * 10;
      ctx.strokeStyle = ring % 2 === 0 ? 'rgba(105, 224, 120, 0.82)' : (st.weapon.glow || 'rgba(255, 224, 102, 0.88)');
      ctx.lineWidth = 10 - ring * 2;
      ctx.beginPath();
      ctx.ellipse(0, ry, rx, 26 + ring * 6, 0, time * (12 + ring * 4), time * (12 + ring * 4) + Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (ASSETS.hero_actions) {
    let frame = 0, bob = 0, tilt = 0, sx = 1, sy = 1;
    if (player.state === 'hurt') { frame = 7; tilt = -0.08; }
    else if (player.state === 'jumpkick') { frame = 6; tilt = 0.08; sx = 1.04; sy = 0.96; }
    else if (player.state === 'magic') { frame = 5; sx = 1.06; sy = 0.96; }
    else if (player.state === 'attack') { frame = player.comboStep === 3 ? 5 : 4; tilt = 0.06; sx = 1.04; sy = 0.97; }
    else if (player.state === 'walk') { frame = RUN_SEQ[Math.floor(player.walkPhase) % RUN_SEQ.length]; bob = -Math.abs(Math.sin(player.walkPhase)) * 6; }
    else if (player.state === 'jump') { frame = 6; sx = 0.94; sy = 1.06; }
    else { const br = Math.sin(time * 4.5); bob = br * 2; sx = 1 - br * 0.012; sy = 1 + br * 0.015; }
    if (player.landSquash > 0) { sx += player.landSquash * 0.14; sy -= player.landSquash * 0.12; }

    ctx.translate(0, bob);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    drawSheetFrame(ASSETS.hero_actions, frame, 8, SPRITE_SIZES.player, 26);

    if (player.state === 'attack' && player.stateTimer < 0.3 && player.stateTimer > 0.03) {
      ctx.save();
      ctx.lineCap = 'round';
      const rBase = st.rangeBonus * 0.4;
      if (player.comboStep === 1) {
        // 第一段：金黃銳利單弧橫掃
        ctx.strokeStyle = st.weapon.glow || 'rgba(255, 224, 102, 0.9)';
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(40, -90, 82 + rBase, -1.1, 0.42); ctx.stroke();
      } else if (player.comboStep === 2) {
        // 第二段：亮白＋淡金雙重反手交錯光弧
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(42, -96, 88 + rBase, -0.5, 1.05); ctx.stroke();
        ctx.strokeStyle = st.weapon.glow || 'rgba(255, 213, 79, 0.85)';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(34, -84, 72 + rBase, -1.35, 0.25); ctx.stroke();
      } else {
        // 第三段終結技：扇形衝擊波＋地面能量環
        ctx.strokeStyle = st.weapon.glow || 'rgba(255, 167, 38, 0.95)';
        ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(46, -86, 104 + rBase, -1.35, 0.55); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 238, 88, 0.85)';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(72, -10, 62 + (0.36 - player.stateTimer) * 140, 20, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    } else if (player.state === 'jumpkick') {
      // 空中飛踢衝擊拖尾
      ctx.save();
      ctx.strokeStyle = st.weapon.glow || 'rgba(255, 224, 102, 0.9)';
      ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(58, -62, 46, -0.9, 0.9); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  ctx.fillStyle = '#4e9168'; ctx.strokeStyle = '#4a3525'; ctx.lineWidth = 3;
  drawRoundRect(-24, -100, 48, 76, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fde3cb'; ctx.beginPath(); ctx.arc(0, -118, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawEnemy(e) {
  ctx.save();
  const shadowScale = Math.max(0.55, 1 + e.y / 280);
  ctx.fillStyle = 'rgba(58,42,26,0.28)';
  ctx.beginPath(); ctx.ellipse(e.x, e.z, e.radius * shadowScale, 14 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(e.x, e.z + e.y);
  ctx.scale(e.facing, 1);
  if (e.hp <= 0) ctx.globalAlpha = Math.max(0, 1 - e.stateTimer * 1.8);

  const sheet = e.type === 'boss' ? ASSETS.boss_actions
              : e.type === 'bandit' ? ASSETS.bandit_actions
              : ASSETS.goblin_actions;

  if (sheet) {
    let frame = 0, bob = 0, tilt = 0, sx = 1, sy = 1;
    if (e.state === 'hurt' || e.state === 'knockdown' || e.hp <= 0) { frame = 7; if (e.y < -8) tilt = -0.22; }
    else if (e.state === 'attack') { frame = e.attackVariant === 1 ? 5 : 4; tilt = 0.06; sx = 1.05; sy = 0.96; }
    else if (e.state === 'walk') { frame = RUN_SEQ[Math.floor(e.walkPhase) % RUN_SEQ.length]; bob = -Math.abs(Math.sin(e.walkPhase)) * 6; }
    else { const br = Math.sin(time * 4 + e.id); bob = br * 2; sx = 1 - br * 0.014; sy = 1 + br * 0.016; }
    if (e.landSquash > 0) { sx += e.landSquash * 0.12; sy -= e.landSquash * 0.1; }

    ctx.translate(0, bob);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    const h = e.type === 'boss' ? SPRITE_SIZES.boss : (e.type === 'bandit' ? SPRITE_SIZES.bandit : SPRITE_SIZES.goblin);
    drawSheetFrame(e.hitFlash > 0 ? getFlashSheet(sheet) : sheet, frame, 8, h, 26);

    if (e.state === 'attack' && e.stateTimer < 0.28 && e.stateTimer > 0.1) {
      ctx.save();
      ctx.strokeStyle = e.type === 'boss' ? 'rgba(255, 112, 67, 0.85)' : 'rgba(255, 183, 77, 0.78)';
      ctx.lineWidth = e.type === 'boss' ? 11 : 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(36, -h * 0.45, e.type === 'boss' ? 98 : 68, -0.8, 0.7); ctx.stroke();
      ctx.restore();
    }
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
  ctx.beginPath(); ctx.ellipse(p.x, p.z, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(p.x, p.z);
  if (ASSETS.items_sheet) {
    const frame = p.type === 'chest' ? 1 : 0;
    drawSheetFrame(p.hitFlash > 0 ? getFlashSheet(ASSETS.items_sheet) : ASSETS.items_sheet, frame, 4, SPRITE_SIZES.prop, 14);
  } else {
    ctx.fillStyle = p.hitFlash > 0 ? '#fff' : (p.type === 'chest' ? '#c89b54' : '#b27f4e');
    ctx.strokeStyle = '#4a3525'; ctx.lineWidth = 3;
    drawRoundRect(-26, -50, 52, 50, 10); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawPickup(pk) {
  ctx.save();
  ctx.fillStyle = 'rgba(58,42,26,0.2)';
  ctx.beginPath(); ctx.ellipse(pk.x, pk.z, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(pk.x, pk.z + pk.y + Math.sin(time * 5) * 4);
  if (ASSETS.items_sheet) {
    const frame = pk.type === 'potion' ? 2 : 3;
    drawSheetFrame(ASSETS.items_sheet, frame, 4, SPRITE_SIZES.pickup, 10);
  } else {
    ctx.fillStyle = pk.type === 'potion' ? '#6fe085' : '#ffda61';
    ctx.strokeStyle = '#4a3525'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, -16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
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
      ctx.font = '900 24px "Noto Sans TC"'; ctx.textAlign = 'center';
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
