// combat.js — attacks, element conquest math, keyword entry effects, damage.
import { elementAdvantage, cardById } from './cards.js';
import { sideOf, foeOf, logEvent, drawCard, checkWinner, removeDeadBeasts } from './state.js';

// Damage an attacker deals to a defender beast after 五行相克 adjustment:
// conquest +2, overcome −1 (minimum 1). Heroes have no element: raw attack.
export function attackDamage(attacker, defenderBeast) {
  if (!defenderBeast) return attacker.attack;
  const adv = elementAdvantage(attacker.element, defenderBeast.element);
  if (adv > 0) return attacker.attack + 2;
  if (adv < 0) return Math.max(1, attacker.attack - 1);
  return attacker.attack;
}

export function guardsOf(game, who) {
  return sideOf(game, who).board.filter((b) => b.keyword === 'guard' && b.health > 0);
}

// Legal targets for an attacker: guards must be attacked first （守护）.
export function legalTargets(game, attacker) {
  const foeWho = foeOf(attacker.owner);
  const foe = sideOf(game, foeWho);
  const guards = guardsOf(game, foeWho);
  if (guards.length > 0) return { beasts: guards, hero: false };
  return { beasts: foe.board.filter((b) => b.health > 0), hero: true };
}

export function isLegalTarget(game, attacker, targetBeastOrNull) {
  if (!attacker.ready || attacker.health <= 0) return false;
  const legal = legalTargets(game, attacker);
  if (targetBeastOrNull === null) return legal.hero;
  return legal.beasts.includes(targetBeastOrNull);
}

// Apply damage to a beast, honouring 护盾 (blocks one instance entirely).
export function damageBeast(game, beast, amount, sourceLabel) {
  if (amount <= 0 || beast.health <= 0) return { dealt: 0, blocked: false };
  if (beast.shieldUp) {
    beast.shieldUp = false;
    logEvent(game, `${beast.name}的护盾抵挡了伤害`);
    return { dealt: 0, blocked: true };
  }
  beast.health -= amount;
  if (beast.health <= 0) logEvent(game, `${beast.name}被${sourceLabel}击破`);
  return { dealt: amount, blocked: false };
}

export function damageHero(game, who, amount, sourceLabel) {
  const side = sideOf(game, who);
  side.health -= amount;
  logEvent(game, `${sourceLabel}对${side.name}造成 ${amount} 点伤害（生命 ${Math.max(0, side.health)}）`);
  checkWinner(game);
  return amount;
}

// Resolve one attack. targetBeast = null means attacking the enemy hero.
// Counter damage equals the defender beast's attack; heroes never counter.
// Returns a list of effect events for the presentation layer.
export function resolveAttack(game, attacker, targetBeast) {
  const events = [];
  if (!isLegalTarget(game, attacker, targetBeast)) return events;
  attacker.ready = false;
  const foeWho = foeOf(attacker.owner);
  const advantage = targetBeast ? elementAdvantage(attacker.element, targetBeast.element) : 0;
  const dealt = attackDamage(attacker, targetBeast);
  if (attacker.owner === 'player') {
    game.stats.attacks += 1;
    game.stats.biggestHit = Math.max(game.stats.biggestHit, dealt);
    if (advantage > 0) game.stats.conquests += 1;
  }
  events.push({
    type: 'attack', attacker, target: targetBeast, dealt, advantage,
    counter: targetBeast ? targetBeast.attack : 0,
  });
  if (advantage > 0) logEvent(game, `克制！${attacker.name}克制${targetBeast.name}，伤害 +2`);
  if (advantage < 0) logEvent(game, `${attacker.name}被${targetBeast.name}克制，伤害 -1`);

  if (targetBeast) {
    damageBeast(game, targetBeast, dealt, attacker.name);
    logEvent(game, `${attacker.name}攻击${targetBeast.name}，造成 ${dealt} 点伤害`);
    if (targetBeast.attack > 0) {
      damageBeast(game, attacker, targetBeast.attack, `${targetBeast.name}的反击`);
      logEvent(game, `${targetBeast.name}反击 ${targetBeast.attack} 点`);
    }
  } else {
    damageHero(game, foeWho, dealt, attacker.name);
  }

  if (attacker.keyword === 'lifesteal' && dealt > 0) {
    const side = sideOf(game, attacker.owner);
    const healed = Math.min(dealt, side.maxHealth - side.health);
    side.health += healed;
    if (healed > 0) {
      events.push({ type: 'heal', who: attacker.owner, amount: healed });
      logEvent(game, `${attacker.name}吸血，${side.name}回复 ${healed} 点生命`);
    }
  }
  for (const dead of removeDeadBeasts(game)) events.push({ type: 'death', beast: dead });
  checkWinner(game);
  return events;
}

// Keyword effects that fire when a beast enters the board.
export function resolveEntryEffect(game, beast) {
  const events = [];
  const who = beast.owner;
  const side = sideOf(game, who);
  const foeWho = foeOf(who);
  const foe = sideOf(game, foeWho);
  switch (beast.keyword) {
    case 'flame': {
      const targets = foe.board.filter((b) => b.health > 0);
      if (targets.length > 0) {
        const victim = targets[Math.floor(game.rng() * targets.length)];
        damageBeast(game, victim, 2, `${beast.name}的烈焰`);
        events.push({ type: 'flame', beast, victim, amount: 2 });
        logEvent(game, `${beast.name}烈焰灼伤${victim.name} 2 点`);
      } else {
        damageHero(game, foeWho, 2, `${beast.name}的烈焰`);
        events.push({ type: 'flame', beast, victim: null, amount: 2 });
      }
      break;
    }
    case 'heal': {
      const healed = Math.min(4, side.maxHealth - side.health);
      side.health += healed;
      events.push({ type: 'heal', who, amount: healed });
      logEvent(game, `${beast.name}回春，${side.name}回复 ${healed} 点生命`);
      break;
    }
    case 'insight': {
      const drawn = drawCard(game, who, true);
      events.push({ type: 'insight', beast, drawn });
      logEvent(game, `${beast.name}洞察，${side.name}抽了一张牌`);
      break;
    }
    case 'roar': {
      for (const ally of side.board) ally.attack += 1;
      events.push({ type: 'roar', beast });
      logEvent(game, `${beast.name}怒吼！${side.name}全体异兽 +1 攻`);
      break;
    }
    default:
      break; // guard / swift / lifesteal / shield are passive
  }
  for (const dead of removeDeadBeasts(game)) events.push({ type: 'death', beast: dead });
  checkWinner(game);
  return events;
}

export function describeCard(cardId) {
  const card = cardById(cardId);
  return `${card.name} ${card.cost}费 ${card.attack}/${card.health}`;
}
