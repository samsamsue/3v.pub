/**
 * tactics_engine.js — Pure Deterministic Strategy RPG Engine
 * Handles:
 *  - State initialization, deep cloning & 120-step Chrono Rewind undo stack
 *  - Zero-RNG deterministic battle simulation (traits, 4 active skills, 12 relics, 3 Pip stances)
 *  - Breakpoint ATK calculator ("再+N攻可减少M战损")
 *  - Tile walkability, ice-rink sliding, boulder pushing, switches, prism melting, warps, gates, chisels
 *  - A* isometric pathfinding (auto-avoids lethal foes unless explicitly targeted)
 *  - localStorage auto-save + 3 slots + .lumina.json & checksummed LUM1: Base64 export/import
 */
(function (root) {
  "use strict";

  const W = root.LUMINA_WORLD;
  const SAVE_PREFIX = "lumina_tactics_v1_";
  const MAX_UNDO = 120;

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function fnv1a(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  }

  function utf8ToB64(str) {
    if (typeof Buffer !== "undefined") {
      return Buffer.from(str, "utf8").toString("base64");
    }
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function b64ToUtf8(b64) {
    if (typeof Buffer !== "undefined") {
      return Buffer.from(b64, "base64").toString("utf8");
    }
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function initExplored(grid) {
    return grid.map((row) => "0".repeat(row.length));
  }

  function revealAround(mState, cx, cy, radius = 4.5) {
    if (!mState.explored) mState.explored = initExplored(mState.grid);
    const r2 = radius * radius;
    const h = mState.grid.length;
    const w = mState.grid[0].length;
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(h - 1, Math.ceil(cy + radius));
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(w - 1, Math.ceil(cx + radius));
    for (let y = minY; y <= maxY; y++) {
      let row = mState.explored[y];
      let changed = false;
      const chars = row.split("");
      for (let x = minX; x <= maxX; x++) {
        if (mState.grid[y][x] === ".") continue;
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d2 <= r2 && chars[x] !== "1") {
          chars[x] = "1";
          changed = true;
        }
      }
      if (changed) mState.explored[y] = chars.join("");
    }
  }

  function isExplored(mState, x, y) {
    if (!mState.explored || y < 0 || y >= mState.explored.length) return true;
    const row = mState.explored[y];
    if (x < 0 || x >= row.length) return false;
    return row[x] === "1";
  }

  function getVisibility(state, mState, x, y) {
    if (!isExplored(mState, x, y)) return 0;
    const dHero = Math.hypot(x - state.pos.x, y - state.pos.y);
    if (dHero <= 4.6) return 2;
    if (mState.beaconLit) {
      const b = mState.entities.find((e) => e.type === "beacon");
      if (b && Math.hypot(x - b.x, y - b.y) <= 5.5) return 2;
    }
    return 1;
  }

  function createNewState(difficulty = "casual") {
    const isClassic = difficulty === "classic";
    const maps = {};
    for (const m of W.MAPS) {
      const ms = {
        id: m.id,
        grid: m.grid.slice(),
        explored: initExplored(m.grid),
        entities: deepClone(m.entities),
        beaconLit: false,
        switchesUsed: {},
        oasisBridgeMode: "ew",
        prismFired: false,
        discovered: m.id === "cove",
      };
      if (m.id === "cove") {
        revealAround(ms, m.start.x, m.start.y, 4.6);
      }
      maps[m.id] = ms;
    }
    const startHp = isClassic ? 420 : 460;
    return {
      version: 3,
      difficulty: isClassic ? "classic" : "casual",
      mapId: "cove",
      pos: deepClone(W.MAPS[0].start),
      facing: 1, // 1 right/SE, -1 left/SW
      weaponId: "w0",
      shieldId: "s0",
      blessings: [],
      combo: 0,
      altarUses: 0,
      seenStories: {},
      hero: {
        hp: startHp,
        maxHp: startHp,
        atk: 20,
        def: 10,
        sp: 35,
        maxSp: 100,
        dust: 25,
        chisels: 1,
        keys: { copper: 1, azure: 0, solar: 0 },
        gatesOpened: 0,
      },
      stance: "vanguard",
      unlockedRelics: [],
      equippedRelics: [],
      cores: [],          // list of coreIndex 1..5
      pages: [],          // list of pageId
      pins: {},           // mapId -> [{ x, y, kind, label }]
      decodedPages: false,
      flags: {
        introSeen: false,
        morisDefeated: false,
        orreryDefeated: false,
        endingShown: null, // 'normal' | 'true'
      },
      stats: {
        steps: 0,
        battles: 0,
        rewinds: 0,
        skillsUsed: 0,
        damageTaken: 0,
      },
      purchasedShopItems: {},
      maps,
      undoStack: [],
      savedAt: Date.now(),
    };
  }

  function hasRelic(state, relicId) {
    return !!(state && state.equippedRelics && state.equippedRelics.includes(relicId));
  }

  function hasBlessing(state, blessingId) {
    return !!(state && state.blessings && state.blessings.includes(blessingId));
  }

  function getWeapon(state) {
    return (W.WEAPONS && W.WEAPONS[(state && state.weaponId) || "w0"]) || { id: "w0", tier: 0, name: "罗盘短刃", atk: 0, perk: "", color: "#9aa9c4" };
  }

  function getShield(state) {
    return (W.SHIELDS && W.SHIELDS[(state && state.shieldId) || "s0"]) || { id: "s0", tier: 0, name: "旅人皮盾", def: 0, perk: "", color: "#9aa9c4" };
  }

  function getEffectiveStats(state) {
    const weapon = getWeapon(state);
    const shield = getShield(state);
    let atk = state.hero.atk + (weapon.atk || 0);
    let def = state.hero.def + (shield.def || 0);
    if (hasRelic(state, "obsidian_plate")) def += 5;
    if (hasRelic(state, "star_compass")) {
      atk += 8;
      def += 6;
    }
    if (hasRelic(state, "chronicle_seal")) {
      atk += 14;
      def += 12;
    }
    if (hasBlessing(state, "thorns_crown")) {
      def += 6;
    }
    if (hasBlessing(state, "golden_greed")) {
      atk += Math.min(18, Math.floor((state.hero.dust || 0) / 120) * 2);
    }
    if (hasBlessing(state, "blade_frenzy") && (state.combo || 0) > 0) {
      atk = Math.ceil(atk * (1 + 0.03 * Math.min(6, state.combo)));
    }
    if (state.stance === "vanguard") {
      atk = Math.ceil(atk * 1.12);
    }
    return { atk, def };
  }

  function getBossWeakenInfo(state, enemyId) {
    if (!state || !state.maps || !enemyId) return null;
    if (enemyId === "coral") {
      const m = state.maps.cove;
      if (m && m.switchesUsed && m.switchesUsed.c1_valve1 && m.switchesUsed.c1_valve2) {
        return { defMult: 0.65, stripTraits: ["thorns"], reason: "双潮汐闸冲刷：护甲-35%且剥离反刺" };
      }
    } else if (enemyId === "heartwood") {
      const m = state.maps.forest;
      if (m && m.switchesUsed && m.switchesUsed.f_boulder1 && m.switchesUsed.f_boulder2) {
        return { hpMult: 0.75, stripTraits: ["barrier"], reason: "双琥珀石共鸣：生命-25%且击碎魔盾" };
      }
    } else if (enemyId === "griffin") {
      const m = state.maps.oasis;
      if (m && m.switchesUsed && m.switchesUsed.o_lever) {
        return { stripTraits: ["first_strike"], reason: "日晷气流扰动：剥离先攻俯冲" };
      }
    } else if (enemyId === "kiln") {
      const m = state.maps.kiln;
      if (m && m.switchesUsed && m.switchesUsed.k_cool_w && m.switchesUsed.k_cool_e && m.switchesUsed.k_cool_n) {
        return { atkMult: 0.78, stripTraits: ["burn"], reason: "三冷阀浇熄：攻击-22%且剥离余烬" };
      }
    } else if (enemyId === "automaton" && state.mapId === "glacier") {
      const m = state.maps.glacier;
      if (m && m.switchesUsed && m.switchesUsed.g_prism_w && m.switchesUsed.g_prism_n) {
        return { defMult: 0.70, stripTraits: ["armored"], reason: "双极光震裂：护甲-30%且剥离硬壳" };
      }
    } else if (enemyId === "moris") {
      if ((state.cores || []).length >= 5) {
        return { defMult: 0.85, stripTraits: ["armored"], reason: "五核共鸣：凝滞硬壳瓦解" };
      }
    }
    return null;
  }

  function getSkillCost(state, skillId) {
    const sk = W.SKILLS[skillId];
    if (!sk) return 999;
    if ((state.cores ? state.cores.length : 0) < sk.unlockCores) return 999;
    let cost = sk.cost;
    if (hasRelic(state, "aurora_watch")) cost = Math.max(8, cost - 8);
    return cost;
  }

  function getScaledEnemy(state, enemyInput) {
    const raw = typeof enemyInput === "string" ? W.ENEMIES[enemyInput] : enemyInput;
    if (!raw) return null;
    const out = {
      ...raw,
      traits: (raw.traits || []).slice(),
      weakenedReason: null,
    };
    if (state && state.difficulty === "classic") {
      out.hp = Math.ceil(out.hp * 1.12);
      out.atk = Math.ceil(out.atk * 1.08);
    }
    const weak = getBossWeakenInfo(state, out.id);
    if (weak) {
      if (weak.hpMult) out.hp = Math.max(1, Math.ceil(out.hp * weak.hpMult));
      if (weak.atkMult) out.atk = Math.max(1, Math.ceil(out.atk * weak.atkMult));
      if (weak.defMult) out.def = Math.max(0, Math.floor(out.def * weak.defMult));
      if (weak.stripTraits) {
        out.traits = out.traits.filter((t) => !weak.stripTraits.includes(t));
      }
      out.weakenedReason = weak.reason;
    }
    return out;
  }

  /**
   * Zero-RNG deterministic combat simulator.
   */
  function simulateBattle(state, enemyInput, skillId = null) {
    const enemy = getScaledEnemy(state, enemyInput);
    if (!enemy) return null;

    const eff = getEffectiveStats(state);
    const weapon = getWeapon(state);
    const shield = getShield(state);
    let heroAtk = eff.atk;
    const heroDef = eff.def;

    const hasSkill = !!(skillId && W.SKILLS[skillId]);
    const spCost = hasSkill ? getSkillCost(state, skillId) : 0;
    const skillAffordable = !hasSkill || state.hero.sp >= spCost;

    const traits = new Set(enemy.traits || []);
    if (hasSkill && skillId === "shatter") {
      traits.delete("armored");
      traits.delete("barrier");
    }
    if (hasSkill && skillId === "nova") {
      traits.delete("thorns");
      traits.delete("burn");
    }

    if (traits.has("chill") && state.stance !== "aegis" && !shield.immuneChill) {
      heroAtk = Math.max(1, Math.floor(heroAtk * 0.88));
    }

    let enemyDef = enemy.def;
    if (traits.has("armored")) enemyDef = Math.ceil(enemyDef * 1.35);
    if (hasSkill && skillId === "shatter") {
      const keepFrac = hasBlessing(state, "shatter_mastery") ? 0.10 : 0.25;
      enemyDef = Math.floor(enemyDef * keepFrac);
    } else {
      let ignoreFrac = 0;
      if (hasRelic(state, "ember_bracer")) ignoreFrac += 0.18;
      if (weapon.defIgnore) ignoreFrac += weapon.defIgnore;
      if (hasBlessing(state, "shatter_mastery")) ignoreFrac += 0.20;
      if (ignoreFrac > 0) {
        enemyDef = Math.floor(enemyDef * (1 - Math.min(0.60, ignoreFrac)));
      }
    }

    const baseHeroDmg = Math.max(0, heroAtk - enemyDef) + (weapon.flatPierce || 0);
    const enemyPerHit = Math.max(0, enemy.atk - heroDef);

    // Check deadlock: hero deals 0 even on skill first strike?
    const leechBonusFirst = hasSkill && skillId === "leech" ? Math.ceil(heroAtk * 1.35) : 0;
    if (baseHeroDmg <= 0 && leechBonusFirst <= 0) {
      return {
        canWin: false,
        reason: "无法破防",
        weakenedReason: enemy.weakenedReason || null,
        hpLost: Infinity,
        hpGain: 0,
        netHpDelta: -Infinity,
        rounds: 999,
        spCost,
        skillAffordable,
        heroPerHit: 0,
        enemyPerHit,
        traits: Array.from(traits),
      };
    }

    let eHp = enemy.hp;
    let dmgTaken = 0;
    let dmgDealtTotal = 0;
    let heroHitsCount = 0;
    let enemyHitsTaken = 0;
    let enemySwingCounter = 0;
    let barrierLeft = traits.has("barrier") ? 2 : 0;
    let wardCharges = hasSkill && skillId === "ward" ? 3 : 0;
    let stunTurns = hasSkill && skillId === "nova" ? 2 : 0;
    let leechUsed = false;
    let shatterOpenerUsed = false;
    let weaponFirstHitUsed = false;

    const timeline = [];
    if (hasSkill) {
      timeline.push({
        actor: "hero",
        kind: "skill_cast",
        skillId,
        tag: W.SKILLS[skillId].name,
        dmg: 0,
        heal: 0,
        enemyHp: eHp,
        heroLost: 0,
      });
    }

    const hasHazardHalve = hasRelic(state, "obsidian_plate") || !!shield.halfHazard;
    const thornsFactor = hasHazardHalve ? 0.09 : 0.18;
    const burnFlat = hasHazardHalve ? 5 : 10;
    const heroReflect =
      (hasRelic(state, "amber_thorn") ? Math.floor(heroDef * 0.35) : 0) +
      (hasBlessing(state, "thorns_crown") ? Math.floor(heroDef * 0.55) : 0) +
      (shield.flatReflect || 0);
    const hasSwiftDodge = hasBlessing(state, "swift_boots");
    const hasExec = hasBlessing(state, "executioner");

    const checkExecution = () => {
      if (hasExec && eHp > 0 && eHp <= enemy.hp * 0.28) {
        const execDmg = eHp;
        eHp = 0;
        dmgDealtTotal += execDmg;
        timeline.push({
          actor: "hero",
          kind: "skill_hit",
          dmg: execDmg,
          heal: 0,
          tag: "处决星芒!",
          enemyHp: 0,
          heroLost: dmgTaken,
        });
      }
    };

    const enemyStrikeOnce = () => {
      if (wardCharges > 0) {
        wardCharges--;
        timeline.push({
          actor: "hero",
          kind: "ward_block",
          tag: "壁垒格挡!",
          dmg: 0,
          heal: 0,
          enemyHp: eHp,
          heroLost: dmgTaken,
        });
        return;
      }
      enemySwingCounter++;
      if (hasSwiftDodge && enemySwingCounter % 4 === 0) {
        timeline.push({
          actor: "hero",
          kind: "ward_block",
          tag: "风行闪避!",
          dmg: 0,
          heal: 0,
          enemyHp: eHp,
          heroLost: dmgTaken,
        });
        return;
      }
      let hitDmg = enemyPerHit;
      if (enemyHitsTaken === 0 && shield.firstHitReduce && hitDmg > 0) {
        hitDmg = Math.max(0, Math.floor(hitDmg * (1 - shield.firstHitReduce)));
      }
      enemyHitsTaken++;
      dmgTaken += hitDmg;
      let eHeal = 0;
      if (traits.has("drain") && hitDmg > 0) {
        const before = eHp;
        eHp = Math.min(enemy.hp, eHp + Math.floor(hitDmg * 0.3));
        eHeal = eHp - before;
      }
      timeline.push({
        actor: "enemy",
        kind: "enemy_hit",
        dmg: hitDmg,
        heal: eHeal,
        tag: eHeal > 0 ? `汲魂 +${eHeal}` : "",
        enemyHp: eHp,
        heroLost: dmgTaken,
      });
      if (heroReflect > 0 && eHp > 0) {
        eHp -= heroReflect;
        timeline.push({
          actor: "hero",
          kind: "reflect",
          dmg: heroReflect,
          heal: 0,
          tag: "棘刺反击",
          enemyHp: Math.max(0, eHp),
          heroLost: dmgTaken,
        });
        checkExecution();
      }
    };

    const heroStrikeOnce = (overrideTag = "") => {
      let dmg = baseHeroDmg;
      let isCritSkill = false;
      let tag = overrideTag;
      if (hasSkill && skillId === "leech" && !leechUsed) {
        leechUsed = true;
        isCritSkill = true;
        dmg = Math.ceil(heroAtk * 1.35);
        tag = "星辉汲斩!";
      } else if (hasSkill && skillId === "shatter" && !shatterOpenerUsed) {
        shatterOpenerUsed = true;
        isCritSkill = true;
        dmg = Math.max(1, Math.ceil(baseHeroDmg * 1.25));
        tag = "破甲星斩!";
      } else if (!weaponFirstHitUsed && weapon.firstHitMult) {
        weaponFirstHitUsed = true;
        dmg = Math.ceil(dmg * weapon.firstHitMult);
        if (!tag) tag = "神兵首斩!";
      }
      if (barrierLeft > 0) {
        dmg = Math.max(1, Math.floor(dmg * 0.5));
        barrierLeft--;
      }
      dmg = Math.max(0, dmg);
      eHp -= dmg;
      dmgDealtTotal += dmg;
      heroHitsCount++;
      timeline.push({
        actor: "hero",
        kind: isCritSkill ? "skill_hit" : "hero_hit",
        dmg,
        heal: 0,
        tag,
        enemyHp: Math.max(0, eHp),
        heroLost: dmgTaken,
      });
      if (traits.has("thorns") && dmg > 0) {
        const td = Math.max(1, Math.ceil(enemy.atk * thornsFactor));
        dmgTaken += td;
        timeline.push({
          actor: "enemy",
          kind: "thorns",
          dmg: td,
          heal: 0,
          tag: "反刺",
          enemyHp: Math.max(0, eHp),
          heroLost: dmgTaken,
        });
      }
      checkExecution();
    };

    // Opening modifiers: Chrono Echo, First Blood, Enemy First Strike, Sundial Gear
    if (hasSkill && hasBlessing(state, "chrono_echo") && eHp > 0) {
      const echoDmg = Math.max(1, heroAtk - Math.floor(enemyDef * 0.5));
      eHp -= echoDmg;
      dmgDealtTotal += echoDmg;
      timeline.push({
        actor: "hero",
        kind: "skill_hit",
        dmg: echoDmg,
        heal: 0,
        tag: "星轨回响!",
        enemyHp: Math.max(0, eHp),
        heroLost: dmgTaken,
      });
      checkExecution();
    }
    if (eHp > 0 && hasBlessing(state, "first_blood")) {
      heroStrikeOnce("先发制人!");
    }
    if (eHp > 0 && traits.has("first_strike") && stunTurns <= 0) {
      enemyStrikeOnce();
    } else if (eHp > 0 && !traits.has("first_strike") && hasRelic(state, "sundial_gear")) {
      heroStrikeOnce("日晷抢攻!");
    }

    let rounds = 0;
    const MAX_ROUNDS = 250;
    while (eHp > 0 && rounds < MAX_ROUNDS) {
      rounds++;
      heroStrikeOnce();
      if (eHp <= 0) break;

      if (stunTurns > 0) {
        stunTurns--;
        timeline.push({
          actor: "hero",
          kind: "stun",
          dmg: 0,
          heal: 0,
          tag: "眩晕!",
          enemyHp: Math.max(0, eHp),
          heroLost: dmgTaken,
        });
        continue;
      }

      const swings = traits.has("double_hit") ? 2 : 1;
      for (let s = 0; s < swings; s++) {
        if (eHp <= 0) break;
        enemyStrikeOnce();
      }
      if (eHp <= 0) break;

      if (traits.has("burn")) {
        dmgTaken += burnFlat;
        timeline.push({
          actor: "enemy",
          kind: "burn",
          dmg: burnFlat,
          heal: 0,
          tag: "灼烧",
          enemyHp: Math.max(0, eHp),
          heroLost: dmgTaken,
        });
      }
    }

    if (eHp > 0) {
      return {
        canWin: false,
        reason: "回合过长无法击败",
        weakenedReason: enemy.weakenedReason || null,
        hpLost: Infinity,
        hpGain: 0,
        netHpDelta: -Infinity,
        rounds,
        spCost,
        skillAffordable,
        heroPerHit: baseHeroDmg,
        enemyPerHit,
        traits: Array.from(traits),
        timeline: [],
      };
    }

    if (state.stance === "aegis") {
      dmgTaken = Math.floor(dmgTaken * 0.85);
    }
    if (shield.dmgReduce) {
      dmgTaken = Math.floor(dmgTaken * (1 - shield.dmgReduce));
    }
    if (hasBlessing(state, "iron_fortress")) {
      dmgTaken = Math.max(0, dmgTaken - 35);
    }

    let hpGain = 0;
    const leechCap = state && state.difficulty === "classic" ? 70 : 95;
    if (hasSkill && skillId === "leech") {
      hpGain += Math.min(leechCap, Math.floor(dmgDealtTotal * 0.28));
    }
    if (hasRelic(state, "tide_shell")) {
      hpGain += 22;
    }
    if (shield.winHeal) {
      hpGain += shield.winHeal;
    }
    if (weapon.hitLeech && heroHitsCount > 0) {
      hpGain += Math.min(180, heroHitsCount * weapon.hitLeech);
    }
    if (hasBlessing(state, "vampire_fang")) {
      hpGain += Math.min(95, Math.floor(enemy.hp * 0.08));
    }

    if (hpGain > 0) {
      timeline.push({
        actor: "hero",
        kind: "heal",
        dmg: 0,
        heal: hpGain,
        tag: `回复 +${hpGain}`,
        enemyHp: 0,
        heroLost: dmgTaken,
      });
    }
    timeline.push({
      actor: "hero",
      kind: "victory",
      dmg: 0,
      heal: 0,
      tag: "胜利!",
      enemyHp: 0,
      heroLost: dmgTaken,
    });

    let finalTimeline = timeline;
    if (timeline.length > 16) {
      const head = timeline.slice(0, 6);
      const tail = timeline.slice(-6);
      const mid = timeline.slice(6, -6);
      let midHeroDmg = 0;
      let midEnemyDmg = 0;
      for (const b of mid) {
        if (b.actor === "hero") midHeroDmg += b.dmg || 0;
        else midEnemyDmg += b.dmg || 0;
      }
      const midEnd = mid[mid.length - 1];
      finalTimeline = [
        ...head,
        {
          actor: "hero",
          kind: "hero_hit",
          dmg: midHeroDmg,
          heal: 0,
          tag: "连斩追击!",
          enemyHp: midEnd.enemyHp,
          heroLost: midEnd.heroLost,
        },
        ...(midEnemyDmg > 0
          ? [
              {
                actor: "enemy",
                kind: "enemy_hit",
                dmg: midEnemyDmg,
                heal: 0,
                tag: "激烈交锋",
                enemyHp: midEnd.enemyHp,
                heroLost: midEnd.heroLost,
              },
            ]
          : []),
        ...tail,
      ];
    }

    const canSurvive = state.hero.hp > dmgTaken && skillAffordable;

    let dustGain = enemy.dust;
    if (state.stance === "alchemist") dustGain = Math.ceil(dustGain * 1.3);
    if (hasBlessing(state, "golden_greed")) dustGain = Math.ceil(dustGain * 1.45);

    let spGain = enemy.sp || 12;
    if (state.stance === "alchemist") spGain += 8;
    if (hasRelic(state, "oasis_charm")) spGain += 6;
    if (hasSkill && hasRelic(state, "prism_amulet")) spGain += 12;
    if (hasBlessing(state, "sp_surge")) spGain += 10;

    return {
      canWin: canSurvive,
      lethal: dmgTaken >= state.hero.hp,
      skillAffordable,
      reason: !skillAffordable ? "星能不足" : dmgTaken >= state.hero.hp ? "生命不足" : "可击败",
      weakenedReason: enemy.weakenedReason || null,
      hpLost: dmgTaken,
      hpGain,
      netHpDelta: hpGain - dmgTaken,
      rounds,
      spCost,
      spGain,
      dustGain,
      heroPerHit: baseHeroDmg,
      enemyPerHit,
      traits: Array.from(enemy.traits || []),
      timeline: finalTimeline,
    };
  }

  function findAtkBreakpoint(state, enemyId, skillId = null) {
    const base = simulateBattle(state, enemyId, skillId);
    if (!base) return null;
    for (let delta = 1; delta <= 30; delta++) {
      const probe = {
        ...state,
        hero: { ...state.hero, atk: state.hero.atk + delta },
      };
      const next = simulateBattle(probe, enemyId, skillId);
      if (next && (!base.canWin && next.canWin || next.hpLost < base.hpLost)) {
        return {
          atkNeeded: delta,
          savedHp: base.hpLost === Infinity ? "破防可胜" : base.hpLost - next.hpLost,
          newLoss: next.hpLost,
        };
      }
    }
    return null;
  }

  // --- Map Tile & Entity Helpers ---
  function getMapState(state, mapId = state.mapId) {
    return state.maps[mapId];
  }

  function getTile(mState, x, y) {
    if (y < 0 || y >= mState.grid.length) return ".";
    const row = mState.grid[y];
    if (x < 0 || x >= row.length) return ".";
    return row[x];
  }

  function setTile(mState, x, y, ch) {
    if (y < 0 || y >= mState.grid.length) return;
    const row = mState.grid[y];
    if (x < 0 || x >= row.length) return;
    mState.grid[y] = row.slice(0, x) + ch + row.slice(x + 1);
  }

  function getEntitiesAt(mState, x, y) {
    return mState.entities.filter((e) => !e.removed && e.x === x && e.y === y);
  }

  function isTileBaseWalkable(ch) {
    return ch === "G" || ch === "g" || ch === "P" || ch === "E" || ch === "B" || ch === "b" || ch === "I" || ch === "Q" || ch === "V" || ch === "Z";
  }

  function isBlockingEntity(ent) {
    if (!ent || ent.removed) return false;
    return (
      ent.type === "enemy" ||
      ent.type === "gate" ||
      ent.type === "npc" ||
      ent.type === "landmark" ||
      ent.type === "boulder" ||
      ent.type === "switch" ||
      ent.type === "prism" ||
      ent.type === "beacon" ||
      ent.type === "shrine" ||
      ent.type === "altar" ||
      ent.type === "pact" ||
      ent.type === "brazier"
    );
  }

  function isCellWalkable(state, mState, x, y) {
    const ch = getTile(mState, x, y);
    if (!isTileBaseWalkable(ch)) return false;
    const ents = getEntitiesAt(mState, x, y);
    return !ents.some(isBlockingEntity);
  }

  function getSlideEndpoint(state, mState, startX, startY, dx, dy) {
    let cx = startX;
    let cy = startY;
    for (let step = 0; step < 16; step++) {
      const nx = cx + dx;
      const ny = cy + dy;
      const ch = getTile(mState, nx, ny);
      if (!isTileBaseWalkable(ch)) break;
      const ents = getEntitiesAt(mState, nx, ny);
      if (ents.some(isBlockingEntity)) break;
      cx = nx;
      cy = ny;
      if (ch !== "I") break; // stop once reaching normal non-ice floor!
    }
    return { x: cx, y: cy };
  }

  /**
   * A* pathfinding from player pos to (tx, ty).
   * If (tx, ty) holds an interactive entity (enemy/gate/npc/switch/cracked wall), stops adjacent.
   * Auto-avoids unsafe tiles (void, liquid, boulders, gates, enemies).
   */
  function findPath(state, tx, ty, ignoreFog = false) {
    const mState = getMapState(state);
    if (!ignoreFog && !isExplored(mState, tx, ty)) return null;
    const sx = Math.round(state.pos.x);
    const sy = Math.round(state.pos.y);
    if (sx === tx && sy === ty) return [];

    const targetTile = getTile(mState, tx, ty);
    const targetEnts = getEntitiesAt(mState, tx, ty);
    const targetIsInteractable =
      targetTile === "%" ||
      targetEnts.some((e) =>
        ["enemy", "gate", "npc", "switch", "prism", "beacon", "shrine", "altar", "pact", "brazier", "boulder"].includes(e.type)
      );

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    const key = (x, y) => `${x},${y}`;
    const open = [{ x: sx, y: sy, g: 0, f: Math.abs(tx - sx) + Math.abs(ty - sy) }];
    const cameFrom = {};
    const gScore = { [key(sx, sy)]: 0 };
    const closed = new Set();

    let bestGoal = null;
    while (open.length > 0) {
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift();
      const ck = key(cur.x, cur.y);
      if (closed.has(ck)) continue;
      closed.add(ck);

      if (targetIsInteractable) {
        if (Math.abs(cur.x - tx) + Math.abs(cur.y - ty) === 1) {
          bestGoal = cur;
          break;
        }
      } else if (cur.x === tx && cur.y === ty) {
        bestGoal = cur;
        break;
      }

      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!ignoreFog && !isExplored(mState, nx, ny)) continue;
        if (!isCellWalkable(state, mState, nx, ny)) continue;

        // If stepping onto ice_rink, compute slide destination
        let destX = nx;
        let destY = ny;
        if (getTile(mState, nx, ny) === "I") {
          const end = getSlideEndpoint(state, mState, nx, ny, dx, dy);
          destX = end.x;
          destY = end.y;
        }

        const nk = key(destX, destY);
        if (closed.has(nk)) continue;
        const ng = cur.g + 1;
        if (gScore[nk] === undefined || ng < gScore[nk]) {
          gScore[nk] = ng;
          cameFrom[nk] = { px: cur.x, py: cur.y, moveX: nx, moveY: ny, dx, dy };
          open.push({
            x: destX,
            y: destY,
            g: ng,
            f: ng + Math.abs(tx - destX) + Math.abs(ty - destY),
          });
        }
      }
    }

    if (!bestGoal) return null;
    const steps = [];
    let cx = bestGoal.x;
    let cy = bestGoal.y;
    while (!(cx === sx && cy === sy)) {
      const info = cameFrom[key(cx, cy)];
      if (!info) break;
      steps.push({ dx: info.dx, dy: info.dy, destX: cx, destY: cy });
      cx = info.px;
      cy = info.py;
    }
    steps.reverse();
    return steps;
  }

  function isPointClear(state, mState, px, py, r = 0.27) {
    const offsets = [
      [-r, -r],
      [r, -r],
      [-r, r],
      [r, r],
    ];
    for (const [ox, oy] of offsets) {
      const gx = Math.round(px + ox);
      const gy = Math.round(py + oy);
      if (!isCellWalkable(state, mState, gx, gy)) return false;
    }
    return true;
  }

  function hasLineOfSight(state, mState, x0, y0, x1, y1) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(2, Math.ceil(dist * 6));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!isPointClear(state, mState, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.24)) return false;
    }
    return true;
  }

  function findSmoothPath(state, tx, ty) {
    const raw = findPath(state, tx, ty, false);
    if (!raw || raw.length === 0) return raw;
    const mState = getMapState(state);
    const pts = raw.map((s) => ({ x: s.destX, y: s.destY }));
    const smoothed = [];
    let curX = state.pos.x;
    let curY = state.pos.y;
    let idx = 0;
    while (idx < pts.length) {
      let far = idx;
      for (let j = pts.length - 1; j > idx; j--) {
        if (getTile(mState, pts[j].x, pts[j].y) !== "I" && hasLineOfSight(state, mState, curX, curY, pts[j].x, pts[j].y)) {
          far = j;
          break;
        }
      }
      smoothed.push(pts[far]);
      curX = pts[far].x;
      curY = pts[far].y;
      idx = far + 1;
    }
    return smoothed;
  }

  function moveContinuous(state, vx, vy, dtSec) {
    const mState = getMapState(state);
    const speed = hasBlessing(state, "swift_boots") ? 6.4 * 1.32 : 6.4;
    const len = Math.hypot(vx, vy);
    if (len < 1e-4) return { moved: false, events: [] };
    const nxv = (vx / len) * Math.min(1, len) * speed * dtSec;
    const nyv = (vy / len) * Math.min(1, len) * speed * dtSec;

    if (nxv > 0.001 || nyv < -0.001) state.facing = 1;
    else if (nxv < -0.001 || nyv > 0.001) state.facing = -1;

    const ox = state.pos.x;
    const oy = state.pos.y;
    let cx = ox;
    let cy = oy;
    const R = 0.26;

    if (Math.abs(nxv) > 1e-5) {
      if (isPointClear(state, mState, cx + nxv, cy, R)) {
        cx += nxv;
      } else {
        for (const nudge of [0.22, -0.22]) {
          if (isPointClear(state, mState, cx + nxv, cy + nudge, R)) {
            cx += nxv * 0.72;
            cy += Math.sign(nudge) * Math.abs(nxv) * 0.72;
            break;
          }
        }
      }
    }

    if (Math.abs(nyv) > 1e-5) {
      if (isPointClear(state, mState, cx, cy + nyv, R)) {
        cy += nyv;
      } else {
        for (const nudge of [0.22, -0.22]) {
          if (isPointClear(state, mState, cx + nudge, cy + nyv, R)) {
            cy += nyv * 0.72;
            cx += Math.sign(nudge) * Math.abs(nyv) * 0.72;
            break;
          }
        }
      }
    }

    const movedDist = Math.hypot(cx - ox, cy - oy);
    const events = [];
    const gxNow = Math.round(cx);
    const gyNow = Math.round(cy);

    if (movedDist > 1e-4) {
      state.pos.x = cx;
      state.pos.y = cy;
      revealAround(mState, cx, cy, 4.6);

      for (const ent of mState.entities) {
        if (ent.removed) continue;
        const d = Math.hypot(ent.x - cx, ent.y - cy);
        if (["item", "relic", "chest", "core"].includes(ent.type) && d <= 0.62) {
          pushUndo(state);
          const beforeEnt = { x: ent.x, y: ent.y, kind: ent.kind, type: ent.type, name: ent.name };
          checkAndTriggerPickups(state, mState, ent.x, ent.y, events);
          events.push({ type: "fx_pickup", ent: beforeEnt });
        } else if (ent.type === "warp" && d <= 0.44) {
          const dest = mState.entities.find((o) => o.id === ent.pair);
          if (dest) {
            pushUndo(state);
            state.pos = { x: dest.x, y: dest.y };
            revealAround(mState, dest.x, dest.y, 4.6);
            events.push({ type: "sfx", name: "portal_warp" });
            events.push({ type: "fx_warp", from: { x: ent.x, y: ent.y }, to: { x: dest.x, y: dest.y } });
            events.push({ type: "toast", text: `跃迁至 ${dest.name}`, tone: "info" });
            return { moved: true, events, warped: true };
          }
        } else if (ent.type === "portal" && d <= 0.46) {
          if (ent.requiresCore && state.cores.length < ent.requiresCore) {
            events.push({ type: "toast", text: `需要集齐 ${ent.requiresCore} 枚星辉晶核方可激活此星门！`, tone: "warn" });
          } else {
            events.push({ type: "portal_prompt", portal: ent });
          }
        }
      }
    }

    const probeX = cx + (vx / len) * 0.56;
    const probeY = cy + (vy / len) * 0.56;
    const pgx = Math.round(probeX);
    const pgy = Math.round(probeY);
    const pch = getTile(mState, pgx, pgy);

    let bumpedEntity = null;
    for (const ent of mState.entities) {
      if (ent.removed || !isBlockingEntity(ent)) continue;
      if (Math.hypot(ent.x - probeX, ent.y - probeY) <= 0.56 || (ent.x === pgx && ent.y === pgy)) {
        bumpedEntity = ent;
        break;
      }
    }

    const pushDir =
      Math.abs(vx) >= Math.abs(vy)
        ? { dx: vx > 0 ? 1 : -1, dy: 0 }
        : { dx: 0, dy: vy > 0 ? 1 : -1 };

    return {
      moved: movedDist > 1e-4,
      movedDist,
      onIce: getTile(mState, gxNow, gyNow) === "I",
      tileChar: getTile(mState, gxNow, gyNow),
      bumpedEntity,
      bumpedCrack: pch === "%" ? { x: pgx, y: pgy } : null,
      pushDir,
      events,
    };
  }

  // --- Exploration Pins & Starlight Objective Compass ---
  function setPin(state, mapId, x, y, kind = "custom", label = "") {
    if (!state.pins) state.pins = {};
    if (!state.pins[mapId]) state.pins[mapId] = [];
    const list = state.pins[mapId];
    const existing = list.find((p) => p.x === x && p.y === y);
    if (existing) {
      existing.kind = kind;
      existing.label = label;
    } else {
      list.push({ x, y, kind, label });
    }
  }

  function clearPin(state, mapId, x, y) {
    if (!state.pins || !state.pins[mapId]) return;
    state.pins[mapId] = state.pins[mapId].filter((p) => !(p.x === x && p.y === y));
  }

  function hasPin(state, mapId, x, y) {
    if (!state.pins || !state.pins[mapId]) return false;
    return state.pins[mapId].some((p) => p.x === x && p.y === y);
  }

  function togglePin(state, mapId, x, y, kind = "custom", label = "") {
    if (hasPin(state, mapId, x, y)) {
      clearPin(state, mapId, x, y);
      return false;
    }
    setPin(state, mapId, x, y, kind, label);
    return true;
  }

  function getCompassTarget(state) {
    const mState = getMapState(state);
    if (!mState) return null;
    if (!mState.beaconLit) {
      const b = mState.entities.find((e) => e.type === "beacon" && !e.removed);
      if (b) return { x: b.x, y: b.y, label: b.name, color: "#ffd43b" };
    }
    // Uncollected Legendary Weapon or Shield on this island!
    const curW = getWeapon(state);
    const curS = getShield(state);
    const gear = mState.entities.find(
      (e) =>
        !e.removed &&
        e.type === "item" &&
        ((e.kind === "weapon" && W.WEAPONS[e.weaponId] && W.WEAPONS[e.weaponId].tier > curW.tier) ||
          (e.kind === "shield" && W.SHIELDS[e.shieldId] && W.SHIELDS[e.shieldId].tier > curS.tier))
    );
    if (gear) return { x: gear.x, y: gear.y, label: gear.name, color: "#ffd43b" };

    // Unactivated switch / prism / boulder not on plate
    const sw = mState.entities.find(
      (e) => !e.removed && (e.type === "switch" || e.type === "prism") && !mState.switchesUsed[e.id] && e.action !== "rotate_oasis"
    );
    if (sw) return { x: sw.x, y: sw.y, label: sw.name, color: "#ffa94d" };

    const bld = mState.entities.find(
      (e) => !e.removed && e.type === "boulder" && e.platePos && (e.x !== e.platePos.x || e.y !== e.platePos.y)
    );
    if (bld) return { x: bld.x, y: bld.y, label: bld.name, color: "#ffa94d" };

    // Starlight Core or Spire Bosses
    const core = mState.entities.find((e) => !e.removed && e.type === "core");
    if (core) return { x: core.x, y: core.y, label: core.name, color: "#5ce1e6" };

    if (mState.id === "spire") {
      const moris = mState.entities.find((e) => !e.removed && e.enemyId === "moris");
      if (moris) return { x: moris.x, y: moris.y, label: "蚀刻钟表匠·莫瑞斯", color: "#ff7b54" };
      if (hasRelic(state, "chronicle_seal")) {
        const orr = mState.entities.find((e) => !e.removed && e.enemyId === "orrery");
        if (orr) return { x: orr.x, y: orr.y, label: "永恒星象仪", color: "#ffe066" };
      }
    }

    // Unlocked next-island portal
    const nextP = mState.entities.find(
      (e) => !e.removed && e.type === "portal" && e.requiresCore && state.cores.length >= e.requiresCore
    );
    if (nextP) return { x: nextP.x, y: nextP.y, label: nextP.name, color: "#69db7c" };
    return null;
  }

  function crackWallAt(state, x, y) {
    const mState = getMapState(state);
    if (getTile(mState, x, y) !== "%") return { ok: false, events: [] };
    if (state.hero.chisels <= 0) {
      setPin(state, mState.id, x, y, "crack", "裂纹暗墙（需破壁陶锤）");
      return { ok: false, events: [{ type: "toast", text: "发现裂纹暗墙！需要「破壁陶锤」才能敲开（已在雷达标钉）。", tone: "warn" }] };
    }
    pushUndo(state);
    state.hero.chisels--;
    setTile(mState, x, y, "P");
    clearPin(state, mState.id, x, y);
    revealAround(mState, x, y, 4.6);
    return {
      ok: true,
      events: [
        { type: "sfx", name: "chisel_break" },
        { type: "fx_crack", x, y },
        { type: "toast", text: "破壁陶锤敲开了隐藏暗墙！", tone: "gold" },
      ],
    };
  }

  // --- Undo Snapshot ---
  function pushUndo(state) {
    const snap = deepClone({
      mapId: state.mapId,
      pos: state.pos,
      facing: state.facing,
      weaponId: state.weaponId,
      shieldId: state.shieldId,
      blessings: state.blessings,
      combo: state.combo,
      altarUses: state.altarUses,
      seenStories: state.seenStories,
      hero: state.hero,
      stance: state.stance,
      unlockedRelics: state.unlockedRelics,
      equippedRelics: state.equippedRelics,
      cores: state.cores,
      pages: state.pages,
      pins: state.pins,
      difficulty: state.difficulty,
      decodedPages: state.decodedPages,
      flags: state.flags,
      stats: state.stats,
      purchasedShopItems: state.purchasedShopItems,
      maps: state.maps,
    });
    state.undoStack.push(snap);
    if (state.undoStack.length > MAX_UNDO) {
      state.undoStack.shift();
    }
  }

  function popUndo(state) {
    if (!state.undoStack || state.undoStack.length === 0) return false;
    const snap = state.undoStack.pop();
    const keepStack = state.undoStack;
    Object.assign(state, snap);
    state.undoStack = keepStack;
    state.stats.rewinds++;
    return true;
  }

  // --- World Actions & Interactions ---
  function applyReward(state, reward, events) {
    if (!reward) return;
    if (reward.hp) {
      let amt = reward.hp;
      if (state.difficulty === "classic") amt = Math.ceil(amt * 0.78);
      if (hasRelic(state, "spore_satchel")) amt = Math.ceil(amt * 1.3);
      state.hero.hp += amt;
      state.hero.maxHp = Math.max(state.hero.maxHp, state.hero.hp);
      events.push({ type: "toast", text: `生命 +${amt}`, tone: "good" });
    }
    if (reward.atk) {
      state.hero.atk += reward.atk;
      events.push({ type: "toast", text: `攻击 +${reward.atk}`, tone: "good" });
    }
    if (reward.def) {
      state.hero.def += reward.def;
      events.push({ type: "toast", text: `防御 +${reward.def}`, tone: "good" });
    }
    if (reward.sp) {
      state.hero.sp = Math.min(state.hero.maxSp, state.hero.sp + reward.sp);
      events.push({ type: "toast", text: `星能 +${reward.sp}`, tone: "info" });
    }
    if (reward.dust) {
      state.hero.dust += reward.dust;
      events.push({ type: "toast", text: `星尘 +${reward.dust}`, tone: "gold" });
    }
    if (reward.chisel) {
      state.hero.chisels += reward.chisel;
      events.push({ type: "toast", text: `破壁陶锤 +${reward.chisel}`, tone: "info" });
    }
    if (reward.key_copper) {
      state.hero.keys.copper += reward.key_copper;
      events.push({ type: "toast", text: `铜纹匙 +${reward.key_copper}`, tone: "gold" });
    }
    if (reward.key_azure) {
      state.hero.keys.azure += reward.key_azure;
      events.push({ type: "toast", text: `海晶匙 +${reward.key_azure}`, tone: "info" });
    }
    if (reward.key_solar) {
      state.hero.keys.solar += reward.key_solar;
      events.push({ type: "toast", text: `星曜匙 +${reward.key_solar}`, tone: "gold" });
    }
  }

  function unlockRelic(state, relicId, events) {
    if (!state.unlockedRelics.includes(relicId)) {
      state.unlockedRelics.push(relicId);
      if (state.equippedRelics.length < 3) {
        state.equippedRelics.push(relicId);
      }
      const r = W.RELICS[relicId];
      events.push({ type: "toast", text: `获得遗物「${r.name}」`, tone: "gold" });
    }
  }

  function checkAndTriggerPickups(state, mState, x, y, events) {
    const ents = getEntitiesAt(mState, x, y);
    for (const ent of ents) {
      if (ent.type === "item") {
        ent.removed = true;
        if (ent.kind === "potion") {
          applyReward(state, { hp: ent.val }, events);
          events.push({ type: "sfx", name: "pickup_item" });
        } else if (ent.kind === "gem_atk") {
          applyReward(state, { atk: ent.val }, events);
          events.push({ type: "sfx", name: "pickup_item" });
        } else if (ent.kind === "gem_def") {
          applyReward(state, { def: ent.val }, events);
          events.push({ type: "sfx", name: "pickup_item" });
        } else if (ent.kind === "shard") {
          applyReward(state, { sp: ent.val }, events);
          events.push({ type: "sfx", name: "pickup_item" });
        } else if (ent.kind === "chisel") {
          applyReward(state, { chisel: ent.val }, events);
          events.push({ type: "sfx", name: "pickup_key" });
        } else if (ent.kind === "key_copper" || ent.kind === "key_azure" || ent.kind === "key_solar") {
          applyReward(state, { [ent.kind]: ent.val }, events);
          events.push({ type: "sfx", name: "pickup_key" });
        } else if (ent.kind === "weapon") {
          const w = W.WEAPONS[ent.weaponId];
          if (w && w.tier > getWeapon(state).tier) {
            state.weaponId = w.id;
            events.push({ type: "sfx", name: "chest_open" });
            events.push({ type: "fx_gear", x: ent.x, y: ent.y, color: w.color });
            events.push({ type: "toast", text: `⚔️ 装备神兵「${w.name}」！(${w.perk})`, tone: "gold" });
          } else if (w) {
            events.push({ type: "toast", text: `收存武器「${w.name}」`, tone: "info" });
          }
        } else if (ent.kind === "shield") {
          const s = W.SHIELDS[ent.shieldId];
          if (s && s.tier > getShield(state).tier) {
            state.shieldId = s.id;
            events.push({ type: "sfx", name: "chest_open" });
            events.push({ type: "fx_gear", x: ent.x, y: ent.y, color: s.color });
            events.push({ type: "toast", text: `🛡️ 装备护盾「${s.name}」！(${s.perk})`, tone: "gold" });
          } else if (s) {
            events.push({ type: "toast", text: `收存护盾「${s.name}」`, tone: "info" });
          }
        } else if (ent.kind === "scroll") {
          if (!state.pages.includes(ent.pageId)) state.pages.push(ent.pageId);
          const pg = W.CHRONICLE_PAGES.find((p) => p.id === ent.pageId);
          events.push({ type: "sfx", name: "scroll_found" });
          events.push({ type: "scroll", page: pg });
        }
      } else if (ent.type === "relic") {
        ent.removed = true;
        unlockRelic(state, ent.relicId, events);
        events.push({ type: "sfx", name: "chest_open" });
      } else if (ent.type === "chest") {
        if (!ent.opened) {
          ent.opened = true;
          ent.removed = true;
          applyReward(state, ent.reward, events);
          events.push({ type: "sfx", name: "chest_open" });
          if (ent.blessing && rollBlessingChoices(state, ent.id).length > 0) {
            events.push({ type: "blessing_prompt", seed: ent.id, title: `打开「${ent.name}」· 挑选星辉祝福` });
          }
        }
      } else if (ent.type === "core") {
        ent.removed = true;
        if (!state.cores.includes(ent.coreIndex)) {
          state.cores.push(ent.coreIndex);
          state.hero.hp += 80;
          state.hero.maxHp += 80;
          state.hero.sp = Math.min(state.hero.maxSp, state.hero.sp + 25);
        }
        events.push({ type: "sfx", name: "pickup_core" });
        events.push({ type: "toast", text: `取得「${ent.name}」(${state.cores.length}/5)！生命+80`, tone: "gold" });
        if (state.cores.length === 1) {
          events.push({ type: "toast", text: "✨ 解锁第 4 技能：棱镜震爆！", tone: "info" });
        }
        if (rollBlessingChoices(state, "core_" + ent.coreIndex).length > 0) {
          events.push({ type: "blessing_prompt", seed: "core_" + ent.coreIndex, title: `星核共鸣 · 挑选星辉祝福` });
        }
        if (ent.coreIndex === 1 && (!state.seenStories || !state.seenStories.moris_core1)) {
          if (!state.seenStories) state.seenStories = {};
          state.seenStories.moris_core1 = true;
          events.push({ type: "story_beat", storyId: "moris_core1" });
        }
      } else if (ent.type === "portal") {
        if (ent.requiresCore && state.cores.length < ent.requiresCore) {
          events.push({ type: "toast", text: `需要集齐 ${ent.requiresCore} 枚星辉晶核方可激活此星门！`, tone: "warn" });
        } else {
          events.push({ type: "portal_prompt", portal: ent });
        }
      } else if (ent.type === "warp") {
        const dest = mState.entities.find((o) => o.id === ent.pair);
        if (dest) {
          state.pos = { x: dest.x, y: dest.y };
          revealAround(mState, dest.x, dest.y, 4.6);
          events.push({ type: "sfx", name: "portal_warp" });
          events.push({ type: "toast", text: `跃迁至 ${dest.name}`, tone: "info" });
        }
      }
    }
  }

  function stepDirection(state, dx, dy) {
    const mState = getMapState(state);
    if (dx > 0 || dy < 0) state.facing = 1;
    else if (dx < 0 || dy > 0) state.facing = -1;

    const nx = state.pos.x + dx;
    const ny = state.pos.y + dy;
    const ch = getTile(mState, nx, ny);
    const events = [];

    // Cracked wall interaction
    if (ch === "%") {
      if (state.hero.chisels > 0) {
        pushUndo(state);
        state.hero.chisels--;
        setTile(mState, nx, ny, "P");
        events.push({ type: "sfx", name: "chisel_break" });
        events.push({ type: "toast", text: "破壁陶锤敲开了隐藏暗墙！", tone: "gold" });
        return { ok: true, moved: false, events };
      } else {
        events.push({ type: "toast", text: "发现裂纹暗墙！需要「破壁陶锤」才能敲开。", tone: "warn" });
        return { ok: false, moved: false, events };
      }
    }

    if (!isTileBaseWalkable(ch)) {
      return { ok: false, moved: false, events };
    }

    const ents = getEntitiesAt(mState, nx, ny);
    const blocker = ents.find(isBlockingEntity);
    if (blocker) {
      return interactEntity(state, blocker, dx, dy);
    }

    pushUndo(state);
    let destX = nx;
    let destY = ny;
    if (ch === "I") {
      const end = getSlideEndpoint(state, mState, nx, ny, dx, dy);
      destX = end.x;
      destY = end.y;
      events.push({ type: "sfx", name: "step_ice" });
    } else {
      const sfxMap = {
        cove: ch === "B" || ch === "b" ? "step_wood" : "step_grass",
        forest: ch === "B" || ch === "b" ? "step_wood" : "step_grass",
        oasis: ch === "B" || ch === "b" ? "step_wood" : "step_sand",
        kiln: "step_stone",
        glacier: "step_ice",
        spire: "step_stone",
      };
      events.push({ type: "sfx", name: sfxMap[mState.id] || "step_stone" });
    }

    state.pos = { x: destX, y: destY };
    revealAround(mState, destX, destY, 4.6);
    state.stats.steps++;
    checkAndTriggerPickups(state, mState, destX, destY, events);
    return { ok: true, moved: true, events };
  }

  function interactEntity(state, ent, pushDx = 0, pushDy = 0) {
    const mState = getMapState(state);
    const events = [];

    if (ent.type === "enemy") {
      events.push({ type: "battle_prompt", enemyEnt: ent });
      return { ok: true, moved: false, events };
    }

    if (ent.type === "npc") {
      events.push({ type: "npc_dialog", npcId: ent.id });
      events.push({ type: "sfx", name: "ui_tap" });
      return { ok: true, moved: false, events };
    }

    if (ent.type === "beacon") {
      if (!mState.beaconLit) {
        pushUndo(state);
        mState.beaconLit = true;
        mState.discovered = true;
        revealAround(mState, ent.x, ent.y, 6.5);
        state.hero.hp += 60;
        state.hero.maxHp += 60;
        state.hero.sp = Math.min(state.hero.maxSp, state.hero.sp + 20);
        events.push({ type: "sfx", name: "beacon_lit" });
        events.push({ type: "fx_beacon", x: ent.x, y: ent.y });
        events.push({ type: "toast", text: `点亮「${ent.name}」！照亮周围迷雾并解锁传送，生命+60，星能+20`, tone: "gold" });
      } else {
        events.push({ type: "toast", text: `「${ent.name}」正散发着温暖星光。可在底部「星海航图」快速传送。`, tone: "info" });
      }
      return { ok: true, moved: false, events };
    }

    if (ent.type === "brazier") {
      if (!ent.used) {
        pushUndo(state);
        ent.used = true;
        ent.removed = true;
        const hpHeal = mState.id === "cove" ? 70 : mState.id === "forest" ? 90 : mState.id === "oasis" ? 110 : mState.id === "kiln" ? 160 : mState.id === "glacier" ? 200 : 260;
        const spHeal = mState.id === "cove" ? 15 : mState.id === "forest" ? 20 : mState.id === "oasis" ? 25 : mState.id === "kiln" ? 25 : mState.id === "glacier" ? 30 : 40;
        applyReward(state, { hp: hpHeal, sp: spHeal }, events);
        events.push({ type: "sfx", name: "pickup_item" });
      }
      return { ok: true, moved: false, events };
    }

    if (ent.type === "altar") {
      events.push({ type: "altar_prompt", altarEnt: ent });
      events.push({ type: "sfx", name: "ui_tap" });
      return { ok: true, moved: false, events };
    }

    if (ent.type === "pact") {
      if (ent.used) {
        events.push({ type: "toast", text: "血契秘坛已经完成了献祭。", tone: "info" });
        return { ok: false, moved: false, events };
      }
      events.push({ type: "pact_prompt", pactEnt: ent });
      events.push({ type: "sfx", name: "ui_tap" });
      return { ok: true, moved: false, events };
    }

    if (ent.type === "shrine") {
      if (ent.used) {
        events.push({ type: "toast", text: "祈愿坛的星光已融入你的罗盘刃。", tone: "info" });
        return { ok: false, moved: false, events };
      }
      if (state.hero.dust < ent.cost) {
        events.push({ type: "toast", text: `需要 ${ent.cost} 星尘币进行祈愿（当前 ${state.hero.dust}）。`, tone: "warn" });
        return { ok: false, moved: false, events };
      }
      pushUndo(state);
      state.hero.dust -= ent.cost;
      ent.used = true;
      ent.removed = true;
      applyReward(state, { atk: ent.atk, def: ent.def }, events);
      events.push({ type: "sfx", name: "beacon_lit" });
      events.push({ type: "fx_shrine", x: ent.x, y: ent.y });
      return { ok: true, moved: false, events };
    }

    if (ent.type === "gate") {
      const kType = ent.keyType;
      const keyNames = { copper: "铜纹匙", azure: "海晶匙", solar: "星曜匙" };
      if ((state.hero.keys[kType] || 0) <= 0) {
        setPin(state, mState.id, ent.x, ent.y, "gate", `${ent.name}（需${keyNames[kType]}）`);
        events.push({ type: "toast", text: `缺少「${keyNames[kType]}」无法开启${ent.name}（已在雷达标钉）！`, tone: "warn" });
        return { ok: false, moved: false, events };
      }
      pushUndo(state);
      state.hero.keys[kType]--;
      state.hero.gatesOpened++;
      ent.removed = true;
      clearPin(state, mState.id, ent.x, ent.y);
      events.push({ type: "sfx", name: "unlock_gate" });
      events.push({ type: "fx_gate", x: ent.x, y: ent.y, keyType: kType });
      events.push({ type: "toast", text: `开启了 ${ent.name}`, tone: "info" });
      if (hasRelic(state, "craft_keyring") && state.hero.gatesOpened % 3 === 0) {
        state.hero.keys.copper++;
        events.push({ type: "toast", text: "巧匠钥匙环触发：返还 1 枚铜纹匙！", tone: "gold" });
      }
      if (hasBlessing(state, "key_master")) {
        state.hero.hp += 80;
        state.hero.maxHp = Math.max(state.hero.maxHp, state.hero.hp);
        events.push({ type: "toast", text: "万能巧匠触发：开门回复 +80 HP！", tone: "good" });
      }
      return { ok: true, moved: false, events };
    }

    if (ent.type === "boulder") {
      let dx = pushDx;
      let dy = pushDy;
      if (dx === 0 && dy === 0) {
        dx = ent.x - state.pos.x;
        dy = ent.y - state.pos.y;
      }
      if (Math.abs(dx) + Math.abs(dy) !== 1) {
        events.push({ type: "toast", text: "请站到琥珀石正旁侧再推动。", tone: "info" });
        return { ok: false, moved: false, events };
      }
      const bx = ent.x + dx;
      const by = ent.y + dy;
      if (!isCellWalkable(state, mState, bx, by)) {
        events.push({ type: "toast", text: "前方无法推动琥珀石。", tone: "warn" });
        return { ok: false, moved: false, events };
      }
      pushUndo(state);
      const oldX = ent.x;
      const oldY = ent.y;
      ent.x = bx;
      ent.y = by;
      events.push({ type: "sfx", name: "boulder_push" });
      events.push({ type: "fx_boulder", id: ent.id, fromX: oldX, fromY: oldY, toX: bx, toY: by });
      if (ent.platePos && bx === ent.platePos.x && by === ent.platePos.y) {
        mState.switchesUsed[ent.id] = true;
        for (const bt of ent.bridgeTiles || []) {
          setTile(mState, bt.x, bt.y, "B");
          events.push({ type: "fx_tile", x: bt.x, y: bt.y, kind: "bridge", delay: 220 });
        }
        events.push({ type: "sfx", name: "switch_click" });
        events.push({ type: "toast", text: "琥珀石压紧了苔藓机关！林溪树桥缓缓升起！", tone: "gold" });
      }
      return { ok: true, moved: false, events };
    }

    if (ent.type === "switch") {
      if (ent.action === "drain_cove_1" || ent.action === "drain_cove_2") {
        if (mState.switchesUsed[ent.id]) {
          events.push({ type: "toast", text: "该处浅滩海水已经排干。", tone: "info" });
          return { ok: true, moved: false, events };
        }
        pushUndo(state);
        mState.switchesUsed[ent.id] = true;
        ent.active = true;
        const targetChar = ent.action === "drain_cove_1" ? "s" : "S";
        const changed = [];
        for (let yy = 0; yy < mState.grid.length; yy++) {
          for (let xx = 0; xx < mState.grid[yy].length; xx++) {
            if (getTile(mState, xx, yy) === targetChar) {
              setTile(mState, xx, yy, "P");
              changed.push({ x: xx, y: yy });
            }
          }
        }
        revealAround(mState, ent.x, ent.y, 5.5);
        changed.forEach((c, idx) => events.push({ type: "fx_tile", x: c.x, y: c.y, kind: "drain", delay: idx * 70 }));
        if (changed.length) events.push({ type: "fx_glance", x: changed[Math.floor(changed.length / 2)].x, y: changed[Math.floor(changed.length / 2)].y });
        events.push({ type: "sfx", name: "water_drain" });
        events.push({ type: "toast", text: ent.desc || "潮汐闸阀开启！浅滩海水退去！", tone: "gold" });
      } else if (ent.action === "rotate_oasis") {
        pushUndo(state);
        mState.switchesUsed[ent.id] = true;
        mState.oasisBridgeMode = mState.oasisBridgeMode === "ew" ? "ns" : "ew";
        ent.active = mState.oasisBridgeMode === "ns";
        // Central Sundial Plaza: NS = (11,8),(11,9),(11,10); EW = (10,9),(11,9),(12,9)
        // North Canal: (10,3),(11,3),(12,3) EW vs (11,2),(11,3),(11,4) NS
        if (mState.oasisBridgeMode === "ns") {
          setTile(mState, 11, 8, "B"); setTile(mState, 11, 9, "B"); setTile(mState, 11, 10, "B");
          setTile(mState, 10, 9, "~"); setTile(mState, 12, 9, "~");
          setTile(mState, 11, 1, "B"); setTile(mState, 11, 3, "B"); setTile(mState, 11, 5, "B");
          setTile(mState, 10, 3, "~"); setTile(mState, 12, 3, "~");
          events.push({ type: "toast", text: "日晷木桥转向「南北连通」！", tone: "gold" });
        } else {
          setTile(mState, 11, 8, "~"); setTile(mState, 11, 10, "~");
          setTile(mState, 10, 9, "b"); setTile(mState, 11, 9, "b"); setTile(mState, 12, 9, "b");
          setTile(mState, 11, 1, "~"); setTile(mState, 11, 5, "~");
          setTile(mState, 10, 3, "b"); setTile(mState, 11, 3, "b"); setTile(mState, 12, 3, "b");
          events.push({ type: "toast", text: "日晷木桥转向「东西连通」！", tone: "gold" });
        }
        events.push({ type: "sfx", name: "switch_click" });
        events.push({ type: "fx_glance", x: 11, y: 9 });
        events.push({ type: "fx_tile", x: 11, y: 9, kind: "bridge", delay: 60 });
      } else if (ent.action === "cool_w" || ent.action === "cool_e" || ent.action === "cool_n") {
        if (mState.switchesUsed[ent.id]) {
          events.push({ type: "toast", text: "该处岩浆已经凝结通行。", tone: "info" });
          return { ok: true, moved: false, events };
        }
        pushUndo(state);
        mState.switchesUsed[ent.id] = true;
        ent.active = true;
        const targetChar = ent.action === "cool_w" ? "m" : ent.action === "cool_e" ? "M" : "n";
        const changed = [];
        for (let yy = 0; yy < mState.grid.length; yy++) {
          for (let xx = 0; xx < mState.grid[yy].length; xx++) {
            if (getTile(mState, xx, yy) === targetChar) {
              setTile(mState, xx, yy, "P");
              changed.push({ x: xx, y: yy });
            }
          }
        }
        changed.forEach((c, idx) => events.push({ type: "fx_tile", x: c.x, y: c.y, kind: "cool", delay: idx * 80 }));
        if (changed.length) events.push({ type: "fx_glance", x: changed[0].x, y: changed[0].y });
        events.push({ type: "sfx", name: "magma_cool" });
        events.push({ type: "toast", text: ent.desc || "冷却阀开启，熔岩凝结为黑曜石桥！", tone: "gold" });
      }
      return { ok: true, moved: false, events };
    }

    if (ent.type === "prism") {
      if (mState.switchesUsed[ent.id]) {
        events.push({ type: "toast", text: "这座极光棱镜已激活。", tone: "info" });
        return { ok: true, moved: false, events };
      }
      pushUndo(state);
      mState.switchesUsed[ent.id] = true;
      mState.prismFired = true;
      ent.active = true;
      for (const tg of ent.targets || []) {
        const cur = getTile(mState, tg.x, tg.y);
        if (cur === "f" || cur === "F") {
          setTile(mState, tg.x, tg.y, "P");
          events.push({ type: "fx_tile", x: tg.x, y: tg.y, kind: "melt", delay: 220 });
        }
      }
      if (ent.targets && ent.targets.length) {
        events.push({ type: "fx_beam", fromX: ent.x, fromY: ent.y, toX: ent.targets[0].x, toY: ent.targets[0].y });
        events.push({ type: "fx_glance", x: ent.targets[0].x, y: ent.targets[0].y });
      }
      events.push({ type: "sfx", name: "prism_beam" });
      events.push({ type: "toast", text: ent.desc || "极光折射！冰晶壁垒缓缓融化！", tone: "gold" });
      return { ok: true, moved: false, events };
    }

    return { ok: false, moved: false, events };
  }

  function executeBattle(state, enemyEnt, skillId = null) {
    const enemy = W.ENEMIES[enemyEnt.enemyId];
    const sim = simulateBattle(state, enemy, skillId);
    if (!sim || !sim.canWin) {
      return { ok: false, reason: sim ? sim.reason : "无效目标" };
    }
    pushUndo(state);
    state.hero.hp = Math.max(1, state.hero.hp - sim.hpLost + sim.hpGain);
    state.hero.maxHp = Math.max(state.hero.maxHp, state.hero.hp);
    state.hero.sp = Math.min(state.hero.maxSp, Math.max(0, state.hero.sp - sim.spCost + sim.spGain));
    if (hasBlessing(state, "sp_surge") && state.hero.sp < 25) {
      state.hero.sp = 25;
    }
    state.hero.dust += sim.dustGain;
    state.combo = Math.min(6, (state.combo || 0) + 1);
    state.stats.battles++;
    state.stats.damageTaken += sim.hpLost;
    if (skillId) state.stats.skillsUsed++;

    const mState = getMapState(state);
    const targetEnt = mState.entities.find((e) => e.id === enemyEnt.id);
    if (targetEnt) {
      targetEnt.removed = true;
      clearPin(state, mState.id, targetEnt.x, targetEnt.y);
    }

    const events = [{ type: "sfx", name: "enemy_down" }];
    if (enemyEnt.enemyId === "moris") {
      state.flags.morisDefeated = true;
      if (hasRelic(state, "chronicle_seal")) {
        setTile(mState, 10, 3, "Z");
        revealAround(mState, 10, 2, 4.5);
        events.push({ type: "toast", text: "星历共鸣印闪耀！通往「永恒星象仪」的金光星桥展开了！", tone: "gold" });
      } else {
        state.flags.endingShown = "normal";
        events.push({ type: "ending", kind: "normal" });
      }
    } else if (enemyEnt.enemyId === "orrery") {
      state.flags.orreryDefeated = true;
      state.flags.endingShown = "true";
      events.push({ type: "ending", kind: "true" });
    }
    return { ok: true, sim, events };
  }

  function getAltarOffer(state, tier = 1) {
    const uses = state.altarUses || 0;
    const cost = 40 + uses * 35;
    const t = Math.max(1, Math.min(6, tier || 1));
    return {
      cost,
      uses,
      tier: t,
      atkGain: 2 + Math.floor(t / 2),
      defGain: 2 + Math.floor(t / 2),
      hpGain: 140 + t * 55,
    };
  }

  function buyAltarUpgrade(state, tier, kind) {
    const offer = getAltarOffer(state, tier);
    const events = [];
    if (state.hero.dust < offer.cost) {
      events.push({ type: "toast", text: `星尘不足！本次祈愿需要 ${offer.cost} 星尘（当前 ${state.hero.dust}）。`, tone: "warn" });
      return { ok: false, events };
    }
    pushUndo(state);
    state.hero.dust -= offer.cost;
    state.altarUses = (state.altarUses || 0) + 1;
    if (kind === "atk") {
      applyReward(state, { atk: offer.atkGain }, events);
    } else if (kind === "def") {
      applyReward(state, { def: offer.defGain }, events);
    } else {
      applyReward(state, { hp: offer.hpGain }, events);
    }
    events.push({ type: "sfx", name: "beacon_lit" });
    return { ok: true, offer, events };
  }

  function acceptBloodPact(state, pactEnt) {
    const events = [];
    if (!pactEnt || pactEnt.used || pactEnt.removed) {
      return { ok: false, events };
    }
    const cost = pactEnt.hpCost || 100;
    if (state.hero.hp <= cost) {
      events.push({ type: "toast", text: `生命不足！献祭需要高于 ${cost} HP（当前 ${state.hero.hp} HP）。`, tone: "warn" });
      return { ok: false, events };
    }
    pushUndo(state);
    state.hero.hp -= cost;
    pactEnt.used = true;
    pactEnt.removed = true;
    events.push({ type: "sfx", name: "nova" });
    events.push({ type: "toast", text: `献祭 ${cost} 生命，完成了「${pactEnt.name}」！`, tone: "gold" });
    const rw = { ...(pactEnt.reward || {}) };
    const wantBlessing = !!rw.blessing;
    delete rw.blessing;
    applyReward(state, rw, events);
    if (wantBlessing && rollBlessingChoices(state, pactEnt.id).length > 0) {
      events.push({ type: "blessing_prompt", seed: pactEnt.id, title: `${pactEnt.name} · 血契星辉祝福` });
    }
    return { ok: true, events };
  }

  function rollBlessingChoices(state, seedStr = "bless") {
    if (!W.BLESSINGS) return [];
    const owned = new Set(state.blessings || []);
    const pool = Object.values(W.BLESSINGS).filter((b) => !owned.has(b.id));
    if (pool.length <= 3) return pool;
    const hStr = fnv1a(`${seedStr}_${owned.size}_${state.mapId}`);
    let seed = parseInt(hStr, 16) >>> 0;
    const copy = pool.slice();
    const picks = [];
    for (let i = 0; i < 3 && copy.length > 0; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const idx = seed % copy.length;
      picks.push(copy.splice(idx, 1)[0]);
    }
    return picks;
  }

  function applyBlessing(state, blessingId) {
    const b = W.BLESSINGS && W.BLESSINGS[blessingId];
    const events = [];
    if (!b) return { ok: false, events };
    if (!state.blessings) state.blessings = [];
    if (state.blessings.includes(blessingId)) return { ok: false, events };
    pushUndo(state);
    state.blessings.push(blessingId);
    events.push({ type: "sfx", name: "pickup_core" });
    events.push({ type: "toast", text: `✨ 获得星辉祝福「${b.icon} ${b.name}」！`, tone: "gold" });
    if (blessingId === "key_master") {
      applyReward(state, { key_copper: 1, key_azure: 1, chisel: 1 }, events);
    } else if (blessingId === "sp_surge" && state.hero.sp < 25) {
      state.hero.sp = 25;
    }
    return { ok: true, blessing: b, events };
  }

  function checkTravelStory(state, targetMapId) {
    if (!state.seenStories) state.seenStories = {};
    if (targetMapId === "oasis" && !state.seenStories.moris_oasis) {
      state.seenStories.moris_oasis = true;
      return "moris_oasis";
    }
    if (targetMapId === "spire" && !state.seenStories.moris_spire) {
      state.seenStories.moris_spire = true;
      return "moris_spire";
    }
    return null;
  }

  function travelToMap(state, targetMapId, targetPos = null) {
    const mDef = W.MAPS.find((m) => m.id === targetMapId);
    if (!mDef) return false;
    pushUndo(state);
    state.mapId = targetMapId;
    state.maps[targetMapId].discovered = true;
    state.pos = deepClone(targetPos || mDef.start);
    revealAround(state.maps[targetMapId], state.pos.x, state.pos.y, 4.6);
    return true;
  }

  // --- Save / Load / Export / Import ---
  function serializeState(state) {
    const copy = deepClone(state);
    copy.savedAt = Date.now();
    // Keep up to 40 undo steps in persistent saves to keep size compact and crisp
    if (copy.undoStack && copy.undoStack.length > 40) {
      copy.undoStack = copy.undoStack.slice(-40);
    }
    return copy;
  }

  function saveToSlot(state, slotName = "auto") {
    try {
      const payload = serializeState(state);
      localStorage.setItem(SAVE_PREFIX + slotName, JSON.stringify(payload));
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadFromSlot(slotName = "auto") {
    try {
      const raw = localStorage.getItem(SAVE_PREFIX + slotName);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return validateAndHydrateState(parsed);
    } catch (e) {
      return null;
    }
  }

  function deleteSlot(slotName) {
    try {
      localStorage.removeItem(SAVE_PREFIX + slotName);
    } catch (e) {}
  }

  function listSlots() {
    const names = ["auto", "slot_1", "slot_2", "slot_3"];
    return names.map((id) => {
      const st = loadFromSlot(id);
      if (!st) return { id, empty: true };
      const mDef = W.MAPS.find((m) => m.id === st.mapId);
      const eff = getEffectiveStats(st);
      return {
        id,
        empty: false,
        mapName: mDef ? mDef.name : st.mapId,
        difficulty: st.difficulty || "casual",
        hp: st.hero.hp,
        atk: eff.atk,
        def: eff.def,
        weaponName: getWeapon(st).name,
        blessings: (st.blessings || []).length,
        cores: st.cores.length,
        pages: st.pages.length,
        savedAt: st.savedAt || 0,
      };
    });
  }

  function exportSaveJson(state) {
    const payload = serializeState(state);
    const body = JSON.stringify(payload);
    return JSON.stringify({ format: "LUMINA_SAVE_V1", checksum: fnv1a(body), data: payload }, null, 2);
  }

  function exportSaveCode(state) {
    const payload = serializeState(state);
    const body = JSON.stringify(payload);
    const sum = fnv1a(body);
    return "LUM1:" + sum + ":" + utf8ToB64(body);
  }

  function validateAndHydrateState(obj) {
    if (!obj || typeof obj !== "object") return null;
    if (obj.version !== 3 || !obj.hero || !obj.maps || !obj.mapId) return null;
    if (!W.MAPS.some((m) => m.id === obj.mapId)) return null;
    if (typeof obj.hero.hp !== "number" || obj.hero.hp <= 0) return null;
    if (!Array.isArray(obj.undoStack)) obj.undoStack = [];
    if (!Array.isArray(obj.cores)) obj.cores = [];
    if (!Array.isArray(obj.pages)) obj.pages = [];
    if (!Array.isArray(obj.unlockedRelics)) obj.unlockedRelics = [];
    if (!Array.isArray(obj.equippedRelics)) obj.equippedRelics = [];
    if (!Array.isArray(obj.blessings)) obj.blessings = [];
    if (!obj.weaponId) obj.weaponId = "w0";
    if (!obj.shieldId) obj.shieldId = "s0";
    if (typeof obj.combo !== "number") obj.combo = 0;
    if (typeof obj.altarUses !== "number") obj.altarUses = 0;
    if (!obj.seenStories || typeof obj.seenStories !== "object") obj.seenStories = {};
    if (!obj.difficulty) obj.difficulty = "casual";
    if (!obj.pins || typeof obj.pins !== "object") obj.pins = {};
    return obj;
  }

  function importSaveString(text) {
    const trimmed = (text || "").trim();
    if (!trimmed) return { ok: false, error: "存档内容为空" };
    try {
      if (trimmed.startsWith("LUM1:")) {
        const parts = trimmed.split(":");
        if (parts.length !== 3) return { ok: false, error: "存档码格式无效" };
        const [, sum, b64] = parts;
        const body = b64ToUtf8(b64);
        if (fnv1a(body) !== sum) return { ok: false, error: "存档码校验失败，可能已被截断或篡改" };
        const parsed = validateAndHydrateState(JSON.parse(body));
        if (!parsed) return { ok: false, error: "存档数据结构不完整" };
        return { ok: true, state: parsed };
      } else {
        const parsedJson = JSON.parse(trimmed);
        if (parsedJson.format === "LUMINA_SAVE_V1" && parsedJson.data) {
          const body = JSON.stringify(parsedJson.data);
          if (parsedJson.checksum && fnv1a(body) !== parsedJson.checksum) {
            return { ok: false, error: "JSON 存档校验和错误" };
          }
          const st = validateAndHydrateState(parsedJson.data);
          return st ? { ok: true, state: st } : { ok: false, error: "存档数据损坏" };
        }
        const st = validateAndHydrateState(parsedJson);
        return st ? { ok: true, state: st } : { ok: false, error: "不支持的存档格式" };
      }
    } catch (e) {
      return { ok: false, error: "解析失败：" + e.message };
    }
  }

  root.LuminaEngine = {
    createNewState,
    deepClone,
    hasRelic,
    hasBlessing,
    getWeapon,
    getShield,
    getEffectiveStats,
    getBossWeakenInfo,
    getScaledEnemy,
    getSkillCost,
    simulateBattle,
    findAtkBreakpoint,
    getAltarOffer,
    buyAltarUpgrade,
    acceptBloodPact,
    rollBlessingChoices,
    applyBlessing,
    checkTravelStory,
    setPin,
    clearPin,
    hasPin,
    togglePin,
    getCompassTarget,
    getMapState,
    getTile,
    setTile,
    getEntitiesAt,
    isTileBaseWalkable,
    isBlockingEntity,
    isCellWalkable,
    isExplored,
    getVisibility,
    revealAround,
    findPath,
    findSmoothPath,
    moveContinuous,
    crackWallAt,
    pushUndo,
    popUndo,
    applyReward,
    stepDirection,
    interactEntity,
    executeBattle,
    travelToMap,
    saveToSlot,
    loadFromSlot,
    deleteSlot,
    listSlots,
    exportSaveJson,
    exportSaveCode,
    importSaveString,
  };
})(typeof window !== "undefined" ? window : globalThis);
