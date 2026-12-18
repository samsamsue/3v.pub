/**
 * game_ui.js — Free-Flowing Continuous Exploration, Choreographed Combat & Responsive UI
 * Supports:
 *  - Screen-aligned 8-way continuous WASD / Arrow running + smooth wall-sliding
 *  - 360° Analog Virtual Joystick on Mobile (and toggleable on PC)
 *  - Line-of-sight smoothed click/tap path-running
 *  - Multi-round animated battle choreography with 1x/2x speed & Skip
 *  - Animated world triggers (flying keys, rock debris, boulder slides, camera glances, prism beams)
 */
(function () {
  "use strict";

  const W = window.LUMINA_WORLD;
  const E = window.LuminaEngine;
  const A = window.LuminaAudio;
  const SPRITES = window.LUMINA_SPRITES;

  const canvas = document.getElementById("game-canvas");
  const renderer = new window.IsoRenderer(canvas);

  let state = E.loadFromSlot("auto") || E.createNewState();
  let gameStarted = false;
  let smoothWaypoints = []; // continuous { x, y, finalTarget }
  let pendingBattle = null; // { enemyEnt, selectedSkillId }
  let activeModal = null;
  const pendingModalQueue = [];
  let showBadges = true;
  let autoBlitz = true;
  let showCompass = true;
  let selectedDifficulty = "casual";
  let minimapVisible = true;
  let dpadVisible = window.innerWidth <= 820;
  let cutinTimer = null;

  // Continuous movement input
  const heldKeys = new Set();
  let joyVec = { x: 0, y: 0 };
  let joyPointerId = null;
  let stepSfxTimer = 0;
  let bumpCooldownUntil = 0;
  let warpCooldownUntil = 0;
  let stepCountAccum = 0;

  // Pointer drag / pinch tracking
  const pointers = new Map();
  let dragStart = null;
  let dragging = false;
  let lastPinchDist = null;

  const $ = (id) => document.getElementById(id);

  function renderPortraitHtml(spriteKey, sizePx = 54) {
    const meta = SPRITES[spriteKey];
    if (!meta) return "";
    const scale = sizePx / Math.max(meta.fw, meta.fh);
    const dw = Math.round(meta.fw * scale);
    const dh = Math.round(meta.fh * scale);
    const totalW = dw * meta.frames;
    return `<div class="spr-thumb" style="width:${dw}px;height:${dh}px;background-image:url('${meta.src}');background-size:${totalW}px ${dh}px;background-position:0 0;"></div>`;
  }

  function showToast(text, tone = "info") {
    const stack = $("toast-stack");
    const el = document.createElement("div");
    el.className = `toast-item tone-${tone}`;
    el.textContent = text;
    stack.appendChild(el);
    setTimeout(() => {
      el.classList.add("out");
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  function syncBgm() {
    if (!gameStarted) {
      A.playBgm("title");
      return;
    }
    if ((pendingBattle || renderer.battleAnim) && (pendingBattle?.enemyEnt || renderer.battleAnim?.enemyEnt)) {
      const ee = pendingBattle?.enemyEnt || renderer.battleAnim?.enemyEnt;
      if (ee && W.ENEMIES[ee.enemyId].isBoss) {
        A.playBgm("boss");
        return;
      }
    }
    const mDef = W.MAPS.find((m) => m.id === state.mapId);
    A.playBgm(mDef ? mDef.bgm : "cove");
  }

  function refreshHud() {
    const mDef = W.MAPS.find((m) => m.id === state.mapId);
    const eff = E.getEffectiveStats(state);
    const stance = W.STANCES[state.stance];

    $("hud-island-name").textContent = `${mDef.index}. ${mDef.name}`;
    $("hud-island-sub").textContent = mDef.subtitle;
    $("hud-island-dot").style.background = mDef.accent;
    $("hud-island-dot").style.boxShadow = `0 0 10px ${mDef.accent}`;

    $("stat-hp").textContent = state.hero.hp;
    $("stat-atk").textContent = eff.atk;
    $("stat-def").textContent = eff.def;
    $("stat-sp").textContent = `${state.hero.sp}/${state.hero.maxSp}`;
    $("stat-sp-fill").style.width = `${Math.min(100, Math.round((state.hero.sp / state.hero.maxSp) * 100))}%`;
    $("stat-dust").textContent = state.hero.dust;
    $("stat-chisel").textContent = state.hero.chisels;
    $("key-copper").textContent = state.hero.keys.copper;
    $("key-azure").textContent = state.hero.keys.azure;
    $("key-solar").textContent = state.hero.keys.solar;
    $("stat-cores").textContent = `${state.cores.length}/5`;
    $("stat-pages").textContent = `${state.pages.length}/5`;

    const undoCount = state.undoStack ? state.undoStack.length : 0;
    $("btn-undo-badge").textContent = undoCount;
    $("btn-undo").disabled = undoCount === 0 || !!renderer.battleAnim;

    const gearEl = $("hud-gear-chip");
    if (gearEl) {
      const w = E.getWeapon(state);
      const comboTxt = E.hasBlessing(state, "blade_frenzy") && state.combo > 0 ? ` · 🔥×${state.combo}` : "";
      gearEl.textContent = `⚔️ ${w.name}${comboTxt}`;
      gearEl.style.borderColor = w.color || "rgba(255,212,59,0.3)";
    }
    const blBadge = $("btn-bless-badge");
    if (blBadge) blBadge.textContent = (state.blessings || []).length;

    $("btn-stance-label").textContent = stance.name;
    $("btn-stance-dot").style.background = stance.color;

    $("joystick-wrap").classList.toggle("hidden", !dpadVisible || !gameStarted || !!renderer.battleAnim);
    $("minimap-box").classList.toggle("hidden", !minimapVisible || !gameStarted);
    $("btn-dpad").classList.toggle("active", dpadVisible);
    $("btn-minimap").classList.toggle("active", minimapVisible);
    $("btn-badges").classList.toggle("active", showBadges);
    $("btn-blitz").classList.toggle("active", autoBlitz);
    $("btn-compass").classList.toggle("active", showCompass);
    layoutMobileFloatingWidgets();
    renderMinimap();
  }

  function showSkillCutin(sk) {
    if (!sk) return;
    const el = $("skill-cutin");
    $("cutin-portrait").innerHTML = renderPortraitHtml("lumi_skill", 60);
    $("cutin-name").textContent = sk.name;
    $("cutin-sub").textContent = sk.short;
    el.style.borderColor = sk.color;
    el.classList.add("show");
    if (cutinTimer) clearTimeout(cutinTimer);
    cutinTimer = setTimeout(() => el.classList.remove("show"), 780);
  }

  function layoutMobileFloatingWidgets() {
    const mm = $("minimap-box");
    const jw = $("joystick-wrap");
    const topEl = document.querySelector(".hud-top");
    const botEl = document.querySelector(".hud-bottom");
    if (window.innerWidth <= 720 && topEl && botEl) {
      const topRect = topEl.getBoundingClientRect();
      const botRect = botEl.getBoundingClientRect();
      if (mm) mm.style.top = `${Math.ceil(topRect.bottom + 8)}px`;
      if (jw) jw.style.bottom = `${Math.ceil(window.innerHeight - botRect.top + 8)}px`;
    } else {
      if (mm) mm.style.top = "";
      if (jw) jw.style.bottom = "";
    }
  }

  function renderMinimap() {
    const mm = $("minimap-canvas");
    if (!mm || !minimapVisible) return;
    const ctx = mm.getContext("2d");
    const mDef = W.MAPS.find((m) => m.id === state.mapId);
    const mState = E.getMapState(state);
    const rows = mState.grid.length;
    const cols = mState.grid[0].length;
    const cw = mm.width;
    const ch = mm.height;
    const cell = Math.min(cw / cols, ch / rows);
    const ox = (cw - cols * cell) * 0.5;
    const oy = (ch - rows * cell) * 0.5;

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = "rgba(8, 12, 22, 0.94)";
    ctx.fillRect(0, 0, cw, ch);

    let totalLand = 0;
    let expLand = 0;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const t = mState.grid[y][x];
        if (t !== ".") totalLand++;
        const exp = E.isExplored(mState, x, y);
        if (!exp) continue;
        if (t !== ".") expLand++;

        let col = "#3b7a68";
        if (t === ".") continue;
        else if (t === "~" || t === "s" || t === "S" || t === "R" || t === "X") col = "#256a7e";
        else if (t === "m" || t === "M" || t === "n") col = "#c24e1c";
        else if (t === "f" || t === "F") col = "#4fa4c7";
        else if (t === "#") col = "#222938";
        else if (t === "%") col = "#ffd43b";
        else if (t === "P" || t === "B" || t === "b" || t === "Z") col = "#8a7b60";
        else if (t === "I") col = "#74d8f7";
        else if (t === "E") col = "#5b8f7a";
        else if (mDef.biome === "oasis") col = "#a67e46";
        else if (mDef.biome === "kiln") col = "#484452";
        else if (mDef.biome === "glacier") col = "#8ab7d1";
        else if (mDef.biome === "spire") col = "#4d5285";

        ctx.fillStyle = col;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.4, cell + 0.4);
      }
    }

    for (const ent of mState.entities) {
      if (ent.removed || !E.isExplored(mState, ent.x, ent.y)) continue;
      const px = ox + (ent.x + 0.5) * cell;
      const py = oy + (ent.y + 0.5) * cell;
      let dotR = Math.max(1.8, cell * 0.34);
      if (ent.type === "enemy") ctx.fillStyle = "#ff5a65";
      else if (ent.type === "gate") ctx.fillStyle = ent.keyType === "copper" ? "#d98448" : ent.keyType === "azure" ? "#5ce1e6" : "#ffd43b";
      else if (ent.type === "core" || ent.type === "relic" || (ent.type === "item" && (ent.kind === "weapon" || ent.kind === "shield"))) {
        ctx.fillStyle = "#ffe066";
        dotR = Math.max(2.4, cell * 0.44);
      } else if (ent.type === "pact") {
        ctx.fillStyle = "#ff4d79";
        dotR = Math.max(2.2, cell * 0.4);
      } else if (ent.type === "altar" || ent.type === "shrine") ctx.fillStyle = "#5ce1e6";
      else if (ent.type === "item" || ent.type === "chest") ctx.fillStyle = "#74c0fc";
      else if (ent.type === "npc" || ent.type === "beacon" || ent.type === "portal" || ent.type === "warp") ctx.fillStyle = "#69db7c";
      else if (ent.type === "switch" || ent.type === "prism" || ent.type === "boulder") ctx.fillStyle = "#ffa94d";
      else continue;
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Exploration Pins on Mini-Map
    const mapPins = (state.pins && state.pins[state.mapId]) || [];
    for (const pin of mapPins) {
      const px = ox + (pin.x + 0.5) * cell;
      const py = oy + (pin.y + 0.5) * cell;
      ctx.save();
      ctx.fillStyle = pin.kind === "gate" ? "#ffd43b" : pin.kind === "crack" ? "#ffa94d" : "#ff4d6d";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py - 4);
      ctx.lineTo(px + 3.5, py);
      ctx.lineTo(px, py + 4);
      ctx.lineTo(px - 3.5, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    const hx = ox + (state.pos.x + 0.5) * cell;
    const hy = oy + (state.pos.y + 0.5) * cell;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(hx, hy, Math.max(2.6, cell * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5ce1e6";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const pct = totalLand > 0 ? Math.min(100, Math.round((expLand / totalLand) * 100)) : 0;
    $("minimap-pct").textContent = `探索 ${pct}%`;
  }

  function autoSaveNow() {
    E.saveToSlot(state, "auto");
  }

  // --- Event Handler from Engine (Wires juicy visual animations!) ---
  function handleEvents(events) {
    if (!events || events.length === 0) return;
    for (const ev of events) {
      if (ev.type === "sfx") A.playSfx(ev.name);
      else if (ev.type === "toast") showToast(ev.text, ev.tone || "info");
      else if (ev.type === "battle_prompt") openBattleCard(ev.enemyEnt);
      else if (ev.type === "npc_dialog") enqueueOrRunModal(() => openNpcDialog(ev.npcId));
      else if (ev.type === "altar_prompt") enqueueOrRunModal(() => openAltarModal(ev.altarEnt));
      else if (ev.type === "pact_prompt") enqueueOrRunModal(() => openBloodPactModal(ev.pactEnt));
      else if (ev.type === "blessing_prompt") enqueueOrRunModal(() => openBlessingModal(ev.seed, ev.title));
      else if (ev.type === "story_beat") enqueueOrRunModal(() => openStorySequence(ev.storyId));
      else if (ev.type === "portal_prompt") enqueueOrRunModal(() => openPortalConfirm(ev.portal));
      else if (ev.type === "scroll") enqueueOrRunModal(() => openScrollModal(ev.page));
      else if (ev.type === "ending") enqueueOrRunModal(() => openEndingModal(ev.kind));
      else if (ev.type === "fx_gate") renderer.addGateUnlockFx(ev.x, ev.y, ev.keyType);
      else if (ev.type === "fx_crack") renderer.addCrackWallFx(ev.x, ev.y);
      else if (ev.type === "fx_pickup") renderer.addPickupFx(ev.ent);
      else if (ev.type === "fx_gear") renderer.addGearFx(ev.x, ev.y, ev.color);
      else if (ev.type === "fx_boulder") renderer.addBoulderAnim(ev.id, ev.fromX, ev.fromY, ev.toX, ev.toY);
      else if (ev.type === "fx_tile") renderer.addTileAnim(ev.x, ev.y, ev.kind, ev.delay || 0);
      else if (ev.type === "fx_beam") renderer.addBeamFx(ev.fromX, ev.fromY, ev.toX, ev.toY);
      else if (ev.type === "fx_glance") renderer.addGlanceTo(ev.x, ev.y);
      else if (ev.type === "fx_beacon") renderer.addBeaconWave(ev.x, ev.y);
      else if (ev.type === "fx_shrine") {
        renderer.lightWaves.push({ x: ev.x, y: ev.y, color: "#5ce1e6", born: performance.now(), life: 700 });
        renderer.addBurst(ev.x, ev.y, "#5ce1e6", 18);
      } else if (ev.type === "fx_warp") {
        warpCooldownUntil = performance.now() + 900;
        renderer.syncHeroImmediate(ev.to);
        renderer.lightWaves.push({ x: ev.to.x, y: ev.to.y, color: "#b197fc", born: performance.now(), life: 650 });
        smoothWaypoints = [];
      }
    }
    refreshHud();
    autoSaveNow();
  }

  function triggerInteraction(ent, pushDir) {
    if (!ent) return;
    smoothWaypoints = [];
    if (ent.type === "enemy") {
      const eDef = W.ENEMIES[ent.enemyId];
      if (autoBlitz && eDef && !eDef.isBoss) {
        const sim = E.simulateBattle(state, ent.enemyId, null);
        if (sim && sim.canWin && sim.hpLost === 0) {
          state.facing = ent.x > state.pos.x || ent.y < state.pos.y ? 1 : -1;
          const res = E.executeBattle(state, ent, null);
          if (res.ok) {
            A.playSfx("slash");
            renderer.addBlitzFx(ent, sim);
            handleEvents(res.events);
          }
          return;
        }
      }
      openBattleCard(ent);
      return;
    }
    const res = E.interactEntity(state, ent, pushDir ? pushDir.dx : 0, pushDir ? pushDir.dy : 0);
    handleEvents(res.events);
  }

  // --- Click / Tap Smooth Running ---
  function moveAlongClick(cell) {
    if (!gameStarted || activeModal || renderer.battleAnim || !cell) return;
    const mState = E.getMapState(state);
    const ents = E.getEntitiesAt(mState, cell.x, cell.y);
    const blocker = ents.find(E.isBlockingEntity);
    const ch = E.getTile(mState, cell.x, cell.y);
    const dist = Math.hypot(cell.x - state.pos.x, cell.y - state.pos.y);

    if (dist <= 1.25) {
      if (blocker) {
        if (pendingBattle && blocker.type === "enemy" && pendingBattle.enemyEnt.id === blocker.id) {
          confirmBattle();
          return;
        }
        triggerInteraction(blocker, { dx: Math.round(cell.x - state.pos.x), dy: Math.round(cell.y - state.pos.y) });
        return;
      }
      if (ch === "%") {
        const res = E.crackWallAt(state, cell.x, cell.y);
        handleEvents(res.events);
        return;
      }
    }

    if (pendingBattle) closeBattleCard();

    if (!E.isExplored(mState, cell.x, cell.y)) {
      // Allow clicking immediately adjacent unexplored frontier tile!
      if (dist <= 1.35 && E.isCellWalkable(state, mState, cell.x, cell.y)) {
        smoothWaypoints = [{ x: cell.x, y: cell.y, finalTarget: cell }];
        return;
      }
      showToast("前方被提灯外的暮色迷雾笼罩，请走近照亮！", "info");
      return;
    }

    const pts = E.findSmoothPath(state, cell.x, cell.y);
    if (!pts || pts.length === 0) {
      if (dist <= 1.25 && blocker) triggerInteraction(blocker, null);
      else showToast("暂无法抵达该位置（可能被水体、门锁或怪物阻挡）", "warn");
      return;
    }
    renderer.followHero = true;
    renderer.panX = 0;
    renderer.panY = 0;
    renderer.previewPoints = pts;
    smoothWaypoints = pts.map((p, idx) => ({
      x: p.x,
      y: p.y,
      finalTarget: idx === pts.length - 1 ? cell : null,
    }));
  }

  // --- Tactical Battle Card & Choreographed Execution ---
  function openBattleCard(enemyEnt, preSkill = null) {
    const enemy = W.ENEMIES[enemyEnt.enemyId];
    if (!enemy) return;
    if (enemyEnt.enemyId === "orrery" && !state.flags.morisDefeated) {
      showToast("请先击败钟表匠·莫瑞斯，再用星历共鸣印开启星桥！", "warn");
      return;
    }
    pendingBattle = { enemyEnt, selectedSkillId: preSkill };
    renderer.targetEnemyId = enemyEnt.id;
    syncBgm();
    renderBattleCard();
    $("battle-card").classList.remove("hidden");
  }

  function closeBattleCard() {
    pendingBattle = null;
    renderer.targetEnemyId = null;
    $("battle-card").classList.add("hidden");
    syncBgm();
  }

  function renderBattleCard() {
    if (!pendingBattle) return;
    const { enemyEnt, selectedSkillId } = pendingBattle;
    const enemy = E.getScaledEnemy(state, enemyEnt.enemyId);
    const baseSim = E.simulateBattle(state, enemyEnt.enemyId, null);
    const activeSim = E.simulateBattle(state, enemyEnt.enemyId, selectedSkillId);
    const bp = E.findAtkBreakpoint(state, enemyEnt.enemyId, selectedSkillId);

    if (baseSim && !baseSim.canWin) {
      E.setPin(state, state.mapId, enemyEnt.x, enemyEnt.y, "enemy", enemy.name);
      renderMinimap();
    }
    $("bc-pin").classList.toggle("active", E.hasPin(state, state.mapId, enemyEnt.x, enemyEnt.y));

    $("bc-portrait").innerHTML = renderPortraitHtml(enemy.sprite, 62);
    $("bc-name").textContent = enemy.name;
    $("bc-stats").textContent = `生命 ${enemy.hp} · 攻击 ${enemy.atk} · 防御 ${enemy.def}`;
    $("bc-lore").textContent = enemy.lore;

    const weakEl = $("bc-weakened");
    if (weakEl) {
      if (activeSim && activeSim.weakenedReason) {
        weakEl.textContent = `✨ 机关削弱生效：${activeSim.weakenedReason}`;
        weakEl.classList.remove("hidden");
      } else {
        weakEl.classList.add("hidden");
      }
    }

    const traitsWrap = $("bc-traits");
    traitsWrap.innerHTML = "";
    (enemy.traits || []).forEach((tid) => {
      const tr = W.TRAITS[tid];
      if (!tr) return;
      const chip = document.createElement("span");
      chip.className = "trait-pill";
      chip.style.borderColor = tr.color;
      chip.style.color = tr.color;
      chip.title = tr.desc;
      chip.textContent = `${tr.name} · ${tr.desc.split("（")[0]}`;
      traitsWrap.appendChild(chip);
    });
    if ((enemy.traits || []).length === 0) {
      traitsWrap.innerHTML = `<span class="trait-pill muted">无特殊词条</span>`;
    }

    const outEl = $("bc-outcome");
    if (!activeSim.canWin) {
      outEl.className = "bc-outcome danger";
      outEl.innerHTML = `<strong>战损预测：不可战胜 (${activeSim.reason})</strong><span>当前攻击每次 ${activeSim.heroPerHit} · 受击每次 ${activeSim.enemyPerHit}</span>`;
    } else {
      const net = activeSim.hpLost - activeSim.hpGain;
      const netTxt = net <= 0 ? `净赚 +${-net} HP` : `战损 -${net} HP`;
      outEl.className = `bc-outcome ${activeSim.hpLost === 0 ? "good" : net <= 120 ? "warn" : "high"}`;
      outEl.innerHTML = `<strong>预测：${netTxt}（${activeSim.rounds} 回合）</strong><span>掉血 ${activeSim.hpLost}${activeSim.hpGain > 0 ? ` / 回复 +${activeSim.hpGain}` : ""} · 战利 +${activeSim.dustGain}星尘 +${activeSim.spGain}SP</span>`;
    }

    $("bc-breakpoint").textContent = bp
      ? `破局提示：再提升 +${bp.atkNeeded} 攻击力，本战可少损 ${bp.savedHp} 生命`
      : "当前攻击力已接近该敌人的理想阈值";

    const skWrap = $("bc-skills");
    skWrap.innerHTML = "";
    Object.values(W.SKILLS).forEach((sk, idx) => {
      const locked = state.cores.length < sk.unlockCores;
      const cost = E.getSkillCost(state, sk.id);
      const canPay = state.hero.sp >= cost;
      const simWith = !locked ? E.simulateBattle(state, enemyEnt.enemyId, sk.id) : null;
      const saved =
        simWith && simWith.canWin && baseSim
          ? baseSim.hpLost === Infinity
            ? "破局可胜"
            : Math.max(0, (baseSim.hpLost - baseSim.hpGain) - (simWith.hpLost - simWith.hpGain))
          : 0;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `skill-btn ${selectedSkillId === sk.id ? "selected" : ""}`;
      btn.disabled = locked || !canPay;
      btn.innerHTML = `
        <div class="sk-top">
          <span>[${idx + 1}] ${sk.name}</span>
          <span class="sk-cost">${locked ? `需${sk.unlockCores}晶核` : `${cost} SP`}</span>
        </div>
        <div class="sk-sub">${locked ? sk.short : saved === "破局可胜" ? "✨ 可破防击败！" : saved > 0 ? `省 ${saved} HP` : sk.short}</div>
      `;
      btn.onclick = () => {
        A.playSfx("ui_tap");
        pendingBattle.selectedSkillId = pendingBattle.selectedSkillId === sk.id ? null : sk.id;
        renderBattleCard();
      };
      skWrap.appendChild(btn);
    });

    const fightBtn = $("bc-fight");
    fightBtn.disabled = !activeSim.canWin;
    fightBtn.textContent = activeSim.canWin ? "开始交战 (Space)" : `无法战胜 (${activeSim.reason})`;
  }

  function confirmBattle() {
    if (!pendingBattle || renderer.battleAnim) return;
    const { enemyEnt, selectedSkillId } = pendingBattle;
    const enemy = W.ENEMIES[enemyEnt.enemyId];
    const sim = E.simulateBattle(state, enemy, selectedSkillId);
    if (!sim || !sim.canWin) {
      showToast(sim ? sim.reason : "无法战斗", "warn");
      return;
    }

    state.facing = enemyEnt.x > state.pos.x || enemyEnt.y < state.pos.y ? 1 : -1;
    $("battle-card").classList.add("hidden");
    $("battle-fx-bar").classList.remove("hidden");
    $("btn-fx-speed").textContent = `${renderer.battleSpeed}×`;
    refreshHud();

    renderer.startBattleAnim(enemyEnt, sim, selectedSkillId, () => {
      $("battle-fx-bar").classList.add("hidden");
      const res = E.executeBattle(state, enemyEnt, selectedSkillId);
      pendingBattle = null;
      renderer.targetEnemyId = null;
      if (res.ok) {
        handleEvents(res.events);
      }
      syncBgm();
      refreshHud();
    }, state);
  }

  // --- Modals ---
  function enqueueOrRunModal(fn) {
    if (activeModal) {
      pendingModalQueue.push(fn);
    } else {
      fn();
    }
  }

  function openModal(id) {
    heldKeys.clear();
    smoothWaypoints = [];
    activeModal = id;
    $(id).classList.remove("hidden");
  }

  function closeModal() {
    if (!activeModal) return;
    $(activeModal).classList.add("hidden");
    activeModal = null;
    heldKeys.clear();
    if (pendingModalQueue.length > 0) {
      const nextFn = pendingModalQueue.shift();
      setTimeout(nextFn, 60);
    }
  }

  function openStorySequence(storyId = "intro") {
    const lines = W.DIALOGUES[storyId];
    if (!Array.isArray(lines) || lines.length === 0) return;
    let idx = 0;
    const renderLine = () => {
      const line = lines[idx];
      $("dlg-portrait").innerHTML = renderPortraitHtml(line.sprite, 74);
      $("dlg-speaker").textContent = line.speaker;
      $("dlg-text").textContent = line.text;
      $("dlg-actions").innerHTML = "";
      const nextBtn = document.createElement("button");
      nextBtn.className = "btn-primary";
      const lastLabel = storyId === "intro" ? "踏上萤光苔湾 ✨" : "继续前进 ✨";
      nextBtn.textContent = idx < lines.length - 1 ? "继续 ▶" : lastLabel;
      nextBtn.onclick = () => {
        A.playSfx("ui_tap");
        if (idx < lines.length - 1) {
          idx++;
          renderLine();
        } else {
          if (storyId === "intro") state.flags.introSeen = true;
          autoSaveNow();
          closeModal();
        }
      };
      $("dlg-actions").appendChild(nextBtn);
    };
    renderLine();
    openModal("dialog-modal");
  }

  function openIntroStory() {
    openStorySequence("intro");
  }

  function openBlessingModal(seed, title = "🌟 星辉祝福 · 三选一构筑") {
    const picks = E.rollBlessingChoices(state, seed);
    if (!picks || picks.length === 0) return;
    $("blessing-title").textContent = title || "🌟 星辉祝福 · 三选一构筑";
    const grid = $("blessing-grid");
    grid.innerHTML = "";
    picks.forEach((b) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "blessing-card";
      card.style.borderColor = b.color;
      card.innerHTML = `
        <div class="bl-icon">${b.icon}</div>
        <div class="bl-name" style="color:${b.color}">${b.name}</div>
        <div class="bl-desc">${b.desc}</div>
        <div class="bl-cta">点击选择此祝福 ✦</div>
      `;
      card.onclick = () => {
        const res = E.applyBlessing(state, b.id);
        renderer.lightWaves.push({ x: state.pos.x, y: state.pos.y, color: b.color, born: performance.now(), life: 880 });
        renderer.addBurst(state.pos.x, state.pos.y, b.color, 26);
        closeModal();
        if (res.ok) handleEvents(res.events);
      };
      grid.appendChild(card);
    });
    openModal("blessing-modal");
  }

  function openAltarModal(altarEnt) {
    const offer = E.getAltarOffer(state, altarEnt.tier || 1);
    $("dlg-portrait").innerHTML = renderPortraitHtml("prop_shrine", 74);
    $("dlg-speaker").textContent = `${altarEnt.name}（第 ${offer.uses + 1} 次祈愿）`;
    $("dlg-text").innerHTML = `
      <p>向星辰祈愿坛献上星尘，选择一项永久属性强化。随着祈愿次数增加，所需星尘将递增！</p>
      <p style="color:var(--gold);font-weight:700;">当前持有：🪙 ${state.hero.dust} 星尘 · 本次祈愿需：${offer.cost} 星尘</p>
    `;
    const act = $("dlg-actions");
    act.innerHTML = "";
    const choices = [
      { kind: "atk", label: `⚔️ 淬炼星刃：永久攻击 +${offer.atkGain}` },
      { kind: "def", label: `🛡️ 凝铸星盾：永久防御 +${offer.defGain}` },
      { kind: "hp",  label: `❤️ 汲取星露：回复生命 +${offer.hpGain}` },
    ];
    choices.forEach((ch) => {
      const btn = document.createElement("button");
      btn.className = "btn-shop";
      btn.disabled = state.hero.dust < offer.cost;
      btn.innerHTML = `<span>${ch.label}</span><strong>${offer.cost} 星尘</strong>`;
      btn.onclick = () => {
        const res = E.buyAltarUpgrade(state, altarEnt.tier || 1, ch.kind);
        if (res.ok) {
          renderer.lightWaves.push({ x: altarEnt.x, y: altarEnt.y, color: "#5ce1e6", born: performance.now(), life: 700 });
          renderer.addBurst(altarEnt.x, altarEnt.y, "#5ce1e6", 18);
          handleEvents(res.events);
          openAltarModal(altarEnt);
        } else {
          handleEvents(res.events);
        }
      };
      act.appendChild(btn);
    });
    const closeBtn = document.createElement("button");
    closeBtn.className = "btn-ghost";
    closeBtn.textContent = "离开祭坛";
    closeBtn.onclick = () => { A.playSfx("ui_tap"); closeModal(); };
    act.appendChild(closeBtn);
    openModal("dialog-modal");
  }

  function openBloodPactModal(pactEnt) {
    const canAfford = state.hero.hp > pactEnt.hpCost;
    $("dlg-portrait").innerHTML = renderPortraitHtml("prop_brazier", 74);
    $("dlg-speaker").textContent = `🩸 ${pactEnt.name}`;
    $("dlg-text").innerHTML = `
      <p>${pactEnt.desc}</p>
      <p style="color:${canAfford ? "#ffa8a8" : "var(--danger)"};font-weight:700;">
        当前生命：❤️ ${state.hero.hp} · 献祭后剩余：${canAfford ? state.hero.hp - pactEnt.hpCost : "生命不足（无法献祭）"}
      </p>
    `;
    const act = $("dlg-actions");
    act.innerHTML = "";
    const goBtn = document.createElement("button");
    goBtn.className = "btn-pact";
    goBtn.disabled = !canAfford;
    goBtn.textContent = canAfford ? `🩸 献祭 ${pactEnt.hpCost} HP · 签订血契` : "生命不足，暂无法献祭";
    goBtn.onclick = () => {
      const res = E.acceptBloodPact(state, pactEnt);
      renderer.lightWaves.push({ x: pactEnt.x, y: pactEnt.y, color: "#ff4d79", born: performance.now(), life: 800 });
      renderer.addBurst(pactEnt.x, pactEnt.y, "#ff4d79", 24);
      closeModal();
      handleEvents(res.events);
    };
    const cancelBtn = document.createElement("button");
    cancelBtn.className = "btn-ghost";
    cancelBtn.textContent = "暂不献祭";
    cancelBtn.onclick = () => { A.playSfx("ui_tap"); closeModal(); };
    act.appendChild(goBtn);
    act.appendChild(cancelBtn);
    openModal("dialog-modal");
  }

  function openNpcDialog(npcId) {
    const dlg = W.DIALOGUES[npcId];
    if (!dlg) return;
    $("dlg-portrait").innerHTML = renderPortraitHtml(dlg.sprite, 74);
    $("dlg-speaker").textContent = dlg.title;
    $("dlg-text").innerHTML = dlg.lines.map((l) => `<p>${l}</p>`).join("");
    const act = $("dlg-actions");
    act.innerHTML = "";

    const svc = dlg.service;
    if (svc && svc.kind === "gift_once") {
      const used = !!state.purchasedShopItems[svc.id];
      const btn = document.createElement("button");
      btn.className = "btn-primary";
      btn.disabled = used;
      btn.textContent = used ? "已收下阿獭的礼物" : svc.label;
      btn.onclick = () => {
        E.pushUndo(state);
        state.purchasedShopItems[svc.id] = true;
        const ev = [];
        E.applyReward(state, svc.reward, ev);
        A.playSfx("pickup_key");
        handleEvents(ev);
        openNpcDialog(npcId);
      };
      act.appendChild(btn);
    } else if (svc && svc.kind === "shop") {
      svc.items.forEach((it) => {
        const btn = document.createElement("button");
        btn.className = "btn-shop";
        btn.disabled = state.hero.dust < it.cost;
        btn.innerHTML = `<span>${it.label}</span><strong>${it.cost} 星尘</strong>`;
        btn.onclick = () => {
          if (state.hero.dust < it.cost) return;
          E.pushUndo(state);
          state.hero.dust -= it.cost;
          const ev = [];
          E.applyReward(state, it.effect, ev);
          A.playSfx("pickup_item");
          handleEvents(ev);
          openNpcDialog(npcId);
        };
        act.appendChild(btn);
      });
    } else if (svc && svc.kind === "decode_pages") {
      const info = document.createElement("div");
      info.className = "pages-status";
      info.textContent = `已收集星历残页：${state.pages.length} / 5`;
      act.appendChild(info);

      const btn = document.createElement("button");
      btn.className = "btn-primary";
      if (state.decodedPages) {
        btn.disabled = true;
        btn.textContent = "已铸成「星历共鸣印」";
      } else if (state.pages.length < 5) {
        btn.disabled = true;
        btn.textContent = `还差 ${5 - state.pages.length} 张残页方可共鸣`;
      } else {
        btn.textContent = "✨ 合成「星历共鸣印」（开启真结局金桥）";
        btn.onclick = () => {
          E.pushUndo(state);
          state.decodedPages = true;
          if (!state.unlockedRelics.includes("chronicle_seal")) state.unlockedRelics.push("chronicle_seal");
          if (!state.equippedRelics.includes("chronicle_seal")) {
            if (state.equippedRelics.length >= 3) state.equippedRelics[2] = "chronicle_seal";
            else state.equippedRelics.push("chronicle_seal");
          }
          state.hero.hp += 200;
          state.hero.maxHp += 200;
          A.playSfx("victory_fanfare");
          showToast("获得「星历共鸣印」！生命+200，击败莫瑞斯后将开启隐藏金桥！", "gold");
          refreshHud();
          autoSaveNow();
          openNpcDialog(npcId);
        };
      }
      act.appendChild(btn);
    }

    const closeBtn = document.createElement("button");
    closeBtn.className = "btn-ghost";
    closeBtn.textContent = "告别";
    closeBtn.onclick = () => { A.playSfx("ui_tap"); closeModal(); };
    act.appendChild(closeBtn);
    openModal("dialog-modal");
  }

  function openScrollModal(page) {
    if (!page) return;
    $("dlg-portrait").innerHTML = renderPortraitHtml("item_scroll", 68);
    $("dlg-speaker").textContent = `${page.title} (${state.pages.length}/5)`;
    $("dlg-text").innerHTML = `<p class="lore-quote">${page.text}</p>`;
    $("dlg-actions").innerHTML = `<button class="btn-primary" id="btn-scroll-ok">收入星历手册</button>`;
    $("btn-scroll-ok").onclick = () => { A.playSfx("ui_tap"); closeModal(); };
    openModal("dialog-modal");
  }

  function openPortalConfirm(portal) {
    const destDef = W.MAPS.find((m) => m.id === portal.targetMap);
    $("dlg-portrait").innerHTML = renderPortraitHtml("prop_portal", 68);
    $("dlg-speaker").textContent = portal.name;
    $("dlg-text").innerHTML = `<p>星门已共鸣！是否搭乘星海跃迁前往 <strong>${destDef.name}</strong>？</p>`;
    const act = $("dlg-actions");
    act.innerHTML = "";
    const goBtn = document.createElement("button");
    goBtn.className = "btn-primary";
    goBtn.textContent = "立即跃迁 ✨";
    goBtn.onclick = () => {
      A.playSfx("portal_warp");
      E.travelToMap(state, portal.targetMap, portal.targetPos);
      renderer.syncHeroImmediate(state.pos);
      renderer.fitToScreen();
      renderer.previewPoints = null;
      smoothWaypoints = [];
      warpCooldownUntil = performance.now() + 900;
      closeModal();
      syncBgm();
      refreshHud();
      autoSaveNow();
      showToast(`抵达 ${destDef.name}`, "info");
      const travelStory = E.checkTravelStory(state, portal.targetMap);
      if (travelStory) enqueueOrRunModal(() => openStorySequence(travelStory));
    };
    const cancelBtn = document.createElement("button");
    cancelBtn.className = "btn-ghost";
    cancelBtn.textContent = "留在此岛";
    cancelBtn.onclick = closeModal;
    act.appendChild(goBtn);
    act.appendChild(cancelBtn);
    openModal("dialog-modal");
  }

  function openCompendiumModal() {
    const mState = E.getMapState(state);
    const idsHere = Array.from(
      new Set(
        mState.entities
          .filter((e) => e.type === "enemy" && !e.removed && E.isExplored(mState, e.x, e.y))
          .map((e) => e.enemyId)
      )
    );
    const discoveredGlobal = new Set(idsHere);
    for (const m of W.MAPS) {
      const ms = state.maps[m.id];
      if (!ms || !ms.discovered) continue;
      for (const e of ms.entities) {
        if (e.type === "enemy" && E.isExplored(ms, e.x, e.y)) discoveredGlobal.add(e.enemyId);
      }
    }

    const allIds = Object.keys(W.ENEMIES);
    const sorted = [...idsHere, ...allIds.filter((id) => !idsHere.includes(id))];
    const list = $("compendium-list");
    list.innerHTML = "";
    sorted.forEach((eid) => {
      const e = W.ENEMIES[eid];
      const onMap = idsHere.includes(eid);
      const seen = discoveredGlobal.has(eid);
      const row = document.createElement("div");
      if (!seen) {
        row.className = "comp-row other";
        row.innerHTML = `
          <div class="comp-pic" style="width:48px;height:48px;display:grid;place-items:center;font-size:20px;opacity:0.5;">❓</div>
          <div class="comp-info">
            <div class="comp-head"><strong>??? 迷雾中的未知陶偶</strong></div>
            <div class="comp-nums">继续照亮群岛的未知角落即可收录其属性与弱点</div>
          </div>
        `;
        list.appendChild(row);
        return;
      }

      const sim = E.simulateBattle(state, eid, null);
      const bp = E.findAtkBreakpoint(state, eid, null);
      row.className = `comp-row ${onMap ? "here" : "other"}`;
      const lossTxt = !sim.canWin
        ? `<span class="tag-bad">☠ ${sim.reason}</span>`
        : sim.hpLost === 0
        ? `<span class="tag-good">无伤</span>`
        : `<span class="tag-warn">-${sim.hpLost} HP</span>`;
      const trHtml = (e.traits || [])
        .map((t) => `<span class="mini-trait" style="color:${W.TRAITS[t].color}">${W.TRAITS[t].name}</span>`)
        .join("");

      row.innerHTML = `
        <div class="comp-pic">${renderPortraitHtml(e.sprite, 48)}</div>
        <div class="comp-info">
          <div class="comp-head">
            <strong>${e.name}</strong>
            ${onMap ? '<span class="here-badge">本岛可见</span>' : ""}
            ${lossTxt}
          </div>
          <div class="comp-nums">生命 ${e.hp} · 攻 ${e.atk} · 防 ${e.def} · 赏金 ${e.dust}尘 ${trHtml}</div>
          <div class="comp-bp">${bp ? `再+${bp.atkNeeded}攻可减损 ${bp.savedHp} HP` : "已达最佳破防"}</div>
        </div>
      `;
      list.appendChild(row);
    });
    openModal("compendium-modal");
  }

  function openRelicsModal() {
    const gearWrap = $("build-gear-row");
    if (gearWrap) {
      const w = E.getWeapon(state);
      const s = E.getShield(state);
      gearWrap.innerHTML = `
        <div class="gear-card" style="border-color:${w.color}">
          <div class="gear-kicker">主手神兵 · 第 ${w.tier} 阶</div>
          <div class="gear-name" style="color:${w.color}">⚔️ ${w.name}</div>
          <div class="gear-perk">${w.perk}</div>
        </div>
        <div class="gear-card" style="border-color:${s.color}">
          <div class="gear-kicker">副手护盾 · 第 ${s.tier} 阶</div>
          <div class="gear-name" style="color:${s.color}">🛡️ ${s.name}</div>
          <div class="gear-perk">${s.perk}</div>
        </div>
      `;
    }

    const blWrap = $("build-blessings-list");
    const blLabel = $("build-blessings-label");
    if (blWrap && blLabel) {
      const owned = state.blessings || [];
      blLabel.textContent = `星辉祝福 (${owned.length}/12)${E.hasBlessing(state, "blade_frenzy") ? ` · 当前连斩 🔥×${state.combo || 0}` : ""}`;
      if (owned.length === 0) {
        blWrap.innerHTML = `<span style="font-size:12px;color:var(--muted);">开启带金环的「星辉祝福箱」、取得星辉晶核或签订特定血契，即可进行三选一流派构筑！</span>`;
      } else {
        blWrap.innerHTML = owned
          .map((id) => {
            const b = W.BLESSINGS[id];
            if (!b) return "";
            return `<div class="blessing-pill" style="border-color:${b.color};color:#f4f7ff;"><strong>${b.icon} ${b.name}</strong>：${b.desc}</div>`;
          })
          .join("");
      }
    }

    const stWrap = $("stance-list");
    stWrap.innerHTML = "";
    Object.values(W.STANCES).forEach((st) => {
      const btn = document.createElement("button");
      btn.className = `stance-card ${state.stance === st.id ? "active" : ""}`;
      btn.innerHTML = `
        <div class="st-title"><span class="dot" style="background:${st.color}"></span>${st.name}</div>
        <div class="st-desc">${st.desc}</div>
      `;
      btn.onclick = () => {
        A.playSfx("ui_tap");
        state.stance = st.id;
        refreshHud();
        autoSaveNow();
        openRelicsModal();
      };
      stWrap.appendChild(btn);
    });

    const relWrap = $("relic-grid");
    relWrap.innerHTML = "";
    $("relic-slots-label").textContent = `已装备 (${state.equippedRelics.length}/3)`;
    Object.values(W.RELICS).forEach((r) => {
      const unlocked = state.unlockedRelics.includes(r.id);
      const equipped = state.equippedRelics.includes(r.id);
      const card = document.createElement("button");
      card.className = `relic-card ${equipped ? "equipped" : ""} ${unlocked ? "" : "locked"}`;
      card.disabled = !unlocked;
      card.innerHTML = `
        <div class="rel-name">${unlocked ? r.name : "??? 未发现遗物"} ${equipped ? "★ 已装备" : ""}</div>
        <div class="rel-desc">${unlocked ? r.desc : `隐藏于「${W.MAPS.find((m) => m.id === r.biome).name}」`}</div>
      `;
      card.onclick = () => {
        if (!unlocked) return;
        A.playSfx("ui_tap");
        if (equipped) state.equippedRelics = state.equippedRelics.filter((x) => x !== r.id);
        else {
          if (state.equippedRelics.length >= 3) state.equippedRelics.shift();
          state.equippedRelics.push(r.id);
        }
        refreshHud();
        autoSaveNow();
        openRelicsModal();
      };
      relWrap.appendChild(card);
    });
    openModal("relics-modal");
  }

  function openArchipelagoModal() {
    const grid = $("archipelago-grid");
    grid.innerHTML = "";
    W.MAPS.forEach((m) => {
      const ms = state.maps[m.id];
      const isCurrent = state.mapId === m.id;
      const canWarp = ms.discovered || ms.beaconLit || isCurrent;
      const remItems = ms.entities.filter((e) => !e.removed && ["item", "relic", "chest", "core"].includes(e.type)).length;
      const remEnemies = ms.entities.filter((e) => !e.removed && e.type === "enemy").length;

      const card = document.createElement("div");
      card.className = `island-card ${isCurrent ? "current" : ""} ${canWarp ? "" : "locked"}`;
      card.style.borderColor = isCurrent ? m.accent : "";
      card.innerHTML = `
        <div class="isl-top">
          <span class="isl-badge" style="background:${m.accent}">${m.index}</span>
          <div>
            <strong>${m.name}</strong>
            <div class="isl-sub">${ms.beaconLit ? "✨ 星灯已点亮" : canWarp ? "已探索" : "尚未抵达"}</div>
          </div>
        </div>
        <div class="isl-stats">剩余敌人 ${remEnemies} · 未拾宝藏 ${remItems}</div>
      `;
      const btn = document.createElement("button");
      btn.className = "btn-primary small";
      btn.disabled = !canWarp || isCurrent;
      btn.textContent = isCurrent ? "当前所在" : canWarp ? "星海瞬移" : "需乘星门解锁";
      btn.onclick = () => {
        A.playSfx("portal_warp");
        E.travelToMap(state, m.id);
        renderer.syncHeroImmediate(state.pos);
        renderer.fitToScreen();
        renderer.previewPoints = null;
        smoothWaypoints = [];
        closeModal();
        syncBgm();
        refreshHud();
        autoSaveNow();
        showToast(`瞬移抵达 ${m.name}`, "info");
        const travelStory = E.checkTravelStory(state, m.id);
        if (travelStory) enqueueOrRunModal(() => openStorySequence(travelStory));
      };
      card.appendChild(btn);
      grid.appendChild(card);
    });
    openModal("map-modal");
  }

  function openSaveModal() {
    const slotWrap = $("save-slots-list");
    slotWrap.innerHTML = "";
    const slotLabels = { auto: "自动存档", slot_1: "存档槽 1", slot_2: "存档槽 2", slot_3: "存档槽 3" };
    E.listSlots().forEach((sl) => {
      const row = document.createElement("div");
      row.className = "save-slot-row";
      const diffTag = sl.difficulty === "classic" ? "经典" : "休闲";
      const timeTxt = sl.empty ? "空槽位" : `[${diffTag}] ${sl.mapName} · HP ${sl.hp} · 晶核 ${sl.cores}/5 · ${new Date(sl.savedAt).toLocaleTimeString()}`;
      row.innerHTML = `
        <div>
          <strong>${slotLabels[sl.id]}</strong>
          <div class="slot-meta">${timeTxt}</div>
        </div>
        <div class="slot-btns"></div>
      `;
      const btns = row.querySelector(".slot-btns");
      if (sl.id !== "auto") {
        const bSave = document.createElement("button");
        bSave.className = "btn-ghost small";
        bSave.textContent = "保存";
        bSave.onclick = () => {
          A.playSfx("ui_tap");
          E.saveToSlot(state, sl.id);
          showToast(`已保存到 ${slotLabels[sl.id]}`, "good");
          openSaveModal();
        };
        btns.appendChild(bSave);
      }
      if (!sl.empty) {
        const bLoad = document.createElement("button");
        bLoad.className = "btn-primary small";
        bLoad.textContent = "读取";
        bLoad.onclick = () => {
          const loaded = E.loadFromSlot(sl.id);
          if (loaded) {
            state = loaded;
            gameStarted = true;
            $("title-overlay").classList.add("hidden");
            renderer.syncHeroImmediate(state.pos);
            renderer.fitToScreen();
            closeModal();
            syncBgm();
            refreshHud();
            showToast(`已读取 ${slotLabels[sl.id]}`, "info");
          }
        };
        btns.appendChild(bLoad);
      }
      slotWrap.appendChild(row);
    });

    $("save-code-box").value = E.exportSaveCode(state);
    openModal("save-modal");
  }

  function openEndingModal(kind) {
    A.playSfx("victory_fanfare");
    const isTrue = kind === "true";
    $("end-title").textContent = isTrue ? "✨ 真结局 · 永恒黎明" : "🌟 普通结局 · 星历重启";
    $("end-portrait").innerHTML = renderPortraitHtml(isTrue ? "boss_orrery" : "boss_moris", 84);
    $("end-body").innerHTML = isTrue
      ? `<p>五张残页化作金色星轨环绕观星台，克罗诺斯星象仪的齿轮重新温和运转。莫瑞斯摘下单片镜，看着流动起来的云海与潮汐露出了释然的微笑。</p>
         <p>「谢谢你，露米。原来流动的时间，比永恒的静止美得多。」</p>`
      : `<p>你击败了执拗的钟表匠莫瑞斯，将五枚星辉晶核归位！星陶群岛的微风与浪花重新流淌起来。</p>
         <p class="hint">（提示：集齐五岛暗墙中的 5 张「星历残页」并请观星老龟铸成共鸣印，可开启观星台北侧金桥迎接真结局！）</p>`;
    $("end-stats").textContent = `总步数 ${state.stats.steps} · 战捷 ${state.stats.battles} · 回溯 ${state.stats.rewinds} · 技能 ${state.stats.skillsUsed} · 晶核 ${state.cores.length}/5 · 残页 ${state.pages.length}/5`;
    openModal("ending-modal");
  }

  // --- Wire UI Events ---
  function bindEvents() {
    $("btn-continue").onclick = () => {
      A.ensureContext();
      A.playSfx("ui_tap");
      gameStarted = true;
      $("title-overlay").classList.add("hidden");
      renderer.syncHeroImmediate(state.pos);
      renderer.fitToScreen();
      syncBgm();
      refreshHud();
      if (!state.flags.introSeen) openIntroStory();
    };

    $("btn-new-game").onclick = () => {
      A.ensureContext();
      A.playSfx("ui_tap");
      state = E.createNewState(selectedDifficulty);
      autoSaveNow();
      gameStarted = true;
      $("title-overlay").classList.add("hidden");
      renderer.syncHeroImmediate(state.pos);
      renderer.fitToScreen();
      syncBgm();
      refreshHud();
      openIntroStory();
    };

    document.querySelectorAll("#diff-picker .diff-opt").forEach((btn) => {
      btn.onclick = () => {
        A.playSfx("ui_tap");
        selectedDifficulty = btn.dataset.diff === "classic" ? "classic" : "casual";
        document.querySelectorAll("#diff-picker .diff-opt").forEach((b) => b.classList.toggle("active", b === btn));
      };
    });

    $("btn-title-import").onclick = () => {
      A.ensureContext();
      A.playSfx("ui_tap");
      openSaveModal();
    };

    $("btn-undo").onclick = () => {
      if (renderer.battleAnim) return;
      if (E.popUndo(state)) {
        A.playSfx("rewind_whoosh");
        smoothWaypoints = [];
        closeBattleCard();
        renderer.syncHeroImmediate(state.pos);
        renderer.addPopup(state.pos.x, state.pos.y, "时光回溯 ↺", "#74c0fc");
        refreshHud();
        autoSaveNow();
      }
    };

    $("btn-stance").onclick = () => {
      A.playSfx("ui_tap");
      const order = ["vanguard", "aegis", "alchemist"];
      state.stance = order[(order.indexOf(state.stance) + 1) % order.length];
      const st = W.STANCES[state.stance];
      showToast(`噗噗切换姿态：${st.name}（${st.short}）`, "info");
      refreshHud();
      autoSaveNow();
    };

    $("btn-relics").onclick = () => { A.playSfx("ui_tap"); openRelicsModal(); };
    $("btn-compendium").onclick = () => { A.playSfx("ui_tap"); openCompendiumModal(); };
    $("btn-map").onclick = () => { A.playSfx("ui_tap"); openArchipelagoModal(); };
    $("btn-save").onclick = () => { A.playSfx("ui_tap"); openSaveModal(); };
    $("btn-audio").onclick = () => {
      A.playSfx("ui_tap");
      $("rng-bgm").value = Math.round(A.bgmVol * 100);
      $("rng-sfx").value = Math.round(A.sfxVol * 100);
      $("btn-mute").textContent = A.muted ? "🔇 已静音（点击恢复）" : "🔊 音效开启中";
      openModal("audio-modal");
    };

    $("btn-badges").onclick = () => { A.playSfx("ui_tap"); showBadges = !showBadges; renderer.showBadges = showBadges; refreshHud(); };
    $("btn-blitz").onclick = () => {
      A.playSfx("ui_tap");
      autoBlitz = !autoBlitz;
      showToast(autoBlitz ? "已开启「无伤速杀」：零战损小怪将一刀秒杀" : "已关闭「无伤速杀」：所有怪物均打开演算卡", "info");
      refreshHud();
    };
    $("btn-compass").onclick = () => {
      A.playSfx("ui_tap");
      showCompass = !showCompass;
      renderer.showCompass = showCompass;
      refreshHud();
    };
    $("btn-dpad").onclick = () => { A.playSfx("ui_tap"); dpadVisible = !dpadVisible; refreshHud(); };
    $("btn-minimap").onclick = () => { A.playSfx("ui_tap"); minimapVisible = !minimapVisible; refreshHud(); };
    $("btn-center-hero").onclick = () => { A.playSfx("ui_tap"); renderer.centerOnHero(); };

    $("bc-pin").onclick = () => {
      if (!pendingBattle) return;
      A.playSfx("ui_tap");
      const ent = pendingBattle.enemyEnt;
      const eDef = W.ENEMIES[ent.enemyId];
      const pinned = E.togglePin(state, state.mapId, ent.x, ent.y, "enemy", eDef.name);
      $("bc-pin").classList.toggle("active", pinned);
      showToast(pinned ? `已在雷达小地图标记「${eDef.name}」` : "已取消地图标记", "info");
      renderMinimap();
      autoSaveNow();
    };

    $("btn-fx-speed").onclick = () => {
      renderer.battleSpeed = renderer.battleSpeed === 1 ? 2 : 1;
      $("btn-fx-speed").textContent = `${renderer.battleSpeed}×`;
    };
    $("btn-fx-skip").onclick = () => renderer.skipBattleAnim();

    $("minimap-canvas").addEventListener("click", (e) => {
      const mm = $("minimap-canvas");
      const rect = mm.getBoundingClientRect();
      const mState = E.getMapState(state);
      const rows = mState.grid.length;
      const cols = mState.grid[0].length;
      const cell = Math.min(rect.width / cols, rect.height / rows);
      const ox = (rect.width - cols * cell) * 0.5;
      const oy = (rect.height - rows * cell) * 0.5;
      const gx = Math.floor((e.clientX - rect.left - ox) / cell);
      const gy = Math.floor((e.clientY - rect.top - oy) / cell);
      if (gx >= 0 && gx < cols && gy >= 0 && gy < rows && E.isExplored(mState, gx, gy)) {
        renderer.followHero = false;
        renderer.panX = 0;
        renderer.panY = 0;
        renderer.camIsoX = (gx - gy) * 64;
        renderer.camIsoY = (gx + gy) * 32;
      }
    });

    $("btn-zoom-in").onclick = () => { renderer.zoom = Math.min(1.85, renderer.zoom * 1.15); };
    $("btn-zoom-out").onclick = () => { renderer.zoom = Math.max(0.55, renderer.zoom / 1.15); };
    $("btn-zoom-reset").onclick = () => { renderer.fitToScreen(); };

    $("bc-close").onclick = () => { A.playSfx("ui_tap"); closeBattleCard(); };
    $("bc-fight").onclick = confirmBattle;

    $("rng-bgm").oninput = (e) => A.setBgmVol(Number(e.target.value) / 100);
    $("rng-sfx").oninput = (e) => A.setSfxVol(Number(e.target.value) / 100);
    $("btn-mute").onclick = () => {
      const m = A.toggleMute();
      $("btn-mute").textContent = m ? "🔇 已静音（点击恢复）" : "🔊 音效开启中";
    };

    $("btn-export-json").onclick = () => {
      const blob = new Blob([E.exportSaveJson(state)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lumina_save_${state.mapId}_${Date.now()}.lumina.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("已导出 .lumina.json 存档文件", "good");
    };

    $("btn-copy-code").onclick = async () => {
      try {
        await navigator.clipboard.writeText($("save-code-box").value);
        showToast("存档码已复制到剪贴板！", "good");
      } catch (e) {
        $("save-code-box").select();
        document.execCommand("copy");
        showToast("已选中并尝试复制存档码", "info");
      }
    };

    $("btn-import-code").onclick = () => {
      const res = E.importSaveString($("import-code-box").value);
      if (!res.ok) { showToast(res.error, "warn"); return; }
      state = res.state;
      gameStarted = true;
      $("title-overlay").classList.add("hidden");
      renderer.syncHeroImmediate(state.pos);
      renderer.fitToScreen();
      closeModal();
      syncBgm();
      refreshHud();
      autoSaveNow();
      showToast("存档导入成功！", "good");
    };

    $("file-import-json").onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = E.importSaveString(reader.result);
        if (!res.ok) { showToast(res.error, "warn"); return; }
        state = res.state;
        gameStarted = true;
        $("title-overlay").classList.add("hidden");
        renderer.syncHeroImmediate(state.pos);
        renderer.fitToScreen();
        closeModal();
        syncBgm();
        refreshHud();
        autoSaveNow();
        showToast("JSON 存档文件导入成功！", "good");
      };
      reader.readAsText(f);
      e.target.value = "";
    };

    $("btn-end-continue").onclick = closeModal;
    $("btn-end-restart").onclick = () => { closeModal(); $("btn-new-game").click(); };
    document.querySelectorAll("[data-close-modal]").forEach((b) => {
      b.onclick = () => { A.playSfx("ui_tap"); closeModal(); };
    });

    // 360° Analog Virtual Joystick
    const jWrap = $("joystick-wrap");
    const jKnob = $("joystick-knob");
    const updateJoy = (clientX, clientY) => {
      const rect = jWrap.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = rect.width * 0.36;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) {
        dx = (dx / d) * maxR;
        dy = (dy / d) * maxR;
      }
      jKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      const norm = Math.min(1, d / maxR);
      if (norm < 0.14) {
        joyVec = { x: 0, y: 0 };
      } else {
        joyVec = { x: (dx / Math.max(1, d)) * norm, y: (dy / Math.max(1, d)) * norm };
      }
    };

    jWrap.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      joyPointerId = e.pointerId;
      jWrap.setPointerCapture(e.pointerId);
      smoothWaypoints = [];
      updateJoy(e.clientX, e.clientY);
    });
    jWrap.addEventListener("pointermove", (e) => {
      if (e.pointerId === joyPointerId) updateJoy(e.clientX, e.clientY);
    });
    const resetJoy = (e) => {
      if (e.pointerId === joyPointerId) {
        joyPointerId = null;
        joyVec = { x: 0, y: 0 };
        jKnob.style.transform = "translate(0px, 0px)";
      }
    };
    jWrap.addEventListener("pointerup", resetJoy);
    jWrap.addEventListener("pointercancel", resetJoy);

    // Keyboard Free-Running + Hotkeys
    window.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT")) return;
      if (!gameStarted) return;

      if (e.key === "Escape") {
        if (activeModal && activeModal !== "blessing-modal") closeModal();
        else if (pendingBattle) closeBattleCard();
        return;
      }
      if (activeModal) return;

      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        e.preventDefault();
        heldKeys.add(k);
        smoothWaypoints = [];
        return;
      }

      if (k === "c") { renderer.centerOnHero(); }
      else if (k === "z") { $("btn-undo").click(); }
      else if (k === "m") { $("btn-map").click(); }
      else if (k === "b") { $("btn-compendium").click(); }
      else if (e.key === " " && pendingBattle) { e.preventDefault(); confirmBattle(); }
      else if (["1", "2", "3", "4"].includes(e.key) && pendingBattle) {
        const keys = Object.keys(W.SKILLS);
        const sid = keys[Number(e.key) - 1];
        const cost = E.getSkillCost(state, sid);
        if (state.hero.sp >= cost && state.cores.length >= W.SKILLS[sid].unlockCores) {
          pendingBattle.selectedSkillId = pendingBattle.selectedSkillId === sid ? null : sid;
          renderBattleCard();
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      heldKeys.delete(e.key.toLowerCase());
    });
    window.addEventListener("blur", () => {
      heldKeys.clear();
      joyVec = { x: 0, y: 0 };
      jKnob.style.transform = "translate(0px, 0px)";
    });

    // Canvas Pointer & Pinch-Zoom
    canvas.addEventListener("pointerdown", (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        dragStart = { x: e.clientX, y: e.clientY, panX: renderer.panX, panY: renderer.panY };
        dragging = false;
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist) renderer.zoom = Math.max(0.55, Math.min(1.85, renderer.zoom * (d / lastPinchDist)));
        lastPinchDist = d;
        return;
      }
      if (dragStart && pointers.size === 1) {
        const moved = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
        if (moved > 8) {
          dragging = true;
          renderer.followHero = false;
          renderer.panX = dragStart.panX + (e.clientX - dragStart.x);
          renderer.panY = dragStart.panY + (e.clientY - dragStart.y);
        }
      } else if (gameStarted && !activeModal && !renderer.battleAnim) {
        const cell = renderer.screenToGrid(e.clientX, e.clientY, E.getMapState(state));
        const mState = E.getMapState(state);
        if (cell && E.isExplored(mState, cell.x, cell.y)) {
          renderer.hoverCell = cell;
          renderer.previewPoints = E.findSmoothPath(state, cell.x, cell.y);
        } else {
          renderer.hoverCell = null;
          renderer.previewPoints = null;
        }
      }
    });

    const endPointer = (e) => {
      const wasDragging = dragging;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinchDist = null;
      if (pointers.size === 0) {
        if (!wasDragging && gameStarted && !activeModal && !renderer.battleAnim) {
          const cell = renderer.screenToGrid(e.clientX, e.clientY, E.getMapState(state));
          if (cell) moveAlongClick(cell);
        }
        dragStart = null;
        dragging = false;
      }
    };
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.09 : 0.92;
        renderer.zoom = Math.max(0.55, Math.min(1.85, renderer.zoom * factor));
      },
      { passive: false }
    );

    let lastIsMobile = window.innerWidth <= 820;
    window.addEventListener("resize", () => {
      const nowMobile = window.innerWidth <= 820;
      if (nowMobile !== lastIsMobile) {
        dpadVisible = nowMobile;
        lastIsMobile = nowMobile;
      }
      if (gameStarted) {
        renderer.fitToScreen();
        refreshHud();
      }
    });
  }

  function computeKeyboardScreenVec() {
    let sx = 0;
    let sy = 0;
    if (heldKeys.has("w") || heldKeys.has("arrowup")) sy -= 1;
    if (heldKeys.has("s") || heldKeys.has("arrowdown")) sy += 1;
    if (heldKeys.has("a") || heldKeys.has("arrowleft")) sx -= 1;
    if (heldKeys.has("d") || heldKeys.has("arrowright")) sx += 1;
    return { sx, sy };
  }

  function playTerrainFootstep(tileChar) {
    const mId = state.mapId;
    if (tileChar === "I" || mId === "glacier") A.playSfx("step_ice");
    else if (tileChar === "B" || tileChar === "b") A.playSfx("step_wood");
    else if (mId === "oasis") A.playSfx("step_sand");
    else if (mId === "kiln" || mId === "spire") A.playSfx("step_stone");
    else A.playSfx("step_grass");
  }

  // --- Main Continuous Simulation & Render Loop ---
  let lastFrame = performance.now();
  function frame(now) {
    const dtMs = Math.min(50, now - lastFrame);
    const dtSec = dtMs / 1000;
    lastFrame = now;

    let runningNow = false;

    if (gameStarted && !activeModal && !renderer.battleAnim) {
      // 1. Check Keyboard or 360° Analog Joystick velocity
      const kb = computeKeyboardScreenVec();
      let worldVel = null;
      if (kb.sx !== 0 || kb.sy !== 0) {
        worldVel = renderer.screenVecToWorldVec(kb.sx, kb.sy);
      } else if (Math.hypot(joyVec.x, joyVec.y) > 0.14) {
        worldVel = renderer.screenVecToWorldVec(joyVec.x, joyVec.y);
      }

      if (worldVel) {
        if (pendingBattle) closeBattleCard();
        renderer.followHero = true;
        renderer.panX = 0;
        renderer.panY = 0;
        const mv = E.moveContinuous(state, worldVel.vx, worldVel.vy, dtSec);
        if (mv.moved) {
          runningNow = true;
          stepCountAccum += mv.movedDist;
          if (stepCountAccum >= 1) {
            state.stats.steps++;
            stepCountAccum -= 1;
            autoSaveNow();
          }
          stepSfxTimer += dtMs;
          if (stepSfxTimer >= 230) {
            stepSfxTimer = 0;
            playTerrainFootstep(mv.tileChar);
          }
        }
        if (mv.events && mv.events.length) {
          // filter warp during cooldown
          const filtered = mv.events.filter((e) => !(e.type === "fx_warp" && now < warpCooldownUntil));
          handleEvents(filtered);
        }
        if (!mv.warped && now > bumpCooldownUntil) {
          if (mv.bumpedEntity) {
            bumpCooldownUntil = now + 380;
            triggerInteraction(mv.bumpedEntity, mv.pushDir);
          } else if (mv.bumpedCrack) {
            bumpCooldownUntil = now + 380;
            const res = E.crackWallAt(state, mv.bumpedCrack.x, mv.bumpedCrack.y);
            handleEvents(res.events);
          }
        }
        refreshHud();
      } else if (smoothWaypoints.length > 0) {
        // 2. Smooth Click-Path Waypoint Running
        const wp = smoothWaypoints[0];
        const dx = wp.x - state.pos.x;
        const dy = wp.y - state.pos.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.14) {
          const ft = wp.finalTarget;
          smoothWaypoints.shift();
          if (smoothWaypoints.length === 0) {
            renderer.previewPoints = null;
            if (ft) {
              const mState = E.getMapState(state);
              const blocker = E.getEntitiesAt(mState, ft.x, ft.y).find(E.isBlockingEntity);
              if (blocker && Math.hypot(blocker.x - state.pos.x, blocker.y - state.pos.y) <= 1.3) {
                triggerInteraction(blocker, null);
              } else if (E.getTile(mState, ft.x, ft.y) === "%" && Math.hypot(ft.x - state.pos.x, ft.y - state.pos.y) <= 1.3) {
                const res = E.crackWallAt(state, ft.x, ft.y);
                handleEvents(res.events);
              }
            }
          }
        } else {
          const mv = E.moveContinuous(state, dx / d, dy / d, dtSec);
          if (mv.moved) {
            runningNow = true;
            stepCountAccum += mv.movedDist;
            if (stepCountAccum >= 1) {
              state.stats.steps++;
              stepCountAccum -= 1;
              autoSaveNow();
            }
            stepSfxTimer += dtMs;
            if (stepSfxTimer >= 230) {
              stepSfxTimer = 0;
              playTerrainFootstep(mv.tileChar);
            }
          } else {
            smoothWaypoints = [];
            renderer.previewPoints = null;
            if (mv.bumpedEntity) triggerInteraction(mv.bumpedEntity, mv.pushDir);
            else if (mv.bumpedCrack) handleEvents(E.crackWallAt(state, mv.bumpedCrack.x, mv.bumpedCrack.y).events);
          }
          if (mv.events && mv.events.length) handleEvents(mv.events);
          refreshHud();
        }
      }
    }

    renderer.heroVis.running = runningNow;
    renderer.render(state, now);
    requestAnimationFrame(frame);
  }

  function boot() {
    const hasAuto = !!E.loadFromSlot("auto");
    $("btn-continue").classList.toggle("hidden", !hasAuto);

    renderer.onSkillCutin = showSkillCutin;
    bindEvents();
    renderer.syncHeroImmediate(state.pos);
    renderer.fitToScreen();

    renderer.preloadAll((done, total) => {
      const pct = Math.round((done / Math.max(1, total)) * 100);
      $("load-bar-fill").style.width = `${pct}%`;
      $("load-text").textContent = `正在烘焙星陶微缩岛屿... ${pct}%`;
    }).then(() => {
      $("loading-banner").classList.add("hidden");
      $("title-actions").classList.remove("hidden");
      refreshHud();
      requestAnimationFrame(frame);
    });
  }

  boot();
})();
