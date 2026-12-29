import assert from 'node:assert/strict';
import { createHeroState } from '../../data/heroes.ts';
import { MAPS } from '../../data/maps.ts';
import { SKILLS } from '../../data/skills.ts';
import { getEffectiveStats, grantExpToHero } from '../stats.ts';
import { findPath, isTileWalkable } from '../pathfinding.ts';
import { createBattleState, resolveHeroAction, resolveEnemyTurn, endRoundTick } from '../battle.ts';
import { getNpcInteraction } from '../dialogs.ts';

console.log('Running 《伏魔记》 Core Unit Tests...');

// 1. Stats & Leveling
const liu = createHeroState('liu');
const eff = getEffectiveStats(liu);
assert.ok(eff.atk > liu.baseAtk, 'Weapon should increase effective ATK');
const lvRes = grantExpToHero(liu, 220, SKILLS);
assert.ok(lvRes.levelsGained >= 1, 'Hero should level up with 220 EXP');
assert.ok(lvRes.hero.baseMaxHp > liu.baseMaxHp, 'HP should grow on level up');
console.log('  [PASS] Hero stats, equipment bonuses & level-up growth');

// 2. Map collision & A* Pathfinding
const village = MAPS.qingfeng_village;
assert.equal(isTileWalkable(village, 0, 0), false, 'Border wall must block movement');
assert.equal(isTileWalkable(village, 4, 10), false, 'River water W must block movement');
assert.equal(isTileWalkable(village, 7, 10), true, 'Wooden bridge B must be walkable');
const path = findPath(village, 10, 9, 4, 12);
assert.ok(path.length >= 8, 'A* should find path across the village wooden footbridge');
assert.deepEqual(path[path.length - 1], { x: 4, y: 12 });
console.log(`  [PASS] Map collision & A* pathfinding across wooden footbridge (${path.length} steps)`);

// 3. Turn-based battle resolution & rewards
const party = [createHeroState('liu', 5), createHeroState('yuan', 5)];
let battle = createBattleState(['mon_wolf'], village.battleBg, false);
let inv = [{ itemId: 'jin_chuang_yao', count: 3 }];
let curParty = party;
let rounds = 0;
while (battle.status === 'ongoing' && rounds < 20) {
  const res = resolveHeroAction(
    { actorType: 'hero', actorIndex: 0, kind: 'skill', skillId: 'yan_huo_fu', targetSide: 'enemy', targetIndex: 0 },
    curParty,
    battle.enemies,
    inv,
    battle
  );
  curParty = res.party;
  inv = res.inventory;
  battle = res.battle;
  if (battle.status === 'ongoing') {
    const eRes = resolveEnemyTurn(0, curParty, battle.enemies, battle);
    curParty = eRes.party;
    battle = eRes.battle;
    const tRes = endRoundTick(curParty, battle.enemies, battle);
    curParty = tRes.party;
    battle = tRes.battle;
  }
  rounds++;
}
assert.equal(battle.status, 'victory', 'Fire spell against wolf weakness should win quickly');
assert.ok((battle.rewards?.exp ?? 0) > 0, 'Victory should grant EXP');
console.log(`  [PASS] Turn-based battle, weakness multiplier & victory rewards (${rounds} rounds)`);

// 4. Quest flags & dynamic NPC progression
const flags: Record<string, boolean> = {};
const elder1 = getNpcInteraction('npc_village_elder', flags, false);
assert.ok(elder1.setFlags?.includes('q_met_elder'));
flags.q_met_elder = true;
const yuanJoin = getNpcInteraction('npc_yuan_bridge', flags, false);
assert.equal(yuanJoin.addPartyHeroId, 'yuan');
flags.q_yuan_joined = true;
const gateLocked = getNpcInteraction('npc_seal_gate', flags, false);
assert.ok(!gateLocked.setFlags, 'Gate must stay sealed without key');
const gateOpen = getNpcInteraction('npc_seal_gate', { ...flags, q_golem_defeated: true }, true);
assert.ok(gateOpen.setFlags?.includes('q_gate_unsealed'), 'Gate must unseal with demon seal jade');
console.log('  [PASS] Quest flags, companion recruitment & seal gate unlock');

console.log('ALL CORE TESTS PASSED!');
