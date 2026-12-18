// main.js — boot, screen flow, player actions, AI turn pacing, shot mode.
// Shot mode (?shot=title|battle|victory|defeat&seed=N) renders real game
// states built by the game's own code, with a fixed seed for screenshots.
import { createGame, applyBlessing, summonBeast, startTurn, canPlayCard, BLESSINGS, makeBeast, sideOf} from './state.js';
import { resolveAttack, resolveEntryEffect, isLegalTarget} from './combat.js';
import { chooseAiPlay, bestAttackFor} from './ai.js';
import { renderBattle, renderTitle, renderBlessingChoice, renderEndScreen, renderHelp} from './render.js';
import { bindInput} from './input.js';
import { floatText, shakeElement, lungeElement, showBanner, spawnVictoryParticles, spawnAmbientMotes} from './effects.js';
import { sfx, toggleMute, isMuted, initAudio} from './audio.js';
import { cardById} from './cards.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

const ui = {
screen: 'title', difficulty: 'normal', muted: false, busy: false,
selectedHand: null, selectedAttacker: null, message: '', showHelp: false,
};
let game = null;
let toastTimer = null;

function toast(message) {
ui.message = message;
clearTimeout(toastTimer);
toastTimer = setTimeout(() => { ui.message = ''; draw();}, 2400);
}

function draw() {
let html = '';
if (ui.screen === 'title') html = renderTitle(ui);
else if (ui.screen === 'battle' || ui.screen === 'blessing') html = renderBattle(game, ui);
else if (ui.screen === 'over') html = renderEndScreen(game);
if (ui.screen === 'blessing') html += renderBlessingChoice(BLESSINGS);
if (ui.showHelp) html += renderHelp();
app.innerHTML = html;
spawnAmbientMotes(app);
if (ui.screen === 'over' && game.winner === 'player') {
spawnVictoryParticles(app.querySelector('.particle-field'));
}
}

const beastEl = (beast) => app.querySelector(`[data-beast="${beast.uid}"]`);
const heroEl = (who) => app.querySelector(`[data-hero="${who}"]`);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, shot? 0: ms));

// Play the presentation side of combat/summon events after a re-render.
function presentEvents(events) {
for (const event of events) {
if (event.type === 'attack') {
lungeElement(beastEl(event.attacker), event.attacker.owner === 'player'? -1: 1);
const targetEl = event.target? beastEl(event.target): heroEl(event.attacker.owner === 'player'? 'enemy': 'player');
shakeElement(targetEl);
floatText(targetEl, `-${event.dealt}`, event.advantage > 0? 'conquest': 'dmg');
if (event.advantage > 0) { floatText(beastEl(event.attacker), '克制！', 'conquest'); sfx.conquest();}
else sfx.attack();
if (event.counter > 0) floatText(beastEl(event.attacker), `-${event.counter}`, 'dmg');
}
if (event.type === 'chain') { floatText(beastEl(event.beast), `相生连锁 ×${event.chain}`, 'chain'); sfx.chain();}
if (event.type === 'resonance') { showBanner('天地共鸣', '集齐五行 · 敌方 -5 · 我方 +5'); sfx.resonance();}
if (event.type === 'flame') {
const el = event.victim? beastEl(event.victim): heroEl(event.beast.owner === 'player'? 'enemy': 'player');
floatText(el, `🔥-${event.amount}`, 'dmg'); shakeElement(el);
}
if (event.type === 'heal' && event.amount > 0) { floatText(heroEl(event.who), `+${event.amount}`, 'heal'); sfx.heal();}
if (event.type === 'roar') floatText(beastEl(event.beast), '怒吼！全体+1攻', 'chain');
if (event.type === 'insight') floatText(beastEl(event.beast), '洞察抽牌', 'chain');
}
}

function finishIfOver() {
if (!game.winner) return false;
ui.screen = 'over';
ui.busy = false;
draw();
if (game.winner === 'player') sfx.victory(); else sfx.defeat();
return true;
}

async function playHandCard(index) {
if (ui.busy ||!game || game.active!== 'player' || game.winner) return;
if (!canPlayCard(game, 'player', index)) {
const card = cardById(game.player.hand[index] || '');
toast(game.player.board.length >= 4? '场上异兽已满（上限4）': `灵力不足：${card? card.name: ''}需要 ${card? card.cost: '?'} 点`);
return;
}
ui.busy = true;
ui.selectedHand = null;
ui.selectedAttacker = null;
const result = summonBeast(game, 'player', index);
sfx.summon();
draw();
presentEvents(result.events);
await wait(420);
const entryEvents = resolveEntryEffect(game, result.beast);
draw();
presentEvents(entryEvents);
ui.busy = false;
if (!finishIfOver()) draw();
}

async function playerAttack(targetBeast) {
const attacker = ui.selectedAttacker;
if (!attacker || ui.busy) return;
if (!isLegalTarget(game, attacker, targetBeast)) {
toast(targetBeast === null? '对方有守护异兽，必须先攻击守护': '必须先攻击守护异兽');
return;
}
ui.busy = true;
ui.selectedAttacker = null;
const events = resolveAttack(game, attacker, targetBeast);
draw();
presentEvents(events);
await wait(520);
ui.busy = false;
if (!finishIfOver()) draw();
}

async function runAiTurn() {
ui.busy = true;
startTurn(game, 'enemy');
showBanner('对手回合', '山海守卫行动中…');
sfx.turn();
draw();
await wait(750);
// Summon while the AI has a play it wants (bounded, board-capped).
for (let guard = 0; guard < 6 &&!game.winner; guard++) {
const index = chooseAiPlay(game);
if (index < 0) break;
const result = summonBeast(game, 'enemy', index);
if (!result) break;
sfx.summon();
draw();
presentEvents(result.events);
await wait(560);
const entryEvents = resolveEntryEffect(game, result.beast);
draw();
presentEvents(entryEvents);
await wait(420);
if (finishIfOver()) return;
}
// Attack with every ready beast, best plan first.
for (let guard = 0; guard < 8 &&!game.winner; guard++) {
const ready = game.enemy.board.filter((b) => b.ready && b.health > 0);
if (ready.length === 0) break;
let best = null;
for (const attacker of ready) {
const plan = bestAttackFor(game, attacker);
if (plan && (!best || plan.score > best.score)) best = plan;
}
if (!best) break;
const events = resolveAttack(game, best.attacker, best.target);
draw();
presentEvents(events);
await wait(640);
if (finishIfOver()) return;
}
startTurn(game, 'player');
showBanner(`第 ${game.turn} 回合`, '你的回合 · 读明牌，制敌先机');
sfx.turn();
ui.busy = false;
draw();
}

function newGame() {
game = createGame({ seed: shot? seed: (Date.now() % 100000), difficulty: ui.difficulty});
ui.selectedHand = null;
ui.selectedAttacker = null;
ui.busy = false;
ui.screen = 'blessing';
draw();
}

// ---- Shot mode: build a real mid-game / end state with game code only ----
function placeBeast(who, cardId, { attack, health, ready = true, shieldUp} = {}) {
const beast = makeBeast(cardId, who);
if (attack!= null) beast.attack = attack;
if (health!= null) { beast.health = health; beast.maxHealth = Math.max(health, beast.maxHealth);}
beast.ready = ready;
if (shieldUp!= null) beast.shieldUp = shieldUp;
sideOf(game, who).board.push(beast);
sideOf(game, who).playedElements.add(beast.element);
return beast;
}

function setupShotBattle() {
game = createGame({ seed, difficulty: 'normal'});
game.phase = 'battle';
game.turn = 6;
game.active = 'player';
game.player.health = 22; game.enemy.health = 18;
game.player.manaMax = 6; game.player.mana = 5;
game.enemy.manaMax = 6; game.enemy.mana = 1;
game.player.hand = ['baihu', 'baize', 'bifang', 'yinglong', 'suanni'];
game.enemy.hand = ['zhuque', 'bixi', 'qiongqi', 'jiuweihu'];
game.player.deck = game.player.deck.slice(0, 21);
game.enemy.deck = game.enemy.deck.slice(0, 23);
placeBeast('enemy', 'xuanwu', { health: 7}); // 水守护 4/7
placeBeast('enemy', 'zhulong', { health: 4}); // 火 5/4
placeBeast('enemy', 'pixiu', { health: 4, shieldUp: true}); // 金 3/4 护盾
placeBeast('player', 'qinglong', { attack: 8, health: 8}); // 木 8/8 (怒吼后）
placeBeast('player', 'kuiniu', { attack: 6, health: 5}); // 土 6/5
placeBeast('player', 'bifang', { attack: 4, health: 2}); // 火 4/2
game.player.chain = 2;
game.player.lastElement = 'fire';
game.stats = { cardsPlayed: 7, attacks: 5, biggestHit: 9, conquests: 3, chains: 2, resonance: false};
game.log = [
'克制！青龙克制赑屃，伤害 +2',
'你召唤4/2，疾风可立即攻击',
'相生连锁 ×2！毕方 +1/+1',
'烛龙吸血，山海守卫回复 3 点生命',
'— 第6回合 · 你的回合（灵力 5/6）—',
];
ui.screen = 'battle';
ui.selectedAttacker = game.player.board[0];
}

function setupShotEnd(won) {
setupShotBattle();
game.turn = won? 9: 11;
game.winner = won? 'player': 'enemy';
game.phase = 'over';
game.player.health = won? 14: 0;
game.enemy.health = won? 0: 9;
game.stats = { cardsPlayed: 11, attacks: 9, biggestHit: 11, conquests: 5, chains: 3, resonance: true};
ui.screen = 'over';
ui.selectedAttacker = null;
}

const handlers = {
start: () => { initAudio(); sfx.summon(); newGame();},
restart: () => { initAudio(); ui.screen = 'title'; game = null; draw();},
difficulty: (data) => { ui.difficulty = data.diff; sfx.select(); draw();},
blessing: (data) => {
applyBlessing(game, data.blessing);
ui.screen = 'battle';
showBanner('第 1 回合', '你的回合 · 明牌对决开始');
sfx.chain();
draw();
},
help: () => { ui.showHelp =!ui.showHelp; draw();},
'close-help': () => { ui.showHelp = false; draw();},
mute: () => { ui.muted = toggleMute(); draw();},
'end-turn': () => {
if (!game || ui.busy || game.active!== 'player' || game.winner || ui.screen!== 'battle') return;
ui.selectedAttacker = null;
ui.selectedHand = null;
runAiTurn();
},
handCard: (index, owner) => {
if (!game || ui.screen!== 'battle') return;
if (owner === 'enemy') {
const card = cardById(game.enemy.hand[index]);
toast(`对手明牌：${card.cost}费 ${card.attack}/${card.health} — 提前布防`);
return;
}
if (ui.selectedHand === index) { playHandCard(index); return;}
ui.selectedHand = index;
ui.selectedAttacker = null;
sfx.select();
draw();
},
beast: (uid, owner) => {
if (!game || ui.screen!== 'battle' || ui.busy) return;
const beast = [...game.player.board,...game.enemy.board].find((b) => b.uid === uid);
if (!beast) return;
if (owner === 'player') {
if (game.active!== 'player') return;
if (!beast.ready) { toast(`${beast.name}本回合不能攻击（召唤回合/已攻击）`); return;}
ui.selectedAttacker = ui.selectedAttacker === beast? null: beast;
ui.selectedHand = null;
sfx.select();
draw();
} else if (ui.selectedAttacker) {
playerAttack(beast);
} else {
toast(`敌方${beast.attack}/${beast.health}：先点你就绪的异兽，再点它攻击`);
}
},
hero: (who) => {
if (who === 'enemy' && ui.selectedAttacker) playerAttack(null);
},
background: () => {
if (ui.selectedHand!= null || ui.selectedAttacker) {
ui.selectedHand = null; ui.selectedAttacker = null; draw();
}
},
selectHand: (index) => {
if (!game || ui.screen!== 'battle' || index >= game.player.hand.length) return;
ui.selectedHand = index; ui.selectedAttacker = null; sfx.select(); draw();
},
playSelected: () => { if (ui.selectedHand!= null) playHandCard(ui.selectedHand);},
cancel: () => {
ui.selectedHand = null; ui.selectedAttacker = null; ui.showHelp = false; draw();
},
};

bindInput(app, handlers);

if (shot === 'battle') setupShotBattle();
else if (shot === 'victory') setupShotEnd(true);
else if (shot === 'defeat') setupShotEnd(false);
else ui.screen = 'title';
draw();
