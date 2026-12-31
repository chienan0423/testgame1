// 遊戲常數與集中設定 (v8)
const VIEW_W = 1200, VIEW_H = 675, WORLD_W = 3400;
const GROUND_TOP = 430, GROUND_BOTTOM = 605;

// 人物體型放大（主角 290）
const SPRITE_SIZES = {
  hero: 290,
  goblin: 242,
  bandit: 266,
  boss: 318
};

// 圖檔候選路徑（優先透明背景 .png）
const ASSET_CANDIDATES = {
  bg_stage1: ['./images/bg_stage1.jpg', './images/bg_stage1.png', './bg_stage1.jpg', './bg_stage1.png'],
  hero_actions: ['./images/hero_actions.png', './images/hero_actions.jpg', './hero_actions.png', './hero_actions.jpg'],
  goblin_actions: ['./images/goblin_actions.png', './images/goblin_actions.jpg', './goblin_actions.png', './goblin_actions.jpg'],
  bandit_actions: ['./images/bandit_actions.png', './images/bandit_actions.jpg', './bandit_actions.png', './bandit_actions.jpg'],
  boss_actions: ['./images/boss_actions.png', './images/boss_actions.jpg', './boss_actions.png', './boss_actions.jpg'],
  items_sheet: ['./images/items_sheet.png', './images/items_sheet.jpg', './items_sheet.png', './items_sheet.jpg'],
  vfx_sheet: ['./images/vfx_sheet.png', './images/vfx_sheet.jpg', './vfx_sheet.png', './vfx_sheet.jpg'],
  equip_sheet: ['./images/equip_sheet.png', './images/equip_sheet.jpg', './equip_sheet.png', './equip_sheet.jpg']
};

// 裝備資料庫（gridCol / gridRow 對應 equip_sheet.png 的 3x2 網格）
const EQUIPMENT_DB = {
  weapons: [
    { id: 'wood_staff', name: '海邊木法杖', emoji: '🪵', col: 0, row: 0, atk: 16, rangeBonus: 0, crit: 0.05, arcColor: 'rgba(255, 224, 102, 0.92)', glow: null, desc: '基礎木杖' },
    { id: 'coral_staff', name: '珊瑚輝光杖', emoji: '🪸', col: 1, row: 0, atk: 24, rangeBonus: 20, crit: 0.15, arcColor: 'rgba(255, 138, 128, 0.95)', glow: 'rgba(255, 148, 130, 0.55)', desc: '攻+8 距+20 暴+10%' },
    { id: 'thunder_staff', name: '雷鳴貝殼杖', emoji: '⚡', col: 2, row: 0, atk: 34, rangeBonus: 36, crit: 0.25, arcColor: 'rgba(100, 220, 255, 0.95)', glow: 'rgba(90, 215, 255, 0.65)', desc: '攻+18 距+36 暴+20%' }
  ],
  armors: [
    { id: 'swimsuit', name: '輕便泳裝', emoji: '👙', col: 0, row: 1, maxHpBonus: 0, def: 0, speedBonus: 0, aura: null, desc: '輕巧透氣' },
    { id: 'forest_cloak', name: '森之守護披肩', emoji: '🍃', col: 1, row: 1, maxHpBonus: 30, def: 0.15, speedBonus: 25, aura: 'rgba(110, 224, 133, 0.38)', desc: 'HP+30 減傷15% 速+' },
    { id: 'valkyrie_armor', name: '戰神羽飾護甲', emoji: '🛡️', col: 2, row: 1, maxHpBonus: 65, def: 0.28, speedBonus: 35, aura: 'rgba(255, 215, 90, 0.45)', desc: 'HP+65 減傷28% 金光' }
  ]
};

// 隨機波次設定
const ZONES_TEMPLATE = [
  { name: '區 1/3：林間道路', lockX: 0, triggerX: 60, minTotal: 3, maxTotal: 4, boss: false, pool: ['goblin', 'goblin', 'goblin', 'bandit'] },
  { name: '區 2/3：樹屋空地', lockX: 1050, triggerX: 1180, minTotal: 5, maxTotal: 7, boss: false, pool: ['goblin', 'bandit'] },
  { name: '區 3/3：古老石拱門', lockX: 2150, triggerX: 2300, minTotal: 2, maxTotal: 3, boss: true, pool: ['goblin', 'bandit'] }
];
