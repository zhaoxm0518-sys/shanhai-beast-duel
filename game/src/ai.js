// ai.js — the Shanhai Warden: readable intent forecast + its own turn plan.
// Because hands are open （明牌）, the intent strip tells the player exactly
// what the Warden is about to do, so every threat can be countered.
import { cardById, elementAdvantage, generatesChain} from './cards.js';
import { sideOf, canPlayCard, BOARD_LIMIT} from './state.js';
import { attackDamage, legalTargets} from './combat.js';

// Score one possible attack for the AI: lethal > guard removal > favourable
// trade (kill without dying, conquest bonus) > hitting the hero.
export function scoreAttack(game, attacker, targetBeast) {
const foe = sideOf(game, 'player');
const dealt = attackDamage(attacker, targetBeast);
if (!targetBeast) {
if (dealt >= foe.health) return 1000; // lethal
return 40 + dealt * 4;
}
let score = 30;
const kills = dealt >= targetBeast.health &&!targetBeast.shieldUp;
const diesToCounter = targetBeast.attack >= attacker.health &&!attacker.shieldUp;
if (targetBeast.keyword === 'guard') score += 45;
if (kills) score += 35 + targetBeast.attack * 3;
if (kills &&!diesToCounter) score += 30;
if (diesToCounter &&!kills) score -= 35;
const adv = elementAdvantage(attacker.element, targetBeast.element);
if (adv > 0) score += 18;
if (adv < 0) score -= 12;
if (targetBeast.shieldUp) score -= 10;
return score;
}

export function bestAttackFor(game, attacker) {
const legal = legalTargets(game, attacker);
let best = null;
for (const target of legal.beasts) {
const score = scoreAttack(game, attacker, target);
if (!best || score > best.score) best = { attacker, target, score};
}
if (legal.hero) {
const score = scoreAttack(game, attacker, null);
if (!best || score > best.score) best = { attacker, target: null, score};
}
return best;
}

// Which card the AI would play next: prefer conquest against the player's
// board, chain generation, guards when behind, and full mana use.
export function scorePlay(game, handIndex) {
const enemy = game.enemy;
const card = cardById(enemy.hand[handIndex]);
let score = card.cost * 6 + card.attack * 2 + card.health;
for (const foeBeast of game.player.board) {
const adv = elementAdvantage(card.element, foeBeast.element);
if (adv > 0) score += 14;
if (adv < 0) score -= 6;
}
if (generatesChain(enemy.lastElement, card.element)) score += 12;
if (card.keyword === 'guard' && game.player.board.length > enemy.board.length) score += 16;
if (card.keyword === 'flame' && game.player.board.length > 0) score += 8;
if (card.keyword === 'heal' && enemy.health < 18) score += 10;
if (card.cost === enemy.mana) score += 6; // perfect mana curve
return score;
}

export function chooseAiPlay(game) {
const enemy = game.enemy;
if (enemy.board.length >= BOARD_LIMIT) return -1;
let bestIndex = -1;
let bestScore = -Infinity;
enemy.hand.forEach((cardId, index) => {
if (!canPlayCard(game, 'enemy', index)) return;
// Lower difficulties sometimes play a weaker, readable card instead.
const noise = (1 - game.difficulty.aiSkill) * game.rng() * 60;
const score = scorePlay(game, index) - noise;
if (score > bestScore) { bestScore = score; bestIndex = index;}
});
return bestIndex;
}

// Forecast shown during the player's turn: the Warden's most dangerous
// ready attacker and its intended victim, plus its likely summon.
export function planOpponentIntent(game) {
const enemy = game.enemy;
const ready = enemy.board.filter((b) => b.ready || true); // ready next turn
let headline = '对手意图：蓄势待发';
let detail = '守卫下回合将召唤异兽并进攻，留意五行克制。';
let best = null;
for (const attacker of ready) {
const plan = bestAttackFor(game, attacker);
if (plan && (!best || plan.score > best.score)) best = plan;
}
if (best) {
const dealt = attackDamage(best.attacker, best.target);
if (best.target) {
const adv = elementAdvantage(best.attacker.element, best.target.element);
headline = `对手意图：${best.attacker.name}将攻击你的${best.target.name}`;
detail = `预计 ${dealt} 伤${adv > 0? '（克制+2！）': adv < 0? '（被克-1）': ''}，反击 ${best.target.attack}。${dealt >= best.target.health? '它将被击破——先手换掉它。': ''}`;
} else {
headline = `对手意图：${best.attacker.name}将直击你的英雄`;
detail = `预计 ${dealt} 伤。召唤守护或先击破它即可化解。`;
}
}
const nextMana = Math.min(10, enemy.manaMax + 1);
const affordable = enemy.hand.map(cardById).filter((c) => c.cost <= nextMana);
if (affordable.length > 0 && enemy.board.length < BOARD_LIMIT) {
const threat = affordable.sort((a, b) => b.cost - a.cost)[0];
detail += ` 其明牌【${threat.name}】${threat.cost}费下回合可登场。`;
}
return { headline, detail};
}
