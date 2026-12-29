import { ITEMS } from '@/data/items';
import { MONSTERS } from '@/data/monsters';
import { SKILLS } from '@/data/skills';
import type { ActiveStatus, ElementType, HeroState, InventoryEntry } from '@/data/types';
import { clampHeroVitals, getEffectiveStats, getElementMultiplier, getUnlockedSkills, grantExpToHero } from './stats';

export interface BattleEnemy {
  uid: string;
  defId: string;
  name: string;
  spriteKey: string;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  agi: number;
  spirit: number;
  weakness?: ElementType;
  resist?: ElementType;
  statuses: ActiveStatus[];
}

export interface BattleAction {
  actorType: 'hero' | 'enemy';
  actorIndex: number;
  kind: 'attack' | 'skill' | 'item' | 'defend' | 'escape';
  skillId?: string;
  itemId?: string;
  targetSide?: 'enemy' | 'hero';
  targetIndex?: number;
}

export interface ActionEvent {
  text: string;
  vfx?: {
    targetSide: 'hero' | 'enemy';
    targetIndex: number;
    amount?: number;
    kind: 'damage' | 'crit' | 'weak' | 'resist' | 'miss' | 'heal' | 'mp' | 'buff' | 'debuff';
    color: string;
  };
  screenShake?: boolean;
  hitstopMs?: number;
}

export interface BattleState {
  battleBg: string;
  isBossBattle: boolean;
  bossNpcId?: string;
  turnNumber: number;
  enemies: BattleEnemy[];
  defendingHeroIds: string[];
  status: 'ongoing' | 'victory' | 'defeat' | 'escaped';
  logs: string[];
  rewards?: {
    exp: number;
    gold: number;
    drops: string[];
    levelUps: Array<{ heroName: string; newLevel: number; newSkills: string[] }>;
  };
}

export function createBattleState(
  monsterIds: string[],
  battleBg: string,
  isBossBattle = false,
  bossNpcId?: string
): BattleState {
  const enemies: BattleEnemy[] = monsterIds.map((mid, idx) => {
    const def = MONSTERS[mid];
    if (!def) throw new Error(`Unknown monster id: ${mid}`);
    return {
      uid: `${mid}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      defId: def.id,
      name: monsterIds.length > 1 && !def.isBoss ? `${def.name}${String.fromCharCode(65 + idx)}` : def.name,
      spriteKey: def.spriteKey,
      isBoss: Boolean(def.isBoss),
      hp: def.maxHp,
      maxHp: def.maxHp,
      mp: def.maxMp,
      maxMp: def.maxMp,
      atk: def.atk,
      def: def.def,
      agi: def.agi,
      spirit: def.spirit,
      weakness: def.weakness,
      resist: def.resist,
      statuses: [],
    };
  });

  return {
    battleBg,
    isBossBattle,
    bossNpcId,
    turnNumber: 1,
    enemies,
    defendingHeroIds: [],
    status: 'ongoing',
    logs: [isBossBattle ? `强敌「${enemies[0].name}」现身！决战开始！` : `遭遇妖魔：${enemies.map((e) => e.name).join('、')}！`],
  };
}

export function buildTurnOrder(party: HeroState[], enemies: BattleEnemy[]): Array<{ type: 'hero' | 'enemy'; index: number; agi: number }> {
  const list: Array<{ type: 'hero' | 'enemy'; index: number; agi: number }> = [];
  party.forEach((h, i) => {
    if (h.hp > 0) {
      const eff = getEffectiveStats(h);
      list.push({ type: 'hero', index: i, agi: eff.agi + Math.random() * 4 });
    }
  });
  enemies.forEach((e, i) => {
    if (e.hp > 0) {
      list.push({ type: 'enemy', index: i, agi: e.agi + Math.random() * 4 });
    }
  });
  list.sort((a, b) => b.agi - a.agi);
  return list;
}

export function chooseAutoHeroAction(
  hero: HeroState,
  heroIndex: number,
  party: HeroState[],
  enemies: BattleEnemy[]
): BattleAction {
  const aliveEnemies = enemies.map((e, i) => ({ e, i })).filter((x) => x.e.hp > 0);
  if (aliveEnemies.length === 0) {
    return { actorType: 'hero', actorIndex: heroIndex, kind: 'defend' };
  }
  const unlocked = getUnlockedSkills(hero, SKILLS);

  // Healer check
  const injured = party
    .map((h, i) => ({ h, i, ratio: h.hp / getEffectiveStats(h).maxHp }))
    .filter((x) => x.h.hp > 0 && x.ratio < 0.52)
    .sort((a, b) => a.ratio - b.ratio);

  if (injured.length > 0) {
    const aoeHeal = unlocked.find((sid) => SKILLS[sid].type === 'heal' && SKILLS[sid].target === 'all_allies' && hero.mp >= SKILLS[sid].mpCost);
    if (injured.length >= 2 && aoeHeal) {
      return { actorType: 'hero', actorIndex: heroIndex, kind: 'skill', skillId: aoeHeal, targetSide: 'hero', targetIndex: injured[0].i };
    }
    const singleHeal = unlocked.find((sid) => SKILLS[sid].type === 'heal' && SKILLS[sid].target === 'single_ally' && hero.mp >= SKILLS[sid].mpCost);
    if (singleHeal) {
      return { actorType: 'hero', actorIndex: heroIndex, kind: 'skill', skillId: singleHeal, targetSide: 'hero', targetIndex: injured[0].i };
    }
  }

  // Pick offensive skill if MP >= 40%
  const eff = getEffectiveStats(hero);
  if (hero.mp >= eff.maxMp * 0.35) {
    const attackSkills = unlocked
      .map((sid) => SKILLS[sid])
      .filter((s) => s.type === 'attack' && hero.mp >= s.mpCost);
    if (attackSkills.length > 0) {
      const pick = aliveEnemies.length >= 2
        ? attackSkills.find((s) => s.target === 'all_enemies') || attackSkills[attackSkills.length - 1]
        : attackSkills[attackSkills.length - 1];
      return {
        actorType: 'hero',
        actorIndex: heroIndex,
        kind: 'skill',
        skillId: pick.id,
        targetSide: 'enemy',
        targetIndex: aliveEnemies[0].i,
      };
    }
  }

  return {
    actorType: 'hero',
    actorIndex: heroIndex,
    kind: 'attack',
    targetSide: 'enemy',
    targetIndex: aliveEnemies[0].i,
  };
}

export function resolveHeroAction(
  action: BattleAction,
  party: HeroState[],
  enemies: BattleEnemy[],
  inventory: InventoryEntry[],
  battle: BattleState
): {
  party: HeroState[];
  enemies: BattleEnemy[];
  inventory: InventoryEntry[];
  battle: BattleState;
  events: ActionEvent[];
} {
  const nextParty = party.map((h) => ({ ...h, statuses: h.statuses.map((s) => ({ ...s })) }));
  const nextEnemies = enemies.map((e) => ({ ...e, statuses: e.statuses.map((s) => ({ ...s })) }));
  const nextInv = inventory.map((i) => ({ ...i }));
  const nextBattle: BattleState = {
    ...battle,
    enemies: nextEnemies,
    defendingHeroIds: [...battle.defendingHeroIds],
    logs: [...battle.logs],
  };
  const events: ActionEvent[] = [];

  const actor = nextParty[action.actorIndex];
  if (!actor || actor.hp <= 0) {
    return { party: nextParty, enemies: nextEnemies, inventory: nextInv, battle: nextBattle, events };
  }

  // Check stun
  if (actor.statuses.some((s) => s.id === 'stun')) {
    events.push({ text: `${actor.name} 陷入眩晕，本回合无法行动！` });
    nextBattle.logs.push(`${actor.name} 陷入眩晕，无法行动！`);
    return { party: nextParty, enemies: nextEnemies, inventory: nextInv, battle: nextBattle, events };
  }

  const eff = getEffectiveStats(actor);

  const pickAliveEnemyIndex = (pref?: number): number => {
    if (pref !== undefined && nextEnemies[pref] && nextEnemies[pref].hp > 0) return pref;
    return nextEnemies.findIndex((e) => e.hp > 0);
  };

  if (action.kind === 'defend') {
    if (!nextBattle.defendingHeroIds.includes(actor.id)) {
      nextBattle.defendingHeroIds.push(actor.id);
    }
    const mpGain = Math.min(eff.maxMp - actor.mp, 8);
    actor.mp += mpGain;
    events.push({
      text: `${actor.name} 凝神架势防御，减伤 50% 并回复 ${mpGain} 法力！`,
      vfx: { targetSide: 'hero', targetIndex: action.actorIndex, kind: 'buff', color: '#80d8ff' },
    });
    nextBattle.logs.push(`${actor.name} 进入防御姿态。`);
  } else if (action.kind === 'escape') {
    if (nextBattle.isBossBattle) {
      events.push({ text: '强敌魔气封锁退路，无法逃跑！' });
      nextBattle.logs.push('Boss 战中无法逃跑！');
    } else if (Math.random() < 0.72) {
      nextBattle.status = 'escaped';
      events.push({ text: '全队施展轻功，顺利脱离战场！' });
      nextBattle.logs.push('成功逃离战斗！');
    } else {
      events.push({ text: '妖魔紧追不舍，逃跑失败！' });
      nextBattle.logs.push('逃跑失败！');
    }
  } else if (action.kind === 'attack') {
    const ti = pickAliveEnemyIndex(action.targetIndex);
    if (ti >= 0) {
      const target = nextEnemies[ti];
      const dodgeChance = Math.max(0.02, Math.min(0.16, (target.agi - eff.agi) * 0.008 + 0.04));
      if (Math.random() < dodgeChance) {
        events.push({
          text: `${actor.name} 挥招攻向 ${target.name}，被对方灵巧闪避！`,
          vfx: { targetSide: 'enemy', targetIndex: ti, kind: 'miss', color: '#d6d6d6' },
        });
      } else {
        const isCrit = Math.random() < 0.14 + eff.agi * 0.002;
        const variance = 0.92 + Math.random() * 0.16;
        const raw = Math.max(6, (eff.atk * 1.45 - target.def * 0.65) * variance * (isCrit ? 1.55 : 1));
        const dmg = Math.max(4, Math.round(raw));
        target.hp = Math.max(0, target.hp - dmg);
        events.push({
          text: `${actor.name} 攻击 ${target.name}${isCrit ? '（会心一击！）' : ''}，造成 ${dmg} 点伤害！`,
          vfx: {
            targetSide: 'enemy',
            targetIndex: ti,
            amount: dmg,
            kind: isCrit ? 'crit' : 'damage',
            color: isCrit ? '#ffd54f' : '#ffffff',
          },
          screenShake: isCrit,
          hitstopMs: isCrit ? 75 : 45,
        });
        nextBattle.logs.push(`${actor.name} 对 ${target.name} 造成 ${dmg} 伤害${isCrit ? '（暴击）' : ''}。`);
      }
    }
  } else if (action.kind === 'skill' && action.skillId) {
    const sk = SKILLS[action.skillId];
    if (sk && actor.mp >= sk.mpCost) {
      actor.mp -= sk.mpCost;
      if (sk.type === 'attack') {
        const indices =
          sk.target === 'all_enemies'
            ? nextEnemies.map((_, i) => i).filter((i) => nextEnemies[i].hp > 0)
            : [pickAliveEnemyIndex(action.targetIndex)].filter((i) => i >= 0);

        for (const ti of indices) {
          const target = nextEnemies[ti];
          const { mult, tag } = getElementMultiplier(sk.element, target.weakness, target.resist);
          const statBase = sk.element === 'physical' ? eff.atk : eff.spirit * 0.9 + eff.atk * 0.45;
          const variance = 0.92 + Math.random() * 0.16;
          const dmg = Math.max(8, Math.round((statBase * sk.power - target.def * 0.45) * mult * variance));
          target.hp = Math.max(0, target.hp - dmg);

          let extraMsg = '';
          if (sk.statusEffect && target.hp > 0 && Math.random() < sk.statusEffect.chance) {
            target.statuses = target.statuses.filter((s) => s.id !== sk.statusEffect!.id);
            target.statuses.push({ id: sk.statusEffect.id, turns: sk.statusEffect.turns });
            extraMsg = sk.statusEffect.id === 'stun' ? '，目标陷入眩晕！' : '，附加异常状态！';
          }

          events.push({
            text: `${actor.name} 施展「${sk.name}」击中 ${target.name}${tag === 'weak' ? '（弱点克制！）' : ''}，造成 ${dmg} 点伤害${extraMsg}`,
            vfx: {
              targetSide: 'enemy',
              targetIndex: ti,
              amount: dmg,
              kind: tag === 'weak' ? 'weak' : tag === 'resist' ? 'resist' : 'damage',
              color: sk.vfxColor,
            },
            screenShake: true,
            hitstopMs: 65,
          });
        }
        nextBattle.logs.push(`${actor.name} 施放了「${sk.name}」。`);
      } else if (sk.type === 'heal' || sk.type === 'cleanse') {
        const indices =
          sk.target === 'all_allies'
            ? nextParty.map((_, i) => i).filter((i) => nextParty[i].hp > 0)
            : [action.targetIndex ?? action.actorIndex];

        for (const hi of indices) {
          const ally = nextParty[hi];
          if (!ally || ally.hp <= 0) continue;
          const aEff = getEffectiveStats(ally);
          const heal = Math.round(sk.power + eff.spirit * 1.45);
          ally.hp = Math.min(aEff.maxHp, ally.hp + heal);
          if (sk.type === 'cleanse') {
            ally.statuses = ally.statuses.filter((s) => s.id === 'atk_up' || s.id === 'def_up');
          }
          events.push({
            text: `${actor.name} 施展「${sk.name}」，为 ${ally.name} 恢复 ${heal} 点生命${sk.type === 'cleanse' ? '并净化异常' : ''}！`,
            vfx: { targetSide: 'hero', targetIndex: hi, amount: heal, kind: 'heal', color: sk.vfxColor },
          });
        }
        nextBattle.logs.push(`${actor.name} 施展了「${sk.name}」。`);
      } else if (sk.type === 'revive') {
        const hi = action.targetIndex ?? nextParty.findIndex((h) => h.hp <= 0);
        const ally = nextParty[hi];
        if (ally) {
          const aEff = getEffectiveStats(ally);
          const heal = Math.min(aEff.maxHp, Math.round(sk.power + eff.spirit * 1.5));
          ally.hp = Math.max(1, heal);
          ally.statuses = [];
          events.push({
            text: `${actor.name} 咏唱「${sk.name}」，${ally.name} 恢复生机（+${heal} HP）！`,
            vfx: { targetSide: 'hero', targetIndex: hi, amount: heal, kind: 'heal', color: sk.vfxColor },
          });
        }
      } else if (sk.type === 'buff' && sk.statusEffect) {
        const indices =
          sk.target === 'all_allies'
            ? nextParty.map((_, i) => i).filter((i) => nextParty[i].hp > 0)
            : [action.targetIndex ?? action.actorIndex];
        for (const hi of indices) {
          const ally = nextParty[hi];
          if (!ally || ally.hp <= 0) continue;
          ally.statuses = ally.statuses.filter((s) => s.id !== sk.statusEffect!.id);
          ally.statuses.push({ id: sk.statusEffect.id, turns: sk.statusEffect.turns });
          events.push({
            text: `${actor.name} 施展「${sk.name}」，${ally.name} 获得灵光加持！`,
            vfx: { targetSide: 'hero', targetIndex: hi, kind: 'buff', color: sk.vfxColor },
          });
        }
        nextBattle.logs.push(`${actor.name} 施展了「${sk.name}」。`);
      }
    }
  } else if (action.kind === 'item' && action.itemId) {
    const item = ITEMS[action.itemId];
    const invEntry = nextInv.find((x) => x.itemId === action.itemId && x.count > 0);
    if (item && invEntry) {
      invEntry.count -= 1;
      if (item.category === 'talisman' && item.damage) {
        const indices = item.targetAll
          ? nextEnemies.map((_, i) => i).filter((i) => nextEnemies[i].hp > 0)
          : [pickAliveEnemyIndex(action.targetIndex)].filter((i) => i >= 0);
        for (const ti of indices) {
          const target = nextEnemies[ti];
          const { mult, tag } = getElementMultiplier(item.element ?? 'fire', target.weakness, target.resist);
          const dmg = Math.round(item.damage * mult);
          target.hp = Math.max(0, target.hp - dmg);
          events.push({
            text: `${actor.name} 掷出「${item.name}」命中 ${target.name}，造成 ${dmg} 点法伤！`,
            vfx: {
              targetSide: 'enemy',
              targetIndex: ti,
              amount: dmg,
              kind: tag === 'weak' ? 'weak' : 'damage',
              color: item.element === 'thunder' ? '#7be0ff' : '#ff8c42',
            },
            screenShake: true,
            hitstopMs: 65,
          });
        }
      } else {
        const hi = action.targetIndex ?? action.actorIndex;
        const ally = nextParty[hi];
        if (ally) {
          const aEff = getEffectiveStats(ally);
          if (item.revive && ally.hp <= 0) {
            const gain = Math.round(aEff.maxHp * 0.6);
            ally.hp = Math.max(1, gain);
            ally.statuses = [];
            events.push({
              text: `${actor.name} 为 ${ally.name} 服下「${item.name}」，起死回生！`,
              vfx: { targetSide: 'hero', targetIndex: hi, amount: gain, kind: 'heal', color: '#ffe07d' },
            });
          } else if (ally.hp > 0) {
            if (item.healHp) {
              ally.hp = Math.min(aEff.maxHp, ally.hp + item.healHp);
              events.push({
                text: `${actor.name} 对 ${ally.name} 使用「${item.name}」，回复 ${item.healHp} 生命！`,
                vfx: { targetSide: 'hero', targetIndex: hi, amount: item.healHp, kind: 'heal', color: '#5cf0a5' },
              });
            }
            if (item.healMp) {
              ally.mp = Math.min(aEff.maxMp, ally.mp + item.healMp);
              events.push({
                text: `${actor.name} 对 ${ally.name} 使用「${item.name}」，回复 ${item.healMp} 法力！`,
                vfx: { targetSide: 'hero', targetIndex: hi, amount: item.healMp, kind: 'mp', color: '#6ec6ff' },
              });
            }
            if (item.cureStatus) {
              ally.statuses = ally.statuses.filter((s) => s.id === 'atk_up' || s.id === 'def_up');
            }
          }
        }
      }
      nextBattle.logs.push(`${actor.name} 使用了「${item.name}」。`);
    }
  }

  // Check victory
  if (nextBattle.status === 'ongoing' && nextEnemies.every((e) => e.hp <= 0)) {
    nextBattle.status = 'victory';
    let totalExp = 0;
    let totalGold = 0;
    const drops: string[] = [];

    for (const en of nextEnemies) {
      const def = MONSTERS[en.defId];
      if (!def) continue;
      totalExp += def.expReward;
      totalGold += def.goldReward;
      for (const dr of def.drops) {
        if (Math.random() < dr.chance) {
          drops.push(dr.itemId);
          const existing = nextInv.find((x) => x.itemId === dr.itemId);
          if (existing) existing.count += 1;
          else nextInv.push({ itemId: dr.itemId, count: 1 });
        }
      }
    }

    const levelUps: Array<{ heroName: string; newLevel: number; newSkills: string[] }> = [];
    for (let i = 0; i < nextParty.length; i++) {
      const res = grantExpToHero(nextParty[i], totalExp, SKILLS);
      nextParty[i] = clampHeroVitals({ ...res.hero, statuses: [] });
      if (res.levelsGained > 0) {
        levelUps.push({ heroName: res.hero.name, newLevel: res.hero.level, newSkills: res.newSkills });
      }
    }

    nextBattle.rewards = { exp: totalExp, gold: totalGold, drops, levelUps };
    nextBattle.logs.push(`战斗胜利！获得 ${totalExp} 经验与 ${totalGold} 文银两！`);
  }

  return {
    party: nextParty,
    enemies: nextEnemies,
    inventory: nextInv.filter((x) => x.count > 0),
    battle: nextBattle,
    events,
  };
}

export function resolveEnemyTurn(
  enemyIndex: number,
  party: HeroState[],
  enemies: BattleEnemy[],
  battle: BattleState
): {
  party: HeroState[];
  enemies: BattleEnemy[];
  battle: BattleState;
  events: ActionEvent[];
} {
  const nextParty = party.map((h) => ({ ...h, statuses: h.statuses.map((s) => ({ ...s })) }));
  const nextEnemies = enemies.map((e) => ({ ...e, statuses: e.statuses.map((s) => ({ ...s })) }));
  const nextBattle: BattleState = {
    ...battle,
    enemies: nextEnemies,
    logs: [...battle.logs],
  };
  const events: ActionEvent[] = [];

  const enemy = nextEnemies[enemyIndex];
  if (!enemy || enemy.hp <= 0 || nextBattle.status !== 'ongoing') {
    return { party: nextParty, enemies: nextEnemies, battle: nextBattle, events };
  }

  if (enemy.statuses.some((s) => s.id === 'stun')) {
    events.push({ text: `${enemy.name} 处于眩晕状态，无法行动！` });
    nextBattle.logs.push(`${enemy.name} 眩晕跳过回合。`);
    return { party: nextParty, enemies: nextEnemies, battle: nextBattle, events };
  }

  const aliveHeroes = nextParty.map((h, i) => ({ h, i })).filter((x) => x.h.hp > 0);
  if (aliveHeroes.length === 0) {
    nextBattle.status = 'defeat';
    return { party: nextParty, enemies: nextEnemies, battle: nextBattle, events };
  }

  const def = MONSTERS[enemy.defId];
  const chosenSkill = def?.skills.find((s) => Math.random() < s.chance);

  const targets =
    chosenSkill?.targetAll
      ? aliveHeroes
      : [aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)]];

  for (const { h, i } of targets) {
    const hEff = getEffectiveStats(h);
    const isDefending = nextBattle.defendingHeroIds.includes(h.id);
    const variance = 0.9 + Math.random() * 0.18;
    const power = chosenSkill ? chosenSkill.power : 1.0;
    let dmg = Math.max(4, Math.round((enemy.atk * 1.28 * power - hEff.def * 0.62) * variance));
    if (isDefending) dmg = Math.max(2, Math.round(dmg * 0.5));
    h.hp = Math.max(0, h.hp - dmg);

    let extra = '';
    if (chosenSkill?.statusEffect && h.hp > 0 && Math.random() < chosenSkill.statusEffect.chance) {
      h.statuses = h.statuses.filter((s) => s.id !== chosenSkill.statusEffect!.id);
      h.statuses.push({ id: chosenSkill.statusEffect.id, turns: chosenSkill.statusEffect.turns });
      extra = chosenSkill.statusEffect.id === 'poison' ? '（中毒！）' : '（眩晕！）';
    }

    events.push({
      text: `${enemy.name}${chosenSkill ? ` 施展「${chosenSkill.name}」` : ' 扑击'}命中 ${h.name}，造成 ${dmg} 点伤害${extra}`,
      vfx: {
        targetSide: 'hero',
        targetIndex: i,
        amount: dmg,
        kind: 'damage',
        color: chosenSkill?.element === 'dark' ? '#c77dff' : '#ff6b6b',
      },
      screenShake: true,
      hitstopMs: 55,
    });
  }

  nextBattle.logs.push(`${enemy.name} 发动了${chosenSkill ? `「${chosenSkill.name}」` : '攻击'}。`);

  if (nextParty.every((h) => h.hp <= 0)) {
    nextBattle.status = 'defeat';
    nextBattle.logs.push('全队力竭倒下……');
  }

  return { party: nextParty, enemies: nextEnemies, battle: nextBattle, events };
}

export function endRoundTick(
  party: HeroState[],
  enemies: BattleEnemy[],
  battle: BattleState
): { party: HeroState[]; enemies: BattleEnemy[]; battle: BattleState; events: ActionEvent[] } {
  const nextParty = party.map((h) => ({ ...h, statuses: h.statuses.map((s) => ({ ...s })) }));
  const nextEnemies = enemies.map((e) => ({ ...e, statuses: e.statuses.map((s) => ({ ...s })) }));
  const events: ActionEvent[] = [];

  nextParty.forEach((h, i) => {
    if (h.hp <= 0) return;
    if (h.statuses.some((s) => s.id === 'poison')) {
      const poisonDmg = Math.max(5, Math.round(getEffectiveStats(h).maxHp * 0.08));
      h.hp = Math.max(1, h.hp - poisonDmg);
      events.push({
        text: `${h.name} 毒气攻心，损失 ${poisonDmg} 生命！`,
        vfx: { targetSide: 'hero', targetIndex: i, amount: poisonDmg, kind: 'debuff', color: '#84cc16' },
      });
    }
    h.statuses = h.statuses.map((s) => ({ ...s, turns: s.turns - 1 })).filter((s) => s.turns > 0);
  });

  nextEnemies.forEach((e) => {
    if (e.hp <= 0) return;
    e.statuses = e.statuses.map((s) => ({ ...s, turns: s.turns - 1 })).filter((s) => s.turns > 0);
  });

  return {
    party: nextParty,
    enemies: nextEnemies,
    battle: {
      ...battle,
      turnNumber: battle.turnNumber + 1,
      defendingHeroIds: [],
      enemies: nextEnemies,
    },
    events,
  };
}
