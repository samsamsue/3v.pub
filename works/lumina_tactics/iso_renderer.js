/**
 * iso_renderer.js — Pure 2D HTML5 Canvas Seamless Clay Diorama & Choreography Renderer
 * ZERO Three.js / WebGL.
 * Features:
 *  - Seamless pre-baked organic clay island PNGs (zero chessboard seams!)
 *  - Organic smooth radial Lantern Fog of War (zero square diamond edges!)
 *  - Organic sculpted clay boulder obstacles & dynamic puzzle overlays with transition animations
 *  - Full multi-round battle choreography (dual HP bars, spell VFX, lunges, flashes, flying loot)
 *  - Juicy world trigger animations (key-fly gate unlock, chisel rock debris, camera glance, prism beams)
 */
(function (root) {
  "use strict";

  const W = root.LUMINA_WORLD;
  const E = root.LuminaEngine;
  const SPRITES = root.LUMINA_SPRITES;
  const MAPS_ART = root.LUMINA_MAPS_ART || {};

  const TILE_W = 128;
  const TILE_H = 64;
  const HALF_W = TILE_W / 2;
  const HALF_H = TILE_H / 2;

  const BIOME_GLOW = {
    cove: "rgba(71, 212, 222, 0.14)",
    forest: "rgba(105, 219, 124, 0.14)",
    oasis: "rgba(255, 192, 72, 0.15)",
    kiln: "rgba(255, 118, 40, 0.17)",
    glacier: "rgba(110, 224, 255, 0.16)",
    spire: "rgba(165, 130, 255, 0.18)",
  };

  const BIOME_PARTICLE_COLORS = {
    cove: ["#9ef7ff", "#ffe98a"],
    forest: ["#a8f59b", "#ffd770"],
    oasis: ["#ffe29a", "#7bf0e3"],
    kiln: ["#ff8a3d", "#ffd166"],
    glacier: ["#e8fbff", "#a5e8ff"],
    spire: ["#e2c7ff", "#ffe48f"],
  };

  class IsoRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.images = new Map();
      this.loadedCount = 0;
      this.totalCount = 0;
      this.ready = false;

      // Camera state
      this.zoom = window.innerWidth <= 640 ? 0.86 : 1.12;
      this.followHero = true;
      this.camIsoX = 0;
      this.camIsoY = 0;
      this.panX = 0;
      this.panY = 0;
      this.shakeMag = 0;
      this.glance = null; // { isoX, isoY, start, holdUntil, end }

      this.hoverCell = null;
      this.previewPoints = null;
      this.showBadges = true;
      this.showCompass = true;
      this.battleZoomBoost = 0;
      this.onSkillCutin = null;
      this.blitzAnims = []; // { x, y, born, life }

      // Hero & Pip visual state
      this.heroVis = { x: 2, y: 18, hop: 0, running: false };
      this.pipVis = { x: 1.4, y: 18.4 };
      this.heroAnim = "idle";
      this.heroAnimUntil = 0;
      this.targetEnemyId = null;

      // Active choreography & world FX
      this.battleAnim = null;
      this.battleSpeed = 1;
      this.gateAnims = [];     // { x, y, keyType, born, life }
      this.crackAnims = [];    // { x, y, born, life }
      this.flyingItems = [];   // { sprite, fromX, fromY, toHero, toX, toY, born, life, arc }
      this.boulderAnims = {};  // id -> { fromX, fromY, toX, toY, born, life }
      this.tileAnims = new Map(); // "x,y" -> { kind, born, life }
      this.beams = [];         // { fromX, fromY, toX, toY, born, life }
      this.lightWaves = [];    // { x, y, color, born, life }
      this.debris = [];        // { gx, gy, vx, vy, vz, z, color, r, born, life }
      this.popups = [];
      this.bursts = [];
      this.dustPuffs = [];
      this.lastDustTime = 0;

      this.ambient = [];
      this.initAmbient(44);
      this.dotPattern = null;

      // Offscreen organic circular fog canvas
      this.fogCanvas = document.createElement("canvas");
      this.fogCanvas.width = 320;
      this.fogCanvas.height = 200;
      this.fogCtx = this.fogCanvas.getContext("2d");
    }

    initAmbient(n) {
      this.ambient = [];
      for (let i = 0; i < n; i++) {
        this.ambient.push({
          u: Math.random(),
          v: Math.random(),
          r: 1.3 + Math.random() * 2.2,
          sp: 0.4 + Math.random() * 0.9,
          ph: Math.random() * Math.PI * 2,
        });
      }
    }

    preloadAll(onProgress) {
      const urls = new Set();
      for (const k of Object.keys(SPRITES)) {
        urls.add(SPRITES[k].src);
      }
      for (const mid of Object.keys(MAPS_ART)) {
        urls.add(MAPS_ART[mid].src);
      }
      const biomes = ["cove", "forest", "oasis", "kiln", "glacier", "spire"];
      for (const b of biomes) {
        urls.add(`../assets/lumina_tactics/maps/overlays/${b}_rock.png`);
        urls.add(`../assets/lumina_tactics/maps/overlays/${b}_rock_cracked.png`);
      }
      [
        "patch_sand.png",
        "patch_obsidian.png",
        "patch_melted_ice.png",
        "patch_gold_bridge.png",
        "patch_bridge_ns.png",
        "patch_bridge_ew.png",
        "patch_plate_off.png",
        "patch_plate_on.png",
      ].forEach((p) => urls.add(`../assets/lumina_tactics/maps/overlays/${p}`));

      this.totalCount = urls.size;
      this.loadedCount = 0;
      const promises = [];

      for (const src of urls) {
        promises.push(
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              this.images.set(src, img);
              this.loadedCount++;
              if (onProgress) onProgress(this.loadedCount, this.totalCount);
              resolve();
            };
            img.onerror = () => {
              this.loadedCount++;
              if (onProgress) onProgress(this.loadedCount, this.totalCount);
              resolve();
            };
            img.src = src;
          })
        );
      }
      return Promise.all(promises).then(() => {
        this.ready = true;
      });
    }

    getImg(src) {
      return this.images.get(src) || null;
    }

    fitToScreen() {
      const vw = this.canvas.clientWidth || window.innerWidth;
      this.zoom = vw <= 640 ? 0.86 : 1.12;
      this.centerOnHero();
    }

    centerOnHero() {
      this.followHero = true;
      this.panX = 0;
      this.panY = 0;
      this.camIsoX = (this.heroVis.x - this.heroVis.y) * HALF_W;
      this.camIsoY = (this.heroVis.x + this.heroVis.y) * HALF_H;
    }

    syncHeroImmediate(pos) {
      this.heroVis.x = pos.x;
      this.heroVis.y = pos.y;
      this.pipVis.x = pos.x - 0.55;
      this.pipVis.y = pos.y + 0.35;
      this.camIsoX = (pos.x - pos.y) * HALF_W;
      this.camIsoY = (pos.x + pos.y) * HALF_H;
      this.followHero = true;
      this.panX = 0;
      this.panY = 0;
    }

    triggerHeroAnim(kind, durationMs = 450) {
      this.heroAnim = kind;
      this.heroAnimUntil = performance.now() + durationMs;
    }

    addPopup(gx, gy, text, color = "#ffd43b") {
      this.popups.push({ gx, gy, text, color, born: performance.now(), life: 1100 });
    }

    addBurst(gx, gy, color = "#5ce1e6", count = 14) {
      const now = performance.now();
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 28 + Math.random() * 62;
        this.bursts.push({
          gx,
          gy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 26,
          color,
          r: 2.5 + Math.random() * 3.2,
          born: now,
          life: 520 + Math.random() * 240,
        });
      }
    }

    addDebris(gx, gy, color = "#8899aa", count = 12) {
      const now = performance.now();
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 30 + Math.random() * 75;
        this.debris.push({
          gx,
          gy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.55 - 35,
          color,
          r: 3.5 + Math.random() * 4.5,
          born: now,
          life: 480 + Math.random() * 180,
        });
      }
    }

    addDustPuff(gx, gy) {
      const now = performance.now();
      if (now - this.lastDustTime < 110) return;
      this.lastDustTime = now;
      this.dustPuffs.push({
        gx: gx + (Math.random() - 0.5) * 0.18,
        gy: gy + (Math.random() - 0.5) * 0.18,
        r: 4 + Math.random() * 3,
        born: now,
        life: 360,
      });
    }

    // --- World Trigger Animations ---
    addGateUnlockFx(x, y, keyType) {
      const now = performance.now();
      this.gateAnims.push({ x, y, keyType, born: now, life: 520 });
      this.flyingItems.push({
        sprite: `item_key_${keyType}`,
        fromX: this.heroVis.x,
        fromY: this.heroVis.y,
        toX: x,
        toY: y,
        toHero: false,
        born: now,
        life: 280,
        arc: 28,
      });
      setTimeout(() => {
        this.addBurst(x, y, "#ffd43b", 16);
      }, 240);
    }

    addCrackWallFx(x, y) {
      const now = performance.now();
      this.crackAnims.push({ x, y, born: now, life: 480 });
      this.flyingItems.push({
        sprite: "item_chisel",
        fromX: this.heroVis.x,
        fromY: this.heroVis.y,
        toX: x,
        toY: y,
        toHero: false,
        born: now,
        life: 240,
        arc: 34,
      });
      setTimeout(() => {
        this.shakeMag = Math.max(this.shakeMag, 8);
        this.addDebris(x, y, "#8a9aa8", 14);
        this.addBurst(x, y, "#ffd43b", 12);
      }, 200);
    }

    addPickupFx(ent) {
      const now = performance.now();
      const mapK = {
        potion: "item_potion",
        gem_atk: "item_gem_atk",
        gem_def: "item_gem_def",
        weapon: "item_gem_atk",
        shield: "item_gem_def",
        key_copper: "item_key_copper",
        key_azure: "item_key_azure",
        key_solar: "item_key_solar",
        chisel: "item_chisel",
        scroll: "item_scroll",
        shard: "item_shard",
      };
      const sp = ent.type === "core" ? "item_core" : ent.type === "relic" ? "item_relic" : ent.type === "chest" ? "prop_chest" : mapK[ent.kind];
      if (sp) {
        this.flyingItems.push({
          sprite: sp,
          fromX: ent.x,
          fromY: ent.y,
          toHero: true,
          born: now,
          life: ent.type === "core" ? 680 : 380,
          arc: ent.type === "core" ? 56 : 36,
        });
      }
      if (ent.type === "chest") {
        this.addBurst(ent.x, ent.y, "#ffd43b", 22);
      } else if (ent.type === "core") {
        this.lightWaves.push({ x: ent.x, y: ent.y, color: "#ffd43b", born: now, life: 950 });
        this.addBurst(ent.x, ent.y, "#5ce1e6", 26);
      } else {
        this.addBurst(ent.x, ent.y, "#a5f3fc", 10);
      }
    }

    addBoulderAnim(id, fromX, fromY, toX, toY) {
      this.boulderAnims[id] = { fromX, fromY, toX, toY, born: performance.now(), life: 260 };
      this.addDustPuff(toX, toY);
    }

    addTileAnim(x, y, kind, delay = 0) {
      this.tileAnims.set(`${x},${y}`, { kind, born: performance.now() + delay, life: 420 });
    }

    addGearFx(x, y, color = "#ffd43b") {
      const now = performance.now();
      this.lightWaves.push({ x, y, color, born: now, life: 920 });
      this.shakeMag = Math.max(this.shakeMag, 6);
      this.addBurst(x, y, color, 28);
      this.addPopup(x, y, "神兵觉醒! ✨", color);
    }

    addBeamFx(fromX, fromY, toX, toY) {
      this.beams.push({ fromX, fromY, toX, toY, born: performance.now(), life: 720 });
    }

    addBeaconWave(x, y) {
      const now = performance.now();
      this.lightWaves.push({ x, y, color: "#ffe066", born: now, life: 1050 });
      this.addBurst(x, y, "#ffd43b", 24);
    }

    addGlanceTo(gx, gy) {
      const now = performance.now();
      this.glance = {
        isoX: (gx - gy) * HALF_W,
        isoY: (gx + gy) * HALF_H,
        born: now,
        holdUntil: now + 780,
        end: now + 1150,
      };
    }

    addBlitzFx(enemyEnt, sim) {
      const now = performance.now();
      this.triggerHeroAnim("attack", 280);
      this.shakeMag = Math.max(this.shakeMag, 4);
      this.blitzAnims.push({ x: enemyEnt.x, y: enemyEnt.y, born: now, life: 340 });
      this.addBurst(enemyEnt.x, enemyEnt.y, "#69db7c", 16);
      this.addPopup(enemyEnt.x, enemyEnt.y, `⚡ 速杀! +${sim.dustGain}尘`, "#69db7c");
      for (let i = 0; i < 4; i++) {
        this.flyingItems.push({
          sprite: i % 2 === 0 ? "item_shard" : "item_gem_atk",
          fromX: enemyEnt.x + (Math.random() - 0.5) * 0.35,
          fromY: enemyEnt.y + (Math.random() - 0.5) * 0.35,
          toHero: true,
          born: now + i * 35,
          life: 320,
          arc: 22 + Math.random() * 14,
          scaleOverride: 0.42,
        });
      }
    }

    getEnemyAttackStyle(enemyId) {
      if (["shell", "jelly", "coral"].includes(enemyId)) return "lightning";
      if (["spore", "beetle", "heartwood"].includes(enemyId)) return "spore";
      if (["djinn", "scarab", "griffin"].includes(enemyId)) return "sand";
      if (["newt", "obsidian", "kiln"].includes(enemyId)) return "fireball";
      if (["owl", "stag"].includes(enemyId)) return "frost";
      return "astral";
    }

    // --- Choreographed Multi-Round Battle Animation ---
    startBattleAnim(enemyEnt, sim, skillId, onComplete, stateRef = null) {
      const now = performance.now();
      const enemy = stateRef ? E.getScaledEnemy(stateRef, enemyEnt.enemyId) : W.ENEMIES[enemyEnt.enemyId];
      const timeline = sim.timeline && sim.timeline.length ? sim.timeline : [{ actor: "hero", kind: "victory", enemyHp: 0, heroLost: sim.hpLost }];
      this.battleAnim = {
        enemyEnt,
        enemy,
        sim,
        skillId,
        timeline,
        beatIdx: 0,
        beatStart: now,
        beatDur: 245,
        enemyHpVis: enemy.hp,
        enemyHpTrail: enemy.hp,
        heroLostVis: 0,
        heroHitFlash: 0,
        enemyHitFlash: 0,
        heroLunge: 0,
        enemyLunge: 0,
        wardActive: skillId === "ward",
        stunActive: false,
        activeVfx: null,
        onComplete,
        finished: false,
      };
      this.triggerBeatEffects(timeline[0]);
    }

    skipBattleAnim() {
      if (!this.battleAnim || this.battleAnim.finished) return;
      this.finishBattleAnim();
    }

    finishBattleAnim() {
      const ba = this.battleAnim;
      if (!ba || ba.finished) return;
      ba.finished = true;
      const cb = ba.onComplete;
      // Spawn flying reward orbs from defeated enemy!
      const now = performance.now();
      for (let i = 0; i < 6; i++) {
        this.flyingItems.push({
          sprite: i % 2 === 0 ? "item_shard" : "item_gem_atk",
          fromX: ba.enemyEnt.x + (Math.random() - 0.5) * 0.4,
          fromY: ba.enemyEnt.y + (Math.random() - 0.5) * 0.4,
          toHero: true,
          born: now + i * 45,
          life: 360,
          arc: 24 + Math.random() * 18,
          scaleOverride: 0.45,
        });
      }
      this.battleAnim = null;
      if (cb) cb();
    }

    triggerBeatEffects(beat) {
      const ba = this.battleAnim;
      if (!ba || !beat) return;
      const now = performance.now();
      const ex = ba.enemyEnt.x;
      const ey = ba.enemyEnt.y;
      const hx = this.heroVis.x;
      const hy = this.heroVis.y;

      if (beat.kind === "skill_cast") {
        const sk = W.SKILLS[beat.skillId];
        this.triggerHeroAnim("skill", 420);
        this.battleZoomBoost = 0.12;
        if (this.onSkillCutin) this.onSkillCutin(sk);
        if (window.LuminaAudio) window.LuminaAudio.playSfx(sk.sfx);
        ba.activeVfx = { kind: beat.skillId, color: sk.color, born: now, life: 450 };
        this.addPopup(hx, hy, sk.name + "!", sk.color);
        this.lightWaves.push({ x: hx, y: hy, color: sk.color, born: now, life: 560 });
      } else if (beat.kind === "hero_hit" || beat.kind === "skill_hit") {
        this.triggerHeroAnim("attack", 240);
        ba.heroLunge = 1.0;
        ba.enemyHitFlash = now + 150;
        this.shakeMag = Math.max(this.shakeMag, beat.kind === "skill_hit" ? 6 : 3.5);
        if (window.LuminaAudio) window.LuminaAudio.playSfx("slash");
        ba.activeVfx = { kind: "slash", color: beat.kind === "skill_hit" ? "#69db7c" : "#9ef7ff", born: now, life: 220 };
        this.addBurst(ex, ey, beat.kind === "skill_hit" ? "#69db7c" : "#9ef7ff", 10);
        this.addPopup(ex, ey, `-${beat.dmg}`, beat.kind === "skill_hit" ? "#69db7c" : "#ffe066");
        ba.enemyHpVis = beat.enemyHp;
      } else if (beat.kind === "enemy_hit") {
        const atkStyle = this.getEnemyAttackStyle(ba.enemyEnt.enemyId);
        ba.enemyLunge = 1.0;
        ba.heroHitFlash = now + 150;
        this.shakeMag = Math.max(this.shakeMag, 4.5);
        if (window.LuminaAudio) window.LuminaAudio.playSfx("hit");
        const styleCol = { lightning: "#66e8ff", spore: "#69db7c", sand: "#ffd43b", fireball: "#ff7b29", frost: "#99e9ff", astral: "#c084fc" }[atkStyle] || "#ff7b54";
        ba.activeVfx = { kind: `mob_${atkStyle}`, color: styleCol, born: now, life: 240 };
        this.addBurst(hx, hy, styleCol, 10);
        this.addPopup(hx, hy, beat.dmg > 0 ? `-${beat.dmg}` : "MISS", "#ff8787");
        ba.heroLostVis = beat.heroLost;
        if (beat.heal > 0) {
          ba.enemyHpVis = beat.enemyHp;
          this.addPopup(ex, ey, `汲魂 +${beat.heal}`, "#69db7c");
        }
      } else if (beat.kind === "ward_block") {
        ba.enemyLunge = 0.7;
        if (window.LuminaAudio) window.LuminaAudio.playSfx("ward");
        ba.activeVfx = { kind: "ward_ring", color: "#74c0fc", born: now, life: 260 };
        this.addPopup(hx, hy, "壁垒格挡!", "#74c0fc");
      } else if (beat.kind === "thorns" || beat.kind === "burn") {
        ba.heroHitFlash = now + 120;
        ba.heroLostVis = beat.heroLost;
        this.addPopup(hx, hy, `${beat.tag} -${beat.dmg}`, "#ffa94d");
      } else if (beat.kind === "reflect") {
        ba.enemyHitFlash = now + 120;
        ba.enemyHpVis = beat.enemyHp;
        this.addPopup(ex, ey, `反击 -${beat.dmg}`, "#ffd43b");
      } else if (beat.kind === "stun") {
        ba.stunActive = true;
        this.addPopup(ex, ey, "眩晕!", "#ffd43b");
      } else if (beat.kind === "heal") {
        this.addBurst(hx, hy, "#69db7c", 14);
        this.addPopup(hx, hy, beat.tag, "#69db7c");
      } else if (beat.kind === "victory") {
        this.addBurst(ex, ey, "#ffd43b", 22);
        this.shakeMag = Math.max(this.shakeMag, 6);
        if (window.LuminaAudio) window.LuminaAudio.playSfx("enemy_down");
      }
    }

    updateBattleAnim(now) {
      const ba = this.battleAnim;
      if (!ba || ba.finished) return;
      ba.heroLunge *= 0.82;
      ba.enemyLunge *= 0.82;
      ba.enemyHpTrail += (ba.enemyHpVis - ba.enemyHpTrail) * 0.16;

      const dur = ba.beatDur / this.battleSpeed;
      if (now - ba.beatStart >= dur) {
        ba.beatIdx++;
        if (ba.beatIdx >= ba.timeline.length) {
          this.finishBattleAnim();
          return;
        }
        ba.beatStart = now;
        this.triggerBeatEffects(ba.timeline[ba.beatIdx]);
      }
    }

    // --- Coordinate Conversion ---
    getOrigin(now) {
      const vw = this.canvas.clientWidth || window.innerWidth;
      const vh = this.canvas.clientHeight || window.innerHeight;
      const bob = Math.sin(now * 0.0014) * 2.0;
      const focusYRatio = vw < 680 ? 0.50 : 0.52;
      const shkX = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag : 0;
      const shkY = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag : 0;
      return {
        ox: vw * 0.5 + this.panX - this.camIsoX * this.zoom + shkX,
        oy: vh * focusYRatio + this.panY - this.camIsoY * this.zoom + bob + shkY,
      };
    }

    gridToScreen(gx, gy, ox, oy) {
      return {
        sx: ox + (gx - gy) * HALF_W * this.zoom,
        sy: oy + (gx + gy) * HALF_H * this.zoom,
      };
    }

    screenToGrid(clientX, clientY, mState, now = performance.now()) {
      const rect = this.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const { ox, oy } = this.getOrigin(now);
      const dx = (px - ox) / (HALF_W * this.zoom);
      const dy = (py - oy) / (HALF_H * this.zoom);
      const gx = Math.round((dx + dy) / 2);
      const gy = Math.round((dy - dx) / 2);
      if (gy >= 0 && gy < mState.grid.length && gx >= 0 && gx < mState.grid[0].length) {
        if (E.getTile(mState, gx, gy) !== ".") {
          return { x: gx, y: gy };
        }
      }
      return null;
    }

    screenVecToWorldVec(sx, sy) {
      // Inverse of: isoX = (wx - wy)*64, isoY = (wx + wy)*32
      const dx = sx / HALF_W;
      const dy = sy / HALF_H;
      return {
        vx: 0.5 * (dx + dy),
        vy: 0.5 * (dy - dx),
      };
    }

    getDotPattern() {
      if (this.dotPattern) return this.dotPattern;
      const off = document.createElement("canvas");
      off.width = 24;
      off.height = 24;
      const octx = off.getContext("2d");
      octx.fillStyle = "#111622";
      octx.fillRect(0, 0, 24, 24);
      octx.fillStyle = "rgba(120, 145, 185, 0.20)";
      octx.beginPath();
      octx.arc(12, 12, 1.1, 0, Math.PI * 2);
      octx.fill();
      this.dotPattern = this.ctx.createPattern(off, "repeat");
      return this.dotPattern;
    }

    drawSpriteFrame(spriteKey, sx, sy, frameIdx, flipX = false, extraScale = 1, alpha = 1, flashWhite = false) {
      const meta = SPRITES[spriteKey];
      if (!meta) return;
      const img = this.getImg(meta.src);
      if (!img) return;
      const f = ((frameIdx % meta.frames) + meta.frames) % meta.frames;
      const dw = meta.fw * meta.scale * this.zoom * extraScale;
      const dh = meta.fh * meta.scale * this.zoom * extraScale;
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx, sy);
      if (flipX) ctx.scale(-1, 1);
      if (flashWhite) {
        ctx.filter = "brightness(2.4) saturate(0.35)";
      }
      ctx.drawImage(img, f * meta.fw, 0, meta.fw, meta.fh, -dw * 0.5, -dh * meta.anchorY, dw, dh);
      ctx.restore();
    }

    // --- Organic Circular Fog-of-War Overlay ---
    drawOrganicFog(ctx, state, mState, ox, oy, artMeta, now) {
      if (!artMeta) return;
      const fc = this.fogCtx;
      const fw = this.fogCanvas.width;
      const fh = this.fogCanvas.height;
      const scaleX = fw / artMeta.w;
      const scaleY = fh / artMeta.h;

      fc.clearRect(0, 0, fw, fh);
      fc.fillStyle = "rgba(12, 17, 30, 0.96)";
      fc.fillRect(0, 0, fw, fh);

      // Carve soft circular memory holes for explored points (every cell with explored==='1')
      fc.globalCompositeOperation = "destination-out";
      const rows = mState.grid.length;
      const cols = mState.grid[0].length;
      const rad = 115 * scaleX;

      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          if (!E.isExplored(mState, gx, gy)) continue;
          const px = (artMeta.ox + (gx - gy) * HALF_W) * scaleX;
          const py = (artMeta.oy + (gx + gy) * HALF_H) * scaleY;
          const g = fc.createRadialGradient(px, py, rad * 0.42, px, py, rad);
          g.addColorStop(0, "rgba(0,0,0,0.68)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          fc.fillStyle = g;
          fc.beginPath();
          fc.arc(px, py, rad, 0, Math.PI * 2);
          fc.fill();
        }
      }

      // Carve bright 100% clear warm lantern circle around live Lumi & lit beacon!
      const clearCircle = (wx, wy, rWorld) => {
        const px = (artMeta.ox + (wx - wy) * HALF_W) * scaleX;
        const py = (artMeta.oy + (wx + wy) * HALF_H) * scaleY;
        const rPx = rWorld * 78 * scaleX;
        const g = fc.createRadialGradient(px, py, rPx * 0.48, px, py, rPx);
        g.addColorStop(0, "rgba(0,0,0,1)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        fc.fillStyle = g;
        fc.beginPath();
        fc.arc(px, py, rPx, 0, Math.PI * 2);
        fc.fill();
      };
      clearCircle(this.heroVis.x, this.heroVis.y, 4.4);
      if (mState.beaconLit) {
        const b = mState.entities.find((e) => e.type === "beacon");
        if (b) clearCircle(b.x, b.y, 5.2);
      }
      fc.globalCompositeOperation = "source-over";

      // Draw smooth organic fog stretched cleanly across the diorama image bounds
      const dx = ox - artMeta.ox * this.zoom;
      const dy = oy - artMeta.oy * this.zoom;
      const dw = artMeta.w * this.zoom;
      const dh = artMeta.h * this.zoom;
      ctx.drawImage(this.fogCanvas, dx, dy, dw, dh);
    }

    render(state, now = performance.now()) {
      const ctx = this.ctx;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const vw = this.canvas.clientWidth || window.innerWidth;
      const vh = this.canvas.clientHeight || window.innerHeight;
      if (this.canvas.width !== Math.floor(vw * dpr) || this.canvas.height !== Math.floor(vh * dpr)) {
        this.canvas.width = Math.floor(vw * dpr);
        this.canvas.height = Math.floor(vh * dpr);
      }

      this.shakeMag *= 0.86;
      this.battleZoomBoost *= 0.90;
      const baseZoom = this.zoom;
      if (this.battleZoomBoost > 0.002) {
        this.zoom = baseZoom * (1 + this.battleZoomBoost);
      }
      this.updateBattleAnim(now);

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Dark dotted studio canvas
      ctx.fillStyle = this.getDotPattern() || "#111622";
      ctx.fillRect(0, 0, vw, vh);

      const mDef = W.MAPS.find((m) => m.id === state.mapId);
      const mState = E.getMapState(state);
      const biome = mDef.biome;

      // Ambient spotlight
      const radGrad = ctx.createRadialGradient(
        vw * 0.5 + this.panX,
        vh * 0.5 + this.panY,
        30,
        vw * 0.5 + this.panX,
        vh * 0.5 + this.panY,
        Math.max(vw, vh) * 0.55
      );
      radGrad.addColorStop(0, BIOME_GLOW[biome] || "rgba(92,225,230,0.14)");
      radGrad.addColorStop(1, "rgba(17,22,34,0)");
      ctx.fillStyle = radGrad;
      ctx.fillRect(0, 0, vw, vh);

      if (!this.ready) {
        ctx.restore();
        this.zoom = baseZoom;
        return;
      }

      // Smooth Lumi interpolation
      const prevVx = this.heroVis.x;
      const prevVy = this.heroVis.y;
      this.heroVis.x += (state.pos.x - this.heroVis.x) * 0.36;
      this.heroVis.y += (state.pos.y - this.heroVis.y) * 0.36;
      const dist = Math.hypot(state.pos.x - prevVx, state.pos.y - prevVy);
      const isMoving = dist > 0.02 || this.heroVis.running;
      this.heroVis.hop = isMoving ? Math.abs(Math.sin(now * 0.022)) * 8 : 0;
      if (isMoving && Math.hypot(state.pos.x - this.heroVis.x, state.pos.y - this.heroVis.y) > 0.02) {
        this.addDustPuff(this.heroVis.x, this.heroVis.y);
      }

      // Camera target (glance or hero follow)
      if (this.glance) {
        if (now < this.glance.end) {
          const tx = now < this.glance.holdUntil ? this.glance.isoX : (this.heroVis.x - this.heroVis.y) * HALF_W;
          const ty = now < this.glance.holdUntil ? this.glance.isoY : (this.heroVis.x + this.heroVis.y) * HALF_H;
          this.camIsoX += (tx - this.camIsoX) * 0.14;
          this.camIsoY += (ty - this.camIsoY) * 0.14;
        } else {
          this.glance = null;
        }
      } else if (this.followHero) {
        const targetIsoX = (this.heroVis.x - this.heroVis.y) * HALF_W;
        const targetIsoY = (this.heroVis.x + this.heroVis.y) * HALF_H;
        this.camIsoX += (targetIsoX - this.camIsoX) * 0.18;
        this.camIsoY += (targetIsoY - this.camIsoY) * 0.18;
      }

      // Pip trailing
      const pipTx = this.heroVis.x - state.facing * 0.58;
      const pipTy = this.heroVis.y + 0.36;
      this.pipVis.x += (pipTx - this.pipVis.x) * 0.12;
      this.pipVis.y += (pipTy - this.pipVis.y) * 0.12;

      if (now > this.heroAnimUntil && this.heroAnim !== "idle") {
        this.heroAnim = "idle";
      }

      const { ox, oy } = this.getOrigin(now);
      const artMeta = MAPS_ART[biome];
      const baseImg = artMeta ? this.getImg(artMeta.src) : null;

      // 2. Render Seamless Pre-Baked Diorama Island PNG (ZERO tile seams!)
      if (baseImg && artMeta) {
        const dx = ox - artMeta.ox * this.zoom;
        const dy = oy - artMeta.oy * this.zoom;
        ctx.drawImage(baseImg, dx, dy, artMeta.w * this.zoom, artMeta.h * this.zoom);
      }

      // 3. Subtle animated water/magma shimmer glints + dynamic puzzle state patches
      const baseDef = W.MAPS.find((m) => m.id === mState.id);
      const rows = mState.grid.length;
      const cols = mState.grid[0].length;
      const rockImg = this.getImg(`../assets/lumina_tactics/maps/overlays/${biome}_rock.png`);
      const rockCrackedImg = this.getImg(`../assets/lumina_tactics/maps/overlays/${biome}_rock_cracked.png`);

      const drawPatch = (patchName, gx, gy, scale = 1, alpha = 1, elevY = 0) => {
        const img = this.getImg(`../assets/lumina_tactics/maps/overlays/${patchName}`);
        if (!img) return;
        const { sx, sy } = this.gridToScreen(gx, gy, ox, oy);
        const dw = 160 * this.zoom * scale;
        const dh = 120 * this.zoom * scale;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(img, sx - dw * 0.5, sy - 50 * this.zoom * scale + elevY * this.zoom, dw, dh);
        ctx.restore();
      };

      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const ch = mState.grid[gy][gx];
          if (ch === ".") continue;
          const orig = baseDef.grid[gy][gx];
          const { sx, sy } = this.gridToScreen(gx, gy, ox, oy);
          if (sx < -160 || sx > vw + 160 || sy < -160 || sy > vh + 160) continue;

          // Subtle liquid shimmer glints on explored water/lava
          if ((ch === "~" || ch === "s" || ch === "S" || ch === "m" || ch === "M" || ch === "n" || ch === "R" || ch === "X") && E.isExplored(mState, gx, gy)) {
            const ph = now * 0.002 + gx * 0.9 + gy * 1.3;
            const glintA = 0.08 + 0.08 * Math.sin(ph);
            ctx.save();
            ctx.fillStyle = ch === "m" || ch === "M" || ch === "n" ? `rgba(255, 220, 110, ${glintA * 1.4})` : `rgba(215, 252, 255, ${glintA})`;
            ctx.beginPath();
            ctx.ellipse(sx + Math.sin(ph) * 10 * this.zoom, sy + Math.cos(ph) * 4 * this.zoom, 16 * this.zoom, 5 * this.zoom, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Dynamic puzzle state patches (bridges, drained reef, cooled magma, melted ice, plates)
          const anim = this.tileAnims.get(`${gx},${gy}`);
          let animP = 1;
          if (anim) {
            if (now < anim.born) animP = 0.01;
            else animP = Math.min(1, (now - anim.born) / anim.life);
          }

          if (ch === "B") {
            drawPatch("patch_bridge_ns.png", gx, gy, 0.7 + 0.3 * animP, animP, (1 - animP) * 16);
          } else if (ch === "b") {
            drawPatch("patch_bridge_ew.png", gx, gy, 0.7 + 0.3 * animP, animP, (1 - animP) * 16);
          } else if (ch === "Z") {
            drawPatch("patch_gold_bridge.png", gx, gy, 0.7 + 0.3 * animP, animP, (1 - animP) * 16);
          } else if (ch === "P" && (orig === "s" || orig === "S")) {
            drawPatch("patch_sand.png", gx, gy, 0.8 + 0.2 * animP, animP);
          } else if (ch === "P" && (orig === "m" || orig === "M" || orig === "n")) {
            drawPatch("patch_obsidian.png", gx, gy, 0.8 + 0.2 * animP, animP);
          } else if (ch === "P" && (orig === "f" || orig === "F")) {
            drawPatch("patch_melted_ice.png", gx, gy, 0.8 + 0.2 * animP, animP);
          } else if (ch === "Q") {
            const on = mState.entities.some((e) => e.type === "boulder" && e.x === gx && e.y === gy);
            drawPatch(on ? "patch_plate_on.png" : "patch_plate_off.png", gx, gy, 1, 1);
          }
        }
      }

      // 4. Organic Circular Lantern Fog of War (NO square seams!)
      this.drawOrganicFog(ctx, state, mState, ox, oy, artMeta, now);

      // Warm golden lantern pool under Lumi
      {
        const lScr = this.gridToScreen(this.heroVis.x, this.heroVis.y, ox, oy);
        const lg = ctx.createRadialGradient(lScr.sx, lScr.sy - 12 * this.zoom, 10, lScr.sx, lScr.sy, 210 * this.zoom);
        lg.addColorStop(0, "rgba(255, 214, 120, 0.14)");
        lg.addColorStop(1, "rgba(255, 214, 120, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lScr.sx, lScr.sy, 210 * this.zoom, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Footstep dust puffs & Smoothed click-path preview
      for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
        const dp = this.dustPuffs[i];
        const age = now - dp.born;
        if (age > dp.life) {
          this.dustPuffs.splice(i, 1);
          continue;
        }
        const u = age / dp.life;
        const { sx, sy } = this.gridToScreen(dp.gx, dp.gy, ox, oy);
        ctx.save();
        ctx.globalAlpha = (1 - u) * 0.45;
        ctx.fillStyle = "#e6eef8";
        ctx.beginPath();
        ctx.arc(sx, sy - u * 8 * this.zoom, dp.r * (0.7 + u * 0.6) * this.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (this.previewPoints && this.previewPoints.length > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(110, 231, 183, 0.55)";
        ctx.lineWidth = 3 * this.zoom;
        ctx.setLineDash([6 * this.zoom, 6 * this.zoom]);
        ctx.beginPath();
        const s0 = this.gridToScreen(this.heroVis.x, this.heroVis.y, ox, oy);
        ctx.moveTo(s0.sx, s0.sy);
        for (const pt of this.previewPoints) {
          const sp = this.gridToScreen(pt.x, pt.y, ox, oy);
          ctx.lineTo(sp.sx, sp.sy);
        }
        ctx.stroke();
        const last = this.previewPoints[this.previewPoints.length - 1];
        const sl = this.gridToScreen(last.x, last.y, ox, oy);
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(255, 212, 59, 0.85)";
        ctx.beginPath();
        ctx.arc(sl.sx, sl.sy, 5 * this.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Prism aurora beams (both static active & animated burst)
      if (mState.id === "glacier") {
        for (const pEnt of mState.entities) {
          if (pEnt.type === "prism" && mState.switchesUsed[pEnt.id] && pEnt.targets && pEnt.targets.length) {
            const tg = pEnt.targets[0];
            const p0 = this.gridToScreen(pEnt.x, pEnt.y, ox, oy);
            const p1 = this.gridToScreen(tg.x, tg.y, ox, oy);
            ctx.save();
            ctx.strokeStyle = "rgba(120, 245, 255, 0.48)";
            ctx.lineWidth = 5 * this.zoom;
            ctx.beginPath();
            ctx.moveTo(p0.sx, p0.sy - 24 * this.zoom);
            ctx.lineTo(p1.sx, p1.sy - 6 * this.zoom);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 6. Depth-sorted organic rocks, entities, Lumi, and Pip
      const drawables = [];

      // Add organic boulder rocks ('#' and '%') inside explored range
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const ch = mState.grid[gy][gx];
          if (ch !== "#" && ch !== "%") continue;
          if (!E.isExplored(mState, gx, gy)) continue;
          const scr = this.gridToScreen(gx, gy, ox, oy);
          if (scr.sx < -160 || scr.sx > vw + 160 || scr.sy < -160 || scr.sy > vh + 160) continue;
          drawables.push({ kind: "rock", gx, gy, cracked: ch === "%", depth: gx + gy });
        }
      }

      for (const ent of mState.entities) {
        if (ent.removed) continue;
        if (!E.isExplored(mState, ent.x, ent.y)) continue;
        let ex = ent.x;
        let ey = ent.y;
        const ba = this.boulderAnims[ent.id];
        if (ba) {
          const u = Math.min(1, (now - ba.born) / ba.life);
          ex = ba.fromX + (ba.toX - ba.fromX) * u;
          ey = ba.fromY + (ba.toY - ba.fromY) * u;
          if (u >= 1) delete this.boulderAnims[ent.id];
        }
        const scr = this.gridToScreen(ex, ey, ox, oy);
        if (scr.sx < -160 || scr.sx > vw + 160 || scr.sy < -160 || scr.sy > vh + 160) continue;
        drawables.push({ kind: "entity", ent, gx: ex, gy: ey, depth: ex + ey });
      }

      // Gate unlock fading animations
      for (let i = this.gateAnims.length - 1; i >= 0; i--) {
        const ga = this.gateAnims[i];
        const u = (now - ga.born) / ga.life;
        if (u >= 1) {
          this.gateAnims.splice(i, 1);
          continue;
        }
        drawables.push({ kind: "gate_fx", ga, u, depth: ga.x + ga.y });
      }

      // Hero & Pip (with battle lunge offset!)
      let hxDraw = this.heroVis.x;
      let hyDraw = this.heroVis.y;
      if (this.battleAnim && this.battleAnim.heroLunge > 0.02) {
        const ex = this.battleAnim.enemyEnt.x;
        const ey = this.battleAnim.enemyEnt.y;
        hxDraw += (ex - hxDraw) * 0.32 * this.battleAnim.heroLunge;
        hyDraw += (ey - hyDraw) * 0.32 * this.battleAnim.heroLunge;
      }

      drawables.push({ kind: "lumi", x: hxDraw, y: hyDraw, depth: hxDraw + hyDraw + 0.05 });
      drawables.push({ kind: "pip", x: this.pipVis.x, y: this.pipVis.y, depth: this.pipVis.x + this.pipVis.y + 0.02 });

      drawables.sort((a, b) => a.depth - b.depth);

      const frame6 = Math.floor(now / 155) % 6;
      const walkFrame6 = Math.floor(now / 85) % 6;

      for (const item of drawables) {
        if (item.kind === "rock") {
          const { sx, sy } = this.gridToScreen(item.gx, item.gy, ox, oy);
          const elev = baseDef.grid[item.gy][item.gx] === "E" ? -18 * this.zoom : 0;
          const img = item.cracked ? rockCrackedImg : rockImg;
          if (img) {
            const rw = 104 * this.zoom;
            const rh = 96 * this.zoom;
            ctx.drawImage(img, sx - rw * 0.5, sy + elev - rh * 0.72, rw, rh);
          }
          if (item.cracked && state.stance === "vanguard") {
            const pulse = 0.25 + 0.22 * Math.sin(now * 0.006);
            ctx.save();
            ctx.strokeStyle = `rgba(255, 212, 59, ${pulse})`;
            ctx.lineWidth = 2.5 * this.zoom;
            ctx.beginPath();
            ctx.arc(sx, sy + elev - 18 * this.zoom, 26 * this.zoom, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          continue;
        }

        if (item.kind === "gate_fx") {
          const { ga, u } = item;
          const { sx, sy } = this.gridToScreen(ga.x, ga.y, ox, oy);
          const sc = 1 - Math.max(0, (u - 0.35) / 0.65);
          this.drawSpriteFrame(`gate_${ga.keyType}`, sx, sy, 0, false, sc, sc, u > 0.25 && u < 0.45);
          continue;
        }

        if (item.kind === "lumi") {
          const { sx, sy } = this.gridToScreen(item.x, item.y, ox, oy);
          const chNow = E.getTile(mState, Math.round(item.x), Math.round(item.y));
          const elev = chNow === "E" ? -18 * this.zoom : 0;
          this.drawContactShadow(sx, sy + elev, 20);
          let spKey = "lumi_idle";
          let fr = frame6;
          if (this.heroAnim === "attack") { spKey = "lumi_attack"; fr = walkFrame6; }
          else if (this.heroAnim === "skill") { spKey = "lumi_skill"; fr = walkFrame6; }
          else if (isMoving) { spKey = "lumi_walk"; fr = walkFrame6; }
          const flash = this.battleAnim && now < this.battleAnim.heroHitFlash;
          this.drawSpriteFrame(spKey, sx, sy + elev - this.heroVis.hop * this.zoom, fr, state.facing < 0, 1, 1, flash);
          continue;
        }

        if (item.kind === "pip") {
          const { sx, sy } = this.gridToScreen(item.x, item.y, ox, oy);
          const hoverY = (-24 + Math.sin(now * 0.004) * 5) * this.zoom;
          this.drawContactShadow(sx, sy + 2 * this.zoom, 10, 0.25);
          this.drawSpriteFrame("pip", sx, sy + hoverY, frame6, state.facing < 0);
          continue;
        }

        const ent = item.ent;
        let ex = item.gx;
        let ey = item.gy;
        let flash = false;
        if (this.battleAnim && this.battleAnim.enemyEnt.id === ent.id) {
          if (this.battleAnim.enemyLunge > 0.02) {
            ex += (this.heroVis.x - ex) * 0.28 * this.battleAnim.enemyLunge;
            ey += (this.heroVis.y - ey) * 0.28 * this.battleAnim.enemyLunge;
          }
          flash = now < this.battleAnim.enemyHitFlash;
        }

        const { sx, sy } = this.gridToScreen(ex, ey, ox, oy);
        const ch = E.getTile(mState, Math.round(ex), Math.round(ey));
        const elev = ch === "E" ? -18 * this.zoom : 0;
        const baseY = sy + elev;

        let spKey = null;
        let fr = frame6;
        let shadR = 19;

        if (ent.type === "enemy") {
          const eDef = W.ENEMIES[ent.enemyId];
          spKey = eDef.sprite;
          shadR = eDef.isBoss ? 28 : 20;
        } else if (ent.type === "npc" || ent.type === "landmark") {
          spKey = ent.sprite;
          shadR = ent.type === "landmark" ? 28 : 19;
        } else if (ent.type === "beacon") {
          spKey = "prop_beacon";
          fr = mState.beaconLit ? 1 + (Math.floor(now / 180) % 5) : 0;
        } else if (ent.type === "chest") {
          spKey = "prop_chest";
          fr = Math.floor(now / 200) % 5;
        } else if (ent.type === "shrine" || ent.type === "altar") spKey = "prop_shrine";
        else if (ent.type === "brazier" || ent.type === "pact") spKey = "prop_brazier";
        else if (ent.type === "boulder") spKey = "prop_boulder";
        else if (ent.type === "switch") {
          spKey = "prop_lever";
          fr = ent.active ? 3 + (Math.floor(now / 200) % 3) : Math.floor(now / 250) % 3;
        } else if (ent.type === "prism") spKey = "prop_prism";
        else if (ent.type === "portal" || ent.type === "warp") spKey = "prop_portal";
        else if (ent.type === "gate") { spKey = `gate_${ent.keyType}`; shadR = 24; }
        else if (ent.type === "relic") { spKey = "item_relic"; shadR = 14; }
        else if (ent.type === "core") { spKey = "item_core"; shadR = 16; }
        else if (ent.type === "item") {
          shadR = 13;
          const mapK = {
            potion: "item_potion", gem_atk: "item_gem_atk", gem_def: "item_gem_def",
            weapon: "item_gem_atk", shield: "item_gem_def",
            key_copper: "item_key_copper", key_azure: "item_key_azure", key_solar: "item_key_solar",
            chisel: "item_chisel", scroll: "item_scroll", shard: "item_shard",
          };
          spKey = mapK[ent.kind];
        }

        if (spKey) {
          this.drawContactShadow(sx, baseY, shadR);
          let extraScale = 1;
          // Distinct ground aura rings for Legendary Gear, Blessing Chests, Escalating Altars & Blood Pacts!
          const pulseA = 0.42 + 0.25 * Math.sin(now * 0.005 + ent.x);
          if (ent.type === "item" && (ent.kind === "weapon" || ent.kind === "shield")) {
            extraScale = 1.2;
            const gDef = ent.kind === "weapon" ? W.WEAPONS[ent.weaponId] : W.SHIELDS[ent.shieldId];
            const gCol = (gDef && gDef.color) || "#ffd43b";
            ctx.save();
            ctx.strokeStyle = gCol;
            ctx.globalAlpha = pulseA;
            ctx.lineWidth = 2.6 * this.zoom;
            ctx.beginPath();
            ctx.ellipse(sx, baseY + 1 * this.zoom, 26 * this.zoom, 13 * this.zoom, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (ent.type === "chest" && ent.blessing) {
            ctx.save();
            ctx.strokeStyle = "#ffd43b";
            ctx.globalAlpha = pulseA;
            ctx.lineWidth = 2.5 * this.zoom;
            ctx.beginPath();
            ctx.ellipse(sx, baseY + 1 * this.zoom, 27 * this.zoom, 13.5 * this.zoom, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (ent.type === "altar") {
            ctx.save();
            ctx.strokeStyle = "#5ce1e6";
            ctx.globalAlpha = pulseA * 0.85;
            ctx.lineWidth = 2.2 * this.zoom;
            ctx.beginPath();
            ctx.ellipse(sx, baseY + 1 * this.zoom, 28 * this.zoom, 14 * this.zoom, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (ent.type === "pact") {
            ctx.save();
            ctx.strokeStyle = "#ff4d79";
            ctx.fillStyle = "rgba(255, 60, 105, 0.14)";
            ctx.globalAlpha = pulseA + 0.15;
            ctx.lineWidth = 2.6 * this.zoom;
            ctx.beginPath();
            ctx.ellipse(sx, baseY + 1 * this.zoom, 27 * this.zoom, 13.5 * this.zoom, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          if (this.targetEnemyId === ent.id) {
            ctx.save();
            ctx.strokeStyle = "rgba(255, 212, 59, 0.9)";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(sx, baseY + 2 * this.zoom, 28 * this.zoom, 14 * this.zoom, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          const vis = E.getVisibility(state, mState, Math.round(ex), Math.round(ey));
          this.drawSpriteFrame(spKey, sx, baseY, fr, false, extraScale, vis === 1 ? 0.78 : 1.0, flash);

          // Floating compact callout tag for Legendary Gear, Blood Pact, Blessing Chest, and Escalating Altar
          if (vis >= 1 && ((ent.type === "item" && (ent.kind === "weapon" || ent.kind === "shield")) || ent.type === "pact" || ent.type === "altar" || (ent.type === "chest" && ent.blessing))) {
            let tagTxt = "";
            let tagBg = "rgba(18, 26, 44, 0.88)";
            let tagFg = "#ffe066";
            if (ent.type === "item" && ent.kind === "weapon") {
              const w = W.WEAPONS[ent.weaponId];
              tagTxt = `⚔️ ${w ? w.name : "神兵"}`;
              tagFg = (w && w.color) || "#ffd43b";
            } else if (ent.type === "item" && ent.kind === "shield") {
              const s = W.SHIELDS[ent.shieldId];
              tagTxt = `🛡️ ${s ? s.name : "护盾"}`;
              tagFg = (s && s.color) || "#5ce1e6";
            } else if (ent.type === "pact") {
              tagTxt = `🩸 血契 -${ent.hpCost}`;
              tagBg = "rgba(110, 18, 42, 0.90)";
              tagFg = "#ffd6e0";
            } else if (ent.type === "altar") {
              tagTxt = `✨ 祈愿坛`;
              tagFg = "#9ef7ff";
            } else if (ent.type === "chest" && ent.blessing) {
              tagTxt = `🌟 祝福三选一`;
              tagFg = "#ffe066";
            }
            if (tagTxt) {
              const bobT = Math.sin(now * 0.005 + ent.x) * 2.5 * this.zoom;
              ctx.save();
              ctx.font = `700 10.5px "PingFang SC", sans-serif`;
              const tw = ctx.measureText(tagTxt).width;
              const pw = tw + 10;
              const ph = 18;
              const ty = baseY - 56 * this.zoom + bobT;
              ctx.fillStyle = tagBg;
              ctx.beginPath();
              ctx.roundRect(sx - pw / 2, ty - ph / 2, pw, ph, 99);
              ctx.fill();
              ctx.strokeStyle = "rgba(255,255,255,0.24)";
              ctx.lineWidth = 1;
              ctx.stroke();
              ctx.fillStyle = tagFg;
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(tagTxt, sx, ty + 0.5);
              ctx.restore();
            }
          }
        }

        if (ent.type === "enemy" && this.showBadges && (!this.battleAnim || this.battleAnim.enemyEnt.id !== ent.id)) {
          const sim = E.simulateBattle(state, ent.enemyId, null);
          this.drawEnemyBadge(sx, baseY - 68 * this.zoom, sim, ent.enemyId === "orrery" && !state.flags.morisDefeated);
        }
      }

      // 7. Live Choreographed Battle Dual HP Bars, Blitz Slash, Objective Compass & Map Pins
      if (this.battleAnim && !this.battleAnim.finished) {
        this.drawBattleOverlay(ctx, state, ox, oy, now);
      }

      // Quick-Blitz slash VFX
      for (let i = this.blitzAnims.length - 1; i >= 0; i--) {
        const bl = this.blitzAnims[i];
        const u = (now - bl.born) / bl.life;
        if (u >= 1) { this.blitzAnims.splice(i, 1); continue; }
        const { sx, sy } = this.gridToScreen(bl.x, bl.y, ox, oy);
        ctx.save();
        ctx.globalAlpha = 1 - u;
        ctx.strokeStyle = "#69db7c";
        ctx.lineWidth = (7 - u * 4) * this.zoom;
        ctx.beginPath();
        ctx.arc(sx, sy - 24 * this.zoom, (24 + u * 26) * this.zoom, -0.8, 1.8);
        ctx.stroke();
        ctx.restore();
      }

      // Starlight Objective Compass Chevron orbiting gently around Lumi
      if (this.showCompass && !this.battleAnim) {
        const tgt = E.getCompassTarget(state);
        if (tgt && Math.hypot(tgt.x - this.heroVis.x, tgt.y - this.heroVis.y) > 1.8) {
          const hScr = this.gridToScreen(this.heroVis.x, this.heroVis.y, ox, oy);
          const tScr = this.gridToScreen(tgt.x, tgt.y, ox, oy);
          const ang = Math.atan2(tScr.sy - hScr.sy, tScr.sx - hScr.sx);
          const orbR = 46 * this.zoom;
          const cx = hScr.sx + Math.cos(ang) * orbR;
          const cy = hScr.sy - 8 * this.zoom + Math.sin(ang) * orbR * 0.58;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.fillStyle = tgt.color || "#ffd43b";
          ctx.shadowColor = tgt.color || "#ffd43b";
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(8 * this.zoom, 0);
          ctx.lineTo(-5 * this.zoom, -5.5 * this.zoom);
          ctx.lineTo(-2 * this.zoom, 0);
          ctx.lineTo(-5 * this.zoom, 5.5 * this.zoom);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // On-Map Exploration Pin Markers
      const mapPins = (state.pins && state.pins[state.mapId]) || [];
      for (const pin of mapPins) {
        if (!E.isExplored(mState, pin.x, pin.y)) continue;
        const { sx, sy } = this.gridToScreen(pin.x, pin.y, ox, oy);
        const bobP = Math.sin(now * 0.006 + pin.x) * 3 * this.zoom;
        const pCol = pin.kind === "gate" ? "#ffd43b" : pin.kind === "crack" ? "#ffa94d" : "#ff6b6b";
        ctx.save();
        ctx.fillStyle = pCol;
        ctx.strokeStyle = "#0b1120";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy - 58 * this.zoom + bobP, 6.5 * this.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 8. Flying Items (Keys, Chisels, Loot Orbs, Pickups)
      for (let i = this.flyingItems.length - 1; i >= 0; i--) {
        const fi = this.flyingItems[i];
        if (now < fi.born) continue;
        const u = (now - fi.born) / fi.life;
        if (u >= 1) {
          this.flyingItems.splice(i, 1);
          continue;
        }
        const tx = fi.toHero ? this.heroVis.x : fi.toX;
        const ty = fi.toHero ? this.heroVis.y : fi.toY;
        const px = fi.fromX + (tx - fi.fromX) * u;
        const py = fi.fromY + (ty - fi.fromY) * u;
        const { sx, sy } = this.gridToScreen(px, py, ox, oy);
        const arcY = Math.sin(u * Math.PI) * (fi.arc || 30) * this.zoom;
        this.drawSpriteFrame(fi.sprite, sx, sy - arcY, 0, false, fi.scaleOverride || 0.85, 1);
      }

      // 9. Animated Prism Beams & Light Waves
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const bm = this.beams[i];
        const u = (now - bm.born) / bm.life;
        if (u >= 1) { this.beams.splice(i, 1); continue; }
        const p0 = this.gridToScreen(bm.fromX, bm.fromY, ox, oy);
        const p1 = this.gridToScreen(bm.toX, bm.toY, ox, oy);
        ctx.save();
        ctx.strokeStyle = `rgba(140, 250, 255, ${1 - u})`;
        ctx.lineWidth = (10 - u * 6) * this.zoom;
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy - 24 * this.zoom);
        ctx.lineTo(p1.sx, p1.sy - 6 * this.zoom);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = this.lightWaves.length - 1; i >= 0; i--) {
        const lw = this.lightWaves[i];
        const u = (now - lw.born) / lw.life;
        if (u >= 1) { this.lightWaves.splice(i, 1); continue; }
        const { sx, sy } = this.gridToScreen(lw.x, lw.y, ox, oy);
        ctx.save();
        ctx.globalAlpha = 1 - u;
        ctx.strokeStyle = lw.color;
        ctx.lineWidth = 4 * this.zoom;
        ctx.beginPath();
        ctx.ellipse(sx, sy, (20 + u * 220) * this.zoom, (10 + u * 110) * this.zoom, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 10. Debris, Bursts, Ambient Particles & Floating Popups
      for (let i = this.debris.length - 1; i >= 0; i--) {
        const db = this.debris[i];
        const age = now - db.born;
        if (age > db.life) { this.debris.splice(i, 1); continue; }
        const u = age / db.life;
        const { sx, sy } = this.gridToScreen(db.gx, db.gy, ox, oy);
        const px = sx + db.vx * u * this.zoom;
        const py = sy - 16 * this.zoom + (db.vy * u + 90 * u * u) * this.zoom;
        ctx.save();
        ctx.globalAlpha = 1 - u;
        ctx.fillStyle = db.color;
        ctx.beginPath();
        ctx.arc(px, py, db.r * this.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        const age = now - b.born;
        if (age > b.life) { this.bursts.splice(i, 1); continue; }
        const u = age / b.life;
        const { sx, sy } = this.gridToScreen(b.gx, b.gy, ox, oy);
        ctx.save();
        ctx.globalAlpha = 1 - u;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(sx + b.vx * u * this.zoom, sy - 24 * this.zoom + b.vy * u * this.zoom, b.r * (1 - u * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const pColors = BIOME_PARTICLE_COLORS[biome] || ["#fff", "#aef"];
      ctx.save();
      for (let i = 0; i < this.ambient.length; i++) {
        const p = this.ambient[i];
        const t = now * 0.00025 * p.sp + p.ph;
        const px = ((p.u + Math.sin(t) * 0.04 + 1) % 1) * vw;
        let py;
        if (biome === "glacier") py = ((p.v + now * 0.00004 * p.sp) % 1) * vh;
        else if (biome === "kiln") py = ((p.v - now * 0.00006 * p.sp + 10) % 1) * vh;
        else py = ((p.v + Math.cos(t * 0.8) * 0.04 + 1) % 1) * vh;
        ctx.globalAlpha = Math.max(0.08, 0.25 + 0.35 * Math.sin(now * 0.002 + p.ph));
        ctx.fillStyle = pColors[i % pColors.length];
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        const age = now - pop.born;
        if (age > pop.life) { this.popups.splice(i, 1); continue; }
        const u = age / pop.life;
        const { sx, sy } = this.gridToScreen(pop.gx, pop.gy, ox, oy);
        ctx.save();
        ctx.globalAlpha = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
        ctx.font = `700 ${Math.round(13.5 * Math.max(0.88, this.zoom))}px "Space Grotesk", "PingFang SC", sans-serif`;
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(8, 12, 20, 0.9)";
        ctx.lineWidth = 4;
        const py = sy - (62 + u * 34) * this.zoom;
        ctx.strokeText(pop.text, sx, py);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, sx, py);
        ctx.restore();
      }

      ctx.restore();
      this.zoom = baseZoom;
    }

    drawBattleOverlay(ctx, state, ox, oy, now) {
      const ba = this.battleAnim;
      const hScr = this.gridToScreen(this.heroVis.x, this.heroVis.y, ox, oy);
      const eScr = this.gridToScreen(ba.enemyEnt.x, ba.enemyEnt.y, ox, oy);

      // Draw Hero & Enemy Live Battle HP Bars
      const drawHpBar = (sx, sy, cur, max, trail, fillCol, label) => {
        const bw = 64 * Math.max(0.85, this.zoom);
        const bh = 8;
        const px = sx - bw * 0.5;
        const py = sy - 86 * this.zoom;
        ctx.save();
        ctx.fillStyle = "rgba(10, 14, 24, 0.88)";
        ctx.beginPath();
        ctx.roundRect(px - 2, py - 2, bw + 4, bh + 4, 6);
        ctx.fill();
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(px, py, bw * Math.max(0, Math.min(1, trail / max)), bh);
        ctx.fillStyle = fillCol;
        ctx.fillRect(px, py, bw * Math.max(0, Math.min(1, cur / max)), bh);
        ctx.font = "700 10.5px ui-monospace, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#f4f6fc";
        ctx.fillText(label, sx, py - 5);
        ctx.restore();
      };

      const heroCur = Math.max(1, state.hero.hp - ba.heroLostVis);
      drawHpBar(hScr.sx, hScr.sy, heroCur, state.hero.hp, heroCur, "#69db7c", `露米 ${heroCur}`);
      drawHpBar(eScr.sx, eScr.sy, ba.enemyHpVis, ba.enemy.hp, ba.enemyHpTrail, "#ff6b6b", `${Math.max(0, ba.enemyHpVis)}`);

      // Active Ward dome around Lumi
      if (ba.wardActive) {
        ctx.save();
        ctx.strokeStyle = "rgba(116, 192, 252, 0.55)";
        ctx.fillStyle = "rgba(116, 192, 252, 0.12)";
        ctx.lineWidth = 2 * this.zoom;
        ctx.beginPath();
        ctx.arc(hScr.sx, hScr.sy - 26 * this.zoom, 34 * this.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Active Spell / Slash VFX
      if (ba.activeVfx && now - ba.activeVfx.born < ba.activeVfx.life) {
        const u = (now - ba.activeVfx.born) / ba.activeVfx.life;
        ctx.save();
        ctx.globalAlpha = 1 - u;
        if (ba.activeVfx.kind === "slash" || ba.activeVfx.kind === "shatter") {
          ctx.strokeStyle = ba.activeVfx.color;
          ctx.lineWidth = (ba.activeVfx.kind === "shatter" ? 7 : 5) * this.zoom;
          ctx.beginPath();
          ctx.arc(eScr.sx, eScr.sy - 24 * this.zoom, 36 * this.zoom, -0.7 + u * 0.4, 1.5 + u * 0.4);
          ctx.stroke();
        } else if (ba.activeVfx.kind === "mob_lightning") {
          ctx.strokeStyle = "#66e8ff";
          ctx.lineWidth = 3.5 * this.zoom;
          ctx.beginPath();
          ctx.moveTo(eScr.sx, eScr.sy - 28 * this.zoom);
          const mx = (eScr.sx + hScr.sx) * 0.5;
          const my = (eScr.sy + hScr.sy) * 0.5 - 24 * this.zoom;
          ctx.lineTo(mx - 10 * this.zoom, my - 12 * this.zoom);
          ctx.lineTo(mx + 12 * this.zoom, my + 8 * this.zoom);
          ctx.lineTo(hScr.sx, hScr.sy - 24 * this.zoom);
          ctx.stroke();
        } else if (ba.activeVfx.kind === "mob_spore") {
          ctx.strokeStyle = "#69db7c";
          ctx.lineWidth = 4 * this.zoom;
          ctx.beginPath();
          ctx.arc(hScr.sx, hScr.sy - 24 * this.zoom, (12 + u * 34) * this.zoom, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(105, 219, 124, 0.32)";
          ctx.fill();
        } else if (ba.activeVfx.kind === "mob_sand") {
          ctx.strokeStyle = "#ffd43b";
          ctx.lineWidth = 4.5 * this.zoom;
          for (let k = -1; k <= 1; k += 2) {
            ctx.beginPath();
            ctx.arc(hScr.sx, hScr.sy - 22 * this.zoom, (18 + u * 22) * this.zoom, k * 0.4 + u * 2, k * 0.4 + 1.8 + u * 2);
            ctx.stroke();
          }
        } else if (ba.activeVfx.kind === "mob_fireball") {
          const fx = eScr.sx + (hScr.sx - eScr.sx) * u;
          const fy = eScr.sy - 26 * this.zoom + (hScr.sy - eScr.sy) * u - Math.sin(u * Math.PI) * 28 * this.zoom;
          ctx.fillStyle = "#ff7b29";
          ctx.beginPath();
          ctx.arc(fx, fy, 11 * this.zoom, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fff3bf";
          ctx.beginPath();
          ctx.arc(fx, fy, 5.5 * this.zoom, 0, Math.PI * 2);
          ctx.fill();
        } else if (ba.activeVfx.kind === "mob_frost") {
          ctx.strokeStyle = "#99e9ff";
          ctx.lineWidth = 3.5 * this.zoom;
          for (let k = -1; k <= 1; k++) {
            const fx = eScr.sx + (hScr.sx - eScr.sx) * u + k * 9 * this.zoom;
            const fy = eScr.sy - 24 * this.zoom + (hScr.sy - eScr.sy) * u + k * 5 * this.zoom;
            ctx.beginPath();
            ctx.moveTo(fx - 8 * this.zoom, fy - 4 * this.zoom);
            ctx.lineTo(fx + 10 * this.zoom, fy + 4 * this.zoom);
            ctx.stroke();
          }
        } else if (ba.activeVfx.kind === "mob_astral") {
          const ax = eScr.sx + (hScr.sx - eScr.sx) * u;
          const ay = eScr.sy - 26 * this.zoom + (hScr.sy - eScr.sy) * u;
          ctx.strokeStyle = "#ffd43b";
          ctx.lineWidth = 3 * this.zoom;
          ctx.beginPath();
          ctx.arc(ax, ay, 14 * this.zoom, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#c084fc";
          ctx.lineWidth = 4 * this.zoom;
          ctx.beginPath();
          ctx.moveTo(eScr.sx, eScr.sy - 26 * this.zoom);
          ctx.lineTo(hScr.sx, hScr.sy - 24 * this.zoom);
          ctx.stroke();
        } else if (ba.activeVfx.kind === "leech") {
          ctx.strokeStyle = "#69db7c";
          ctx.lineWidth = 5 * this.zoom;
          ctx.beginPath();
          ctx.moveTo(eScr.sx, eScr.sy - 24 * this.zoom);
          ctx.lineTo(hScr.sx, hScr.sy - 24 * this.zoom);
          ctx.stroke();
        } else if (ba.activeVfx.kind === "nova") {
          ctx.strokeStyle = "#ffd43b";
          ctx.lineWidth = 4 * this.zoom;
          ctx.beginPath();
          ctx.arc(eScr.sx, eScr.sy - 22 * this.zoom, (18 + u * 58) * this.zoom, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawContactShadow(sx, sy, radius, alpha = 0.36) {
      const ctx = this.ctx;
      ctx.save();
      ctx.fillStyle = `rgba(6, 10, 18, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2 * this.zoom, radius * this.zoom, radius * 0.46 * this.zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawEnemyBadge(sx, sy, sim, lockedByMoris = false) {
      const ctx = this.ctx;
      let label = "☠ 致命";
      let bg = "rgba(180, 38, 52, 0.90)";
      let fg = "#ffe5e8";
      if (lockedByMoris) {
        label = "🔒 终极";
        bg = "rgba(75, 58, 130, 0.90)";
        fg = "#e5dbff";
      } else if (sim && sim.canWin) {
        const wPre = sim.weakenedReason ? "✨ " : "";
        if (sim.hpLost === 0) {
          label = `${wPre}无伤`;
          bg = "rgba(22, 135, 92, 0.90)";
          fg = "#d3f9d8";
        } else if (sim.hpLost <= 90) {
          label = `${wPre}-${sim.hpLost}`;
          bg = "rgba(180, 128, 22, 0.90)";
          fg = "#fff3bf";
        } else {
          label = `${wPre}-${sim.hpLost}`;
          bg = "rgba(205, 92, 28, 0.90)";
          fg = "#ffe8cc";
        }
      }

      ctx.save();
      ctx.font = `700 11px ui-monospace, "PingFang SC", sans-serif`;
      const tw = ctx.measureText(label).width;
      const pw = tw + 12;
      const ph = 19;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(sx - pw / 2, sy - ph / 2, pw, ph, 99);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, sx, sy + 0.5);
      ctx.restore();
    }
  }

  root.IsoRenderer = IsoRenderer;
})(typeof window !== "undefined" ? window : globalThis);
