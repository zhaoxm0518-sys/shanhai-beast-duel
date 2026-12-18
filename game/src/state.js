// state.js — game state, seeded RNG, drawing, turns, summoning, resonance.
import { buildDeck, cardById, generatesChain, ELEMENT_ORDER} from './cards.js';

export const HERO_HEALTH = 30;
export const HAND_LIMIT = 7;
export const BOARD_LIMIT = 4;
export const MANA_CAP = 10;

// Deterministic RNG (mulberry32) so?seed= screenshots are stable.
export function makeRng(seed) {
let a = (seed >>> 0) || 1;
return function rng() {
a |= 0; a = (a + 0x6d2b79f5) | 0;
let t = Math.imul(a ^ (a >>> 15), 1 | a);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}

let nextUid = 1;
export function makeBeast(cardId, owner) {
const card = cardById(cardId);
return {
uid: nextUid++, cardId, owner,
name: card.name, element: card.element, keyword: card.keyword,
attack: card.attack, health: card.health, maxHealth: card.health,
cost: card.cost, ready: card.keyword === 'swift', summonedTurn: -1,
shieldUp: card.keyword === 'shield', chained: false,
};
}

function makeSide(name, title, health, rng) {
return {
name, title, health, maxHealth: health,
mana: 0, manaMax: 0, deck: buildDeck(rng), hand: [], board: [],
fatigue: 0, lastElement: null, chain: 0,
playedElements: new Set(), resonanceUsed: false,
};
}

export const DIFFICULTIES = {
easy: { key: 'easy', label: '简单 Easy', aiHealth: 26, aiSkill: 0.35},
normal: { key: 'normal', label: '普通 Normal', aiHealth: 30, aiSkill: 0.75},
hard: { key: 'hard', label: '困难 Hard', aiHealth: 34, aiSkill: 1.0},
};

export const BLESSINGS = [
{ key: 'mana', glyph: '灵', name: '灵脉祝福', text: '开局灵力上限 +1，先手抢节奏', detail: '+1 starting mana crystal'},
{ key: 'health', glyph: '寿', name: '寿星祝福', text: '英雄生命 +6，厚积薄发', detail: '+6 hero health'},
{ key: 'cards', glyph: '慧', name: '慧眼祝福', text: '开局多抽 2 张，选牌更从容', detail: 'Draw 2 extra opening cards'},
];

export function createGame({ seed = 7, difficulty = 'normal'} = {}) {
nextUid = 1;
const rng = makeRng(seed);
const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;
const game = {
rng, seed, difficulty: diff, turn: 0, active: 'player', phase: 'blessing',
player: makeSide('你', '驭兽师 Beast Tamer', HERO_HEALTH, rng),
enemy: makeSide('山海守卫', 'Shanhai Warden', diff.aiHealth, rng),
log: [], winner: null,
stats: { cardsPlayed: 0, attacks: 0, biggestHit: 0, conquests: 0, chains: 0, resonance: false},
};
for (let i = 0; i < 4; i++) drawCard(game, 'player', true);
for (let i = 0; i < 4; i++) drawCard(game, 'enemy', true);
logEvent(game, '明牌对决开始：双方手牌公开，读牌制敌！');
return game;
}

export function sideOf(game, who) { return who === 'player'? game.player: game.enemy;}
export function foeOf(who) { return who === 'player'? 'enemy': 'player';}

export function logEvent(game, text) {
game.log.unshift(text);
if (game.log.length > 30) game.log.length = 30;
}

export function drawCard(game, who, silent = false) {
const side = sideOf(game, who);
if (side.deck.length === 0) {
side.fatigue += 1;
side.health -= side.fatigue;
logEvent(game, `${side.name}牌库已空，疲劳 ${side.fatigue} 点伤害`);
checkWinner(game);
return null;
}
const cardId = side.deck.pop();
if (side.hand.length >= HAND_LIMIT) {
logEvent(game, `${side.name}手牌已满，${cardById(cardId).name}被弃置`);
return null;
}
side.hand.push(cardId);
if (!silent) logEvent(game, `${side.name}抽了一张牌`);
return cardId;
}

export function applyBlessing(game, blessingKey) {
if (blessingKey === 'mana') game.player.manaMax += 1;
if (blessingKey === 'health') { game.player.health += 6; game.player.maxHealth += 6;}
if (blessingKey === 'cards') { drawCard(game, 'player', true); drawCard(game, 'player', true);}
const blessing = BLESSINGS.find((b) => b.key === blessingKey);
logEvent(game, `你选择了`);
game.phase = 'battle';
startTurn(game, 'player');
}

// Start of a side's turn: grow + refill mana, ready beasts, draw.
export function startTurn(game, who) {
const side = sideOf(game, who);
game.active = who;
if (who === 'player') game.turn += 1;
side.manaMax = Math.min(MANA_CAP, side.manaMax + 1);
side.mana = side.manaMax;
for (const beast of side.board) beast.ready = true;
drawCard(game, who, true);
logEvent(game, `— 第${game.turn}回合 · ${side.name}的回合（灵力 ${side.mana}/${side.manaMax}）—`);
}

export function canPlayCard(game, who, handIndex) {
const side = sideOf(game, who);
const card = cardById(side.hand[handIndex]);
return!!card && game.active === who &&!game.winner
&& side.mana >= card.cost && side.board.length < BOARD_LIMIT;
}

// Summon a beast from hand. Returns events for effects/audio, or null if illegal.
// Chain （相生） and resonance （天地共鸣） are settled here; keyword entry
// effects are settled by combat.resolveEntryEffect via the returned beast.
export function summonBeast(game, who, handIndex) {
if (!canPlayCard(game, who, handIndex)) return null;
const side = sideOf(game, who);
const foe = sideOf(game, foeOf(who));
const [cardId] = side.hand.splice(handIndex, 1);
const card = cardById(cardId);
side.mana -= card.cost;
const beast = makeBeast(cardId, who);
beast.summonedTurn = game.turn;
const events = [{ type: 'summon', beast}];

if (generatesChain(side.lastElement, card.element)) {
side.chain += 1;
beast.attack += 1; beast.health += 1; beast.maxHealth += 1; beast.chained = true;
if (who === 'player') game.stats.chains += 1;
events.push({ type: 'chain', beast, chain: side.chain});
logEvent(game, `相生连锁 ×${side.chain}！${card.name} +1/+1`);
} else {
side.chain = 0;
}
side.lastElement = card.element;
side.board.push(beast);
if (who === 'player') game.stats.cardsPlayed += 1;
logEvent(game, `${side.name}召唤${beast.attack}/${beast.health}`);

side.playedElements.add(card.element);
if (!side.resonanceUsed && ELEMENT_ORDER.every((el) => side.playedElements.has(el))) {
side.resonanceUsed = true;
foe.health -= 5;
side.health = Math.min(side.maxHealth, side.health + 5);
if (who === 'player') game.stats.resonance = true;
events.push({ type: 'resonance', who});
logEvent(game, `天地共鸣！${side.name}集齐五行：敌方英雄 -5，我方 +5`);
checkWinner(game);
}
return { beast, events};
}

export function checkWinner(game) {
if (game.winner) return game.winner;
if (game.enemy.health <= 0 && game.player.health > 0) game.winner = 'player';
else if (game.player.health <= 0) game.winner = 'enemy';
if (game.winner) game.phase = 'over';
return game.winner;
}

export function removeDeadBeasts(game) {
const dead = [];
for (const who of ['player', 'enemy']) {
const side = sideOf(game, who);
for (const beast of side.board) if (beast.health <= 0) dead.push(beast);
side.board = side.board.filter((b) => b.health > 0);
}
return dead;
}
