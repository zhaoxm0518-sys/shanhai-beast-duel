// render.js — all DOM rendering: cards, heroes, board, hands, screens.
// The whole table re-renders from state after every action; CSS animations
// (deal-in, ready pulse, selection lift) make state changes feel physical.
import { ELEMENTS, ELEMENT_ORDER, KEYWORDS, cardById, CONQUERS, GENERATES } from './cards.js';
import { planOpponentIntent } from './ai.js';
import { legalTargets } from './combat.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Small inline SVG shape per element, so 五行 reads by colour AND shape.
export function elementBadge(elementKey, size = 26) {
  const el = ELEMENTS[elementKey];
  const shapes = {
    leaf: '<path d="M13 2 C20 6 22 14 13 24 C4 14 6 6 13 2 Z"/>',
    flame: '<path d="M13 1 C16 8 21 11 21 17 a8 8 0 1 1 -16 0 C5 11 10 8 13 1 Z"/>',
    mountain: '<path d="M2 23 L10 7 L14 14 L17 9 L24 23 Z"/>',
    diamond: '<path d="M13 2 L23 13 L13 24 L3 13 Z"/>',
    wave: '<path d="M2 10 q5 -6 11 0 q6 6 11 0 l0 6 q-5 6 -11 0 q-6 -6 -11 0 Z"/>',
  };
  return `<span class="el-badge" title="${esc(el.label)}" style="--el:${el.color};--el-deep:${el.deep}">
    <svg width="${size}" height="${size}" viewBox="0 0 26 26" aria-hidden="true"><g fill="${el.color}">${shapes[el.shape]}</g></svg>
    <b>${el.glyph}</b></span>`;
}

// One beast card. `beast` is a live board beast, or null for a hand card
// described by `card`. Values (cost / attack / health) are big and readable.
export function renderCard({ card, beast = null, size = 'hand', stateClass = '', dataAttrs = '', hotkey = null }) {
  const el = ELEMENTS[card.element];
  const attack = beast ? beast.attack : card.attack;
  const health = beast ? beast.health : card.health;
  const hurt = beast && beast.health < beast.maxHealth;
  const buffed = beast && (beast.attack > card.attack || beast.maxHealth > card.health);
  const keyword = KEYWORDS[card.keyword];
  return `<article class="card el-${card.element} size-${size} ${stateClass}" ${dataAttrs}
      style="--el:${el.color};--el-deep:${el.deep}" title="${esc(card.name)} ${esc(card.pinyin)} · ${esc(keyword.text)} · ${esc(card.lore)}">
    <div class="card-top">
      <span class="cost-gem" title="灵力费用 cost"><i>${card.cost}</i></span>
      ${elementBadge(card.element, size === 'mini' ? 20 : 26)}
    </div>
    <div class="card-seal" aria-hidden="true">${card.seal}</div>
    <div class="card-name">${card.name}<small>${esc(card.pinyin)}</small></div>
    <div class="card-keyword">${keyword.glyph}${beast && beast.shieldUp ? ' ✓' : ''}${beast && beast.chained ? ' +1' : ''}</div>
    ${size !== 'mini' ? `<div class="card-text">${esc(keyword.text)}</div>` : ''}
    <div class="card-stats">
      <span class="stat atk ${buffed ? 'buffed' : ''}" title="攻击 attack">⚔${attack}</span>
      <span class="stat hp ${hurt ? 'hurt' : ''}" title="生命 health">♥${health}</span>
    </div>
    ${hotkey ? `<span class="hotkey">${hotkey}</span>` : ''}
    ${beast && beast.ready && beast.owner === 'player' ? '<span class="ready-tag">可攻击</span>' : ''}
  </article>`;
}

function renderMana(side) {
  let crystals = '';
  for (let i = 0; i < side.manaMax; i++) {
    crystals += `<span class="crystal ${i < side.mana ? 'full' : 'spent'}"></span>`;
  }
  return `<span class="mana" title="灵力 mana">${crystals}<b>${side.mana}/${side.manaMax}</b></span>`;
}

function renderElementTracker(side) {
  const pips = ELEMENT_ORDER.map((key) => {
    const el = ELEMENTS[key];
    const got = side.playedElements.has(key);
    return `<span class="el-pip ${got ? 'got' : ''}" style="--el:${el.color}" title="${esc(el.label)}">${el.glyph}</span>`;
  }).join('');
  return `<span class="el-tracker" title="集齐五行触发天地共鸣：敌方-5，我方+5">${pips}<small>${side.resonanceUsed ? '共鸣已发' : '天地共鸣'}</small></span>`;
}

export function renderHero(game, who, ui) {
  const side = game[who];
  const pct = Math.max(0, Math.min(100, (side.health / side.maxHealth) * 100));
  const targetable = ui.selectedAttacker && who === 'enemy'
    && legalTargets(game, ui.selectedAttacker).hero;
  return `<section class="hero hero-${who} ${targetable ? 'targetable' : ''}" data-hero="${who}">
    <div class="hero-seal">${who === 'player' ? '驭' : '守'}</div>
    <div class="hero-main">
      <div class="hero-line"><b class="hero-name">${esc(side.name)}</b><span class="hero-title">${esc(side.title)}</span>
        ${renderElementTracker(side)}</div>
      <div class="health-bar"><div class="health-fill" style="width:${pct}%"></div>
        <span class="health-num">♥ ${Math.max(0, side.health)} / ${side.maxHealth}</span></div>
    </div>
    <div class="hero-side">${renderMana(side)}
      <span class="deck-count" title="牌库剩余">牌库 ${side.deck.length}</span>
      ${side.chain > 0 ? `<span class="chain-tag">连锁 ×${side.chain}</span>` : ''}
    </div>
  </section>`;
}

export function renderBoardRow(game, who, ui) {
  const side = game[who];
  const legal = ui.selectedAttacker && who === 'enemy'
    ? legalTargets(game, ui.selectedAttacker).beasts : [];
  const slots = side.board.map((beast) => {
    const classes = [
      beast.ready && who === 'player' && game.active === 'player' ? 'ready' : '',
      ui.selectedAttacker === beast ? 'selected' : '',
      legal.includes(beast) ? 'targetable' : '',
      beast.keyword === 'guard' ? 'is-guard' : '',
    ].join(' ');
    return renderCard({
      card: cardById(beast.cardId), beast, size: 'board', stateClass: classes,
      dataAttrs: `data-beast="${beast.uid}" data-owner="${who}"`,
    });
  }).join('');
  const empties = '<div class="board-slot"></div>'.repeat(Math.max(0, 4 - side.board.length));
  return `<section class="board-row board-${who}" aria-label="${who} board">${slots}${empties}</section>`;
}

export function renderHand(game, who, ui) {
  const side = game[who];
  const cards = side.hand.map((cardId, index) => {
    const card = cardById(cardId);
    const playable = who === 'player' && game.active === 'player' && !game.winner
      && side.mana >= card.cost && side.board.length < 4 && !ui.busy;
    const classes = [
      playable ? 'playable' : 'unplayable',
      ui.selectedHand === index && who === 'player' ? 'selected' : '',
    ].join(' ');
    return renderCard({
      card, size: who === 'player' ? 'hand' : 'mini', stateClass: classes,
      dataAttrs: `data-hand="${index}" data-owner="${who}"`,
      hotkey: who === 'player' ? String(index + 1) : null,
    });
  }).join('');
  return `<section class="hand hand-${who}" aria-label="${who} hand">
    <span class="hand-label">${who === 'player' ? '你的手牌' : '对手手牌 · 公开'} ${side.hand.length}张</span>${cards}</section>`;
}

export function renderIntentStrip(game) {
  if (game.winner) return '';
  const intent = planOpponentIntent(game);
  return `<section class="intent-strip" title="明牌对决：对手手牌公开，意图可读可反制">
    <span class="intent-eye">👁 明牌对决</span>
    <div><b>${esc(intent.headline)}</b><span>${esc(intent.detail)}</span></div>
  </section>`;
}

export function renderLog(game) {
  const lines = game.log.slice(0, 5).map((line) => `<div>${esc(line)}</div>`).join('');
  return `<aside class="battle-log"><h3>战报</h3>${lines}</aside>`;
}

// The full battle table: opponent hand (open) on top, heroes, both boards,
// intent strip, player hand, log and controls.
export function renderBattle(game, ui) {
  return `<main class="table">
    <header class="table-head">
      <span class="brand">山海经异兽对决</span>
      <span class="turn-tag">第 ${game.turn} 回合 · ${game.active === 'player' ? '你的回合' : '对手回合'} · ${esc(game.difficulty.label)}</span>
      <span class="head-btns">
        <button data-action="help" title="规则帮助 (H)">? 规则</button>
        <button data-action="mute" title="音效开关">${ui.muted ? '🔇' : '🔊'}</button>
        <button data-action="restart" title="重新开始 (R)">↻ 重开</button>
      </span>
    </header>
    <div class="table-grid">
      <div class="table-main">
        ${renderHand(game, 'enemy', ui)}
        ${renderHero(game, 'enemy', ui)}
        ${renderBoardRow(game, 'enemy', ui)}
        ${renderIntentStrip(game)}
        ${renderBoardRow(game, 'player', ui)}
        ${renderHero(game, 'player', ui)}
        ${renderHand(game, 'player', ui)}
      </div>
      <div class="table-side">
        ${renderLog(game)}
        <button class="end-turn" data-action="end-turn" ${game.active !== 'player' || ui.busy || game.winner ? 'disabled' : ''}>
          结束回合<small>End Turn · Space</small></button>
        <div class="key-hints">1–7 选牌 · Enter 打出<br>点异兽→点目标攻击<br>H 帮助 · R 重开 · Esc 取消</div>
        <div class="cycle-mini">${renderElementCycle(62)}</div>
      </div>
    </div>
    ${ui.message ? `<div class="toast">${esc(ui.message)}</div>` : ''}
  </main>`;
}

// 五行相克环： five badges on a ring, arrows show the conquest cycle.
export function renderElementCycle(radius = 92) {
  const size = radius * 2 + 64;
  const cx = size / 2, cy = size / 2;
  const pos = {};
  ELEMENT_ORDER.forEach((key, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    pos[key] = [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  });
  const arrows = ELEMENT_ORDER.map((key) => {
    const [x1, y1] = pos[key];
    const [x2, y2] = pos[CONQUERS[key]];
    const mx = (x1 + x2) / 2 + (cx - (x1 + x2) / 2) * 0.18;
    const my = (y1 + y2) / 2 + (cy - (y1 + y2) / 2) * 0.18;
    return `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" class="cycle-arrow" marker-end="url(#arrowhead)"/>`;
  }).join('');
  const nodes = ELEMENT_ORDER.map((key) => {
    const [x, y] = pos[key];
    return `<g transform="translate(${x - 21},${y - 21})"><circle cx="21" cy="21" r="20" fill="${ELEMENTS[key].deep}" stroke="${ELEMENTS[key].color}" stroke-width="2.5"/>
      <text x="21" y="29" text-anchor="middle" font-size="21" fill="${ELEMENTS[key].color}" font-weight="bold">${ELEMENTS[key].glyph}</text></g>`;
  }).join('');
  return `<svg class="element-cycle" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="五行相克环">
    <defs><marker id="arrowhead" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
      <path d="M0 0 L7 3.5 L0 7 Z" fill="#d4af37"/></marker></defs>
    ${arrows}${nodes}
    <text x="${cx}" y="${cy - 4}" text-anchor="middle" class="cycle-centre">五行相克</text>
    <text x="${cx}" y="${cy + 16}" text-anchor="middle" class="cycle-sub">克制 +2 伤</text></svg>`;
}

export function renderTitle(ui) {
  const diffBtns = ['easy', 'normal', 'hard'].map((key) => {
    const labels = { easy: '简单', normal: '普通', hard: '困难' };
    return `<button class="diff-btn ${ui.difficulty === key ? 'active' : ''}" data-action="difficulty" data-diff="${key}">${labels[key]}</button>`;
  }).join('');
  const showcase = ['qinglong', 'zhuque', 'baihu', 'xuanwu', 'qilin'].map((id) =>
    renderCard({ card: cardById(id), size: 'mini', stateClass: 'showcase' })).join('');
  return `<main class="screen title-screen">
    <div class="title-left">
      <div class="title-kicker">明牌对决 · 对手手牌公开 · 意图可读可反制</div>
      <h1 class="game-title">山海经<br>异兽对决</h1>
      <div class="title-en">SHANHAI BEAST DUEL</div>
      <p class="title-blurb">驭五行异兽，读对手明牌：相克 +2、相生连锁、集齐五行发动天地共鸣。
        19 种异兽、8 种能力，每一手都是决策。</p>
      <div class="difficulty-row"><span>难度</span>${diffBtns}</div>
      <button class="start-btn" data-action="start">开始对决<small>Start Duel</small></button>
      <button class="ghost-btn" data-action="help">规则说明 (H)</button>
      <div class="key-hints">鼠标点击出牌攻击 · 1–7 选牌 · Enter 打出 · Space 结束回合</div>
    </div>
    <div class="title-right">
      ${renderElementCycle(96)}
      <div class="showcase-row">${showcase}</div>
      <div class="cycle-legend">木克土 · 土克水 · 水克火 · 火克金 · 金克木<br>
        相生连锁：木→火→土→金→水→木（+1/+1）</div>
    </div>
  </main>`;
}

export function renderBlessingChoice(blessings) {
  const options = blessings.map((b) => `<button class="blessing-card" data-action="blessing" data-blessing="${b.key}">
      <span class="blessing-seal">${b.glyph}</span><b>${b.name}</b>
      <span>${b.text}</span><small>${esc(b.detail)}</small></button>`).join('');
  return `<div class="overlay"><section class="blessing-panel">
    <h2>命兽祝福 · 三选一</h2><p>开局先选一份祝福，再进入明牌对决</p>
    <div class="blessing-row">${options}</div></section></div>`;
}

function ratingFor(game) {
  const s = game.stats;
  const score = s.conquests * 2 + s.chains + (s.resonance ? 4 : 0) + Math.max(0, 16 - game.turn);
  if (score >= 22) return 'S · 山海之主';
  if (score >= 15) return 'A · 驭兽宗师';
  if (score >= 9) return 'B · 异兽行者';
  return 'C · 初入山海';
}

export function renderEndScreen(game) {
  const won = game.winner === 'player';
  const s = game.stats;
  const stats = [
    ['对局回合', `${game.turn} 回合`], ['打出异兽', `${s.cardsPlayed} 张`],
    ['最高单次伤害', `${s.biggestHit}`], ['克制次数', `${s.conquests} 次`],
    ['相生连锁', `${s.chains} 次`], ['天地共鸣', s.resonance ? '已发动' : '未发动'],
  ].map(([k, v]) => `<div class="stat-cell"><span>${k}</span><b>${v}</b></div>`).join('');
  return `<main class="screen end-screen ${won ? 'victory' : 'defeat'}">
    <div class="particle-field"></div>
    <div class="end-seal">${won ? '胜' : '败'}</div>
    <h1 class="end-title">${won ? '大获全胜' : '虽败犹荣'}</h1>
    <div class="end-en">${won ? 'VICTORY — THE WARDEN YIELDS' : 'DEFEAT — THE MOUNTAINS REMAIN'}</div>
    <p class="end-blurb">${won
      ? `山海守卫俯首称臣。评级 ${ratingFor(game)}，明牌读心、五行制敌，这就是驭兽师的打法。`
      : '守卫的异兽更胜一筹。记住它的意图预告，下一局用相克与守护反制它。'}</p>
    <div class="end-stats">${stats}</div>
    <div class="end-health">最终生命：你 ♥${Math.max(0, game.player.health)} · 山海守卫 ♥${Math.max(0, game.enemy.health)}</div>
    <button class="start-btn" data-action="restart">再来一局<small>Play Again · R</small></button>
  </main>`;
}

export function renderHelp() {
  const keywordRows = Object.values(KEYWORDS).map((k) =>
    `<div class="help-kw"><b>${k.glyph}</b><span>${esc(k.text.split('：')[1] || k.text)}</span></div>`).join('');
  return `<div class="overlay" data-action="close-help"><section class="help-panel">
    <h2>规则 · How to Play</h2>
    <div class="help-cols">
      <div>
        <p><b>明牌对决</b>：双方手牌公开，顶部意图条预告对手下一步——读牌、反制。</p>
        <p>双方生命 30。灵力每回合上限 +1（至 10）并回满，抽 1 张，手牌上限 7，场上异兽上限 4。</p>
        <p>点击手牌打出（耗灵力）；异兽召唤当回合不能攻击（疾风除外）。点击就绪异兽，再点敌方异兽或英雄攻击；守护异兽必须先被攻击；反击伤害 = 被攻击者攻击力，打英雄无反击。</p>
        <p><b>五行相克</b>：木克土、土克水、水克火、火克金、金克木。克制 +2 伤，被克 −1（最低 1）。</p>
        <p><b>相生连锁</b>：打出与上一张相生的异兽（木生火、火生土、土生金、金生水、水生木）得 +1/+1。</p>
        <p><b>天地共鸣</b>：一局集齐五种五行打出，敌方英雄 −5、我方 +5（每方一次）。</p>
        <p>键位：1–7 选牌 · Enter 打出 · Space 结束回合 · H 帮助 · R 重开 · Esc 取消。</p>
      </div>
      <div>${renderElementCycle(78)}<div class="help-keywords">${keywordRows}</div></div>
    </div>
    <button class="start-btn small" data-action="close-help">知道了</button>
  </section></div>`;
}

export { GENERATES };
