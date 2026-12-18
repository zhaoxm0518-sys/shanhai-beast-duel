// cards.js — the Shanhai beast card pool and the five-element relations.
// 五行 (wuxing): 木 wood, 火 fire, 土 earth, 金 metal, 水 water.
// Conquest cycle 相克: 木克土 土克水 水克火 火克金 金克木.
// Generation cycle 相生: 木生火 火生土 土生金 金生水 水生木.

export const ELEMENTS = {
  wood:  { key: 'wood',  glyph: '木', label: '木 · Wood',  color: '#4ade80', deep: '#14532d', shape: 'leaf' },
  fire:  { key: 'fire',  glyph: '火', label: '火 · Fire',  color: '#f87171', deep: '#7f1d1d', shape: 'flame' },
  earth: { key: 'earth', glyph: '土', label: '土 · Earth', color: '#fbbf24', deep: '#78350f', shape: 'mountain' },
  metal: { key: 'metal', glyph: '金', label: '金 · Metal', color: '#fde68a', deep: '#713f12', shape: 'diamond' },
  water: { key: 'water', glyph: '水', label: '水 · Water', color: '#60a5fa', deep: '#1e3a8a', shape: 'wave' },
};
export const ELEMENT_ORDER = ['wood', 'fire', 'earth', 'metal', 'water'];

// CONQUERS[a] = the element a overcomes (+2 damage when attacking it).
export const CONQUERS = { wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood' };
// GENERATES[a] = the element a nourishes (playing it next grants +1/+1 chain).
export const GENERATES = { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' };

export function elementAdvantage(attackerElement, defenderElement) {
  if (CONQUERS[attackerElement] === defenderElement) return 1;   // 克制 conquest
  if (CONQUERS[defenderElement] === attackerElement) return -1;  // 被克 overcome
  return 0;
}
export function generatesChain(previousElement, nextElement) {
  return previousElement != null && GENERATES[previousElement] === nextElement;
}

// Keyword abilities, shown on the card face and resolved in combat.js.
export const KEYWORDS = {
  guard:     { glyph: '守护', label: '守护 Guard',     text: '守护：敌方必须先攻击它' },
  swift:     { glyph: '疾风', label: '疾风 Swift',     text: '疾风：登场当回合可攻击' },
  lifesteal: { glyph: '吸血', label: '吸血 Lifesteal', text: '吸血：造成伤害时治疗英雄' },
  flame:     { glyph: '烈焰', label: '烈焰 Flame',     text: '烈焰：登场对随机敌兽造成2伤' },
  heal:      { glyph: '回春', label: '回春 Renewal',   text: '回春：登场治疗英雄4点' },
  insight:   { glyph: '洞察', label: '洞察 Insight',   text: '洞察：登场抽一张牌' },
  shield:    { glyph: '护盾', label: '护盾 Shield',    text: '护盾：抵挡一次伤害' },
  roar:      { glyph: '怒吼', label: '怒吼 Roar',      text: '怒吼：登场时我方全体+1攻' },
};

// 18 beasts from the Classic of Mountains and Seas (山海经), 3–4 per element.
// seal = the big single-character stamp that is the card's artwork.
export const CARD_POOL = [
  // 木 Wood — growth, insight, renewal
  { id: 'qinglong', name: '青龙', pinyin: 'Qīnglóng', seal: '龙', element: 'wood', cost: 7, attack: 7, health: 8, keyword: 'roar',      lore: '东方之神，春生万物' },
  { id: 'jiuweihu', name: '九尾狐', pinyin: 'Jiǔwěihú', seal: '狐', element: 'wood', cost: 3, attack: 3, health: 3, keyword: 'insight', lore: '青丘之狐，音如婴儿' },
  { id: 'baize',    name: '白泽', pinyin: 'Báizé', seal: '泽', element: 'wood', cost: 4, attack: 3, health: 5, keyword: 'heal',      lore: '通万物之情，晓天下鬼神' },
  { id: 'lushu',    name: '鹿蜀', pinyin: 'Lùshǔ', seal: '鹿', element: 'wood', cost: 1, attack: 2, health: 1, keyword: 'swift',     lore: '其状如马而白首，佩之宜子孙' },
  // 火 Fire — flame, speed, lifesteal
  { id: 'zhuque',   name: '朱雀', pinyin: 'Zhūquè', seal: '雀', element: 'fire', cost: 6, attack: 6, health: 5, keyword: 'flame',     lore: '南方之神，浴火而翔' },
  { id: 'bifang',   name: '毕方', pinyin: 'Bìfāng', seal: '毕', element: 'fire', cost: 3, attack: 4, health: 2, keyword: 'swift',     lore: '一足之鸟，所至有火' },
  { id: 'fenghuang',name: '凤凰', pinyin: 'Fènghuáng', seal: '凰', element: 'fire', cost: 8, attack: 8, health: 7, keyword: 'flame',     lore: '百鸟之王，非梧桐不栖' },
  { id: 'zhulong',  name: '烛龙', pinyin: 'Zhúlóng', seal: '烛', element: 'fire', cost: 5, attack: 5, health: 5, keyword: 'lifesteal', lore: '睁眼为昼，闭眼为夜' },
  // 土 Earth — guards and weight
  { id: 'qilin',    name: '麒麟', pinyin: 'Qílín', seal: '麟', element: 'earth', cost: 6, attack: 6, health: 7, keyword: 'guard',    lore: '仁兽出，天下安宁' },
  { id: 'bixi',     name: '赑屃', pinyin: 'Bìxì', seal: '屃', element: 'earth', cost: 4, attack: 2, health: 7, keyword: 'guard',    lore: '龙生九子，力能负碑' },
  { id: 'kuiniu',   name: '夔牛', pinyin: 'Kuíniú', seal: '夔', element: 'earth', cost: 5, attack: 5, health: 6, keyword: 'roar',     lore: '一足之牛，声如雷霆' },
  { id: 'taotie',   name: '饕餮', pinyin: 'Tāotiè', seal: '饕', element: 'earth', cost: 5, attack: 6, health: 4, keyword: 'lifesteal', lore: '贪食之兽，有首无身' },
  // 金 Metal — blades and shields
  { id: 'baihu',    name: '白虎', pinyin: 'Báihǔ', seal: '虎', element: 'metal', cost: 6, attack: 7, health: 5, keyword: 'swift',    lore: '西方之神，主杀伐' },
  { id: 'qiongqi',  name: '穷奇', pinyin: 'Qióngqí', seal: '穷', element: 'metal', cost: 4, attack: 5, health: 3, keyword: 'lifesteal', lore: '状如虎而有翼，食人从首始' },
  { id: 'suanni',   name: '狻猊', pinyin: 'Suānní', seal: '猊', element: 'metal', cost: 2, attack: 2, health: 3, keyword: 'shield',   lore: '形如狮，喜烟好坐' },
  { id: 'pixiu',    name: '貔貅', pinyin: 'Píxiū', seal: '貅', element: 'metal', cost: 3, attack: 3, health: 4, keyword: 'shield',   lore: '只进不出，招财进宝' },
  // 水 Water — depth, guards, insight
  { id: 'xuanwu',   name: '玄武', pinyin: 'Xuánwǔ', seal: '武', element: 'water', cost: 6, attack: 4, health: 9, keyword: 'guard',    lore: '北方之神，龟蛇合体' },
  { id: 'kunpeng',  name: '鲲鹏', pinyin: 'Kūnpéng', seal: '鹏', element: 'water', cost: 8, attack: 8, health: 8, keyword: 'insight',  lore: '北冥有鱼，其名为鲲' },
  { id: 'yinglong', name: '应龙', pinyin: 'Yìnglóng', seal: '应', element: 'water', cost: 5, attack: 5, health: 5, keyword: 'swift',    lore: '有翼之龙，助禹治水' },
];

export const cardById = (id) => CARD_POOL.find((c) => c.id === id);

// Each side's deck: two copies of every beast, shuffled with the game RNG.
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARD_POOL) deck.push(card.id, card.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
