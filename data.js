// 遊戲設定、圖檔清單、關卡波次與裝備資料庫

const VIEW_W = 1200, VIEW_H = 675, WORLD_W = 3400;
const GROUND_TOP = 430, GROUND_BOTTOM = 605;

// 放大後的人物繪製高度（比原本大上約 35%，更符合街機橫向動作遊戲比例）
const SPRITE_SIZES = {
  player: 232,
  goblin: 210,
  bandit: 232,
  boss: 278,
  prop: 86,
  pickup: 56
};

const ASSET_CANDIDATES = {
  bg_stage1: ['./images/bg_stage1.jpg', './images/bg_stage1.png', './bg_stage1.jpg', './bg_stage1.png'],
  hero_actions: ['./images/hero_actions.png', './images/hero_actions.jpg', './hero_actions.png', './hero_actions.jpg'],
  goblin_actions: ['./images/goblin_actions.png', './images/goblin_actions.jpg', './goblin_actions.png', './goblin_actions.jpg'],
  bandit_actions: ['./images/bandit_actions.png', './images/bandit_actions.jpg', './bandit_actions.png', './bandit_actions.jpg'],
  boss_actions: ['./images/boss_actions.png', './images/boss_actions.jpg', './boss_actions.png', './boss_actions.jpg'],
  items_sheet: ['./images/items_sheet.png', './images/items_sheet.jpg', './items_sheet.png', './items_sheet.jpg']
};

const ZONES = [
  { name: '區 1/3：林間道路', lockX: 0, triggerX: 60, spawned: false, minTotal: 3, maxTotal: 4, boss: false, pool: ['goblin', 'goblin', 'goblin', 'bandit'] },
  { name: '區 2/3：樹屋空地', lockX: 1050, triggerX: 1180, spawned: false, minTotal: 5, maxTotal: 7, boss: false, pool: ['goblin', 'bandit'] },
  { name: '區 3/3：古老石拱門', lockX: 2150, triggerX: 2300, spawned: false, minTotal: 2, maxTotal: 3, boss: true, pool: ['goblin', 'bandit'] }
];

// 裝備資料庫（玩家開局擁有基礎裝備，擊破木桶／寶箱或敵人有機會掉落更高階裝備）
const EQUIPMENT_DB = [
  {
    id: 'staff_wood',
    slot: 'weapon',
    name: '海邊木法杖',
    icon: '🪵',
    atk: 0, def: 0, hp: 0, spd: 1, range: 0, crit: 0,
    glow: null,
    desc: '基礎冒險法杖，平衡好上手。'
  },
  {
    id: 'staff_coral',
    slot: 'weapon',
    name: '珊瑚輝光杖',
    icon: '🪸',
    atk: 8, def: 0, hp: 0, spd: 1, range: 22, crit: 0.12,
    glow: 'rgba(255, 138, 101, 0.85)',
    desc: '攻擊 +8、攻擊距離 +22、暴擊率 12%。'
  },
  {
    id: 'staff_storm',
    slot: 'weapon',
    name: '雷鳴貝殼杖',
    icon: '⚡',
    atk: 15, def: 0, hp: 0, spd: 1.05, range: 35, crit: 0.22,
    glow: 'rgba(100, 221, 255, 0.9)',
    desc: '攻擊 +15、距離 +35、暴擊率 22%、速度 +5%。'
  },
  {
    id: 'armor_basic',
    slot: 'armor',
    name: '輕便泳裝',
    icon: '👙',
    atk: 0, def: 0, hp: 0, spd: 1, range: 0, crit: 0,
    desc: '活動自如的冒險裝束。'
  },
  {
    id: 'armor_leaf',
    slot: 'armor',
    name: '森之守護披肩',
    icon: '🍃',
    atk: 0, def: 0.2, hp: 30, spd: 1.08, range: 0, crit: 0,
    desc: '減傷 20%、最大 HP +30、移動速度 +8%。'
  },
  {
    id: 'armor_gold',
    slot: 'armor',
    name: '戰神羽飾護甲',
    icon: '🛡️',
    atk: 4, def: 0.35, hp: 50, spd: 1.12, range: 0, crit: 0.08,
    desc: '減傷 35%、最大 HP +50、攻擊 +4、速度 +12%。'
  }
];
