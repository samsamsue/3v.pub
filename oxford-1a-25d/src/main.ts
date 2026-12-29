import './styles.css';
import { UNIT_BOOKS, getUnitBook, type SceneHotspot, type StoryEpisode, type UnitEpisodeBook } from './data/episodes';
import { audioEngine } from './engine/audio';
import { ParticleEngine } from './engine/particles';
import { rhythmEngine } from './engine/rhythm';
import { getWeakItems, loadStore, recordResult, saveStore, type MasteryStore } from './engine/mastery';
import { icon } from './ui/icons';

type AppTab = 'story' | 'builder' | 'chant';

function escXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

class Unified3DStorybookApp {
  private root: HTMLElement;
  private store: MasteryStore;
  private particles: ParticleEngine | null = null;

  private tab: AppTab = 'story';
  private epIndex = 0;
  private activeHotspot: SceneHotspot | null = null;
  private episodeTriggered = false;
  private stopTaps = 0;
  private episodeFeedback: { text: string; ok: boolean } | null = null;
  private magicBurstTimer: number | null = null;

  private puzzleIndex = 0;
  private pickedBlockIds: string[] = [];
  private puzzleHint: string | null = null;
  private puzzleSolved = false;

  private chantPlaying = false;
  private chantBpm = 92;
  private chantLine = -1;
  private clapCombo = 0;

  private modal: 'none' | 'units' | 'sentences' | 'garden' = 'none';

  // Subtle 2.5D parallax camera drift driven by mouse / gyroscope
  private targetX = 0;
  private targetY = 0;
  private curX = 0;
  private curY = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.store = loadStore();
    this.mount();
    this.render();
    this.startParallaxLoop();
  }

  private get unit(): UnitEpisodeBook {
    return getUnitBook(this.store.currentUnitId);
  }

  private get episode(): StoryEpisode {
    return this.unit.episodes[this.epIndex] || this.unit.episodes[0];
  }

  private get activeSceneImg(): string {
    const ep = this.episode;
    if (this.episodeTriggered && ep.sceneImgAfter) {
      return ep.sceneImgAfter;
    }
    return ep.sceneImg;
  }

  private get activeSceneVideo(): string | undefined {
    const ep = this.episode;
    if (this.episodeTriggered && ep.videoUrlAfter) {
      return ep.videoUrlAfter;
    }
    return ep.videoUrl;
  }

  private mount(): void {
    this.root.innerHTML = `
      <div class="app-stage" id="app-stage">
        <div class="ambient-backdrop" id="ambient-backdrop" aria-hidden="true"></div>
        <div class="cinema-viewport" id="cinema-viewport">
          <div class="scene-media-pan" id="scene-media-pan">
            <img class="scene-media" id="scene-img" alt="" draggable="false" />
            <video class="scene-media scene-video" id="scene-video" autoplay loop muted playsinline preload="auto"></video>
            <div class="hotspots-layer" id="hotspots-layer"></div>
          </div>
          <div class="scene-vignette" aria-hidden="true"></div>
        </div>
        <div class="sunbeams-overlay" aria-hidden="true"></div>
        <div class="floating-leaves" aria-hidden="true">
          <span></span><span></span><span></span><span></span><span></span><span></span>
        </div>
        <canvas class="fx-canvas" id="fx-canvas"></canvas>
        <header class="top-bar" id="top-bar"></header>
        <div class="cartoon-title-wrap" id="cartoon-title-wrap"></div>
        <div class="mobile-word-strip" id="mobile-word-strip"></div>
        <div class="overlay-sheet-wrap" id="overlay-sheet-wrap"></div>
        <section class="story-dock" id="story-dock"></section>
        <div id="modal-root"></div>
      </div>
    `;

    this.particles = new ParticleEngine(document.getElementById('fx-canvas') as HTMLCanvasElement);

    window.addEventListener(
      'pointermove',
      (e) => {
        this.targetX = (e.clientX / window.innerWidth - 0.5) * 2;
        this.targetY = (e.clientY / window.innerHeight - 0.5) * 2;
      },
      { passive: true }
    );
    window.addEventListener(
      'deviceorientation',
      (e) => {
        if (e.gamma === null && e.beta === null) return;
        this.targetX = Math.max(-1, Math.min(1, (e.gamma ?? 0) / 28));
        this.targetY = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 25));
      },
      { passive: true }
    );
    window.addEventListener('resize', () => this.syncHotspotFrame(), { passive: true });
  }

  /**
   * Align .hotspots-layer pixel-for-pixel with the actual rendered 4:3 (1024x768) image box
   * inside .cinema-viewport so hotspot percentages NEVER drift on desktop or mobile!
   */
  private syncHotspotFrame(): void {
    const vp = document.getElementById('cinema-viewport');
    const layer = document.getElementById('hotspots-layer');
    if (!vp || !layer) return;

    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (!vw || !vh) return;

    const imgRatio = 4 / 3;
    const vpRatio = vw / vh;
    const isPortraitMobile = window.innerWidth <= 780 && window.innerHeight > window.innerWidth;

    if (isPortraitMobile) {
      // On mobile portrait, .cinema-viewport itself has aspect-ratio: 4 / 3 -> exact 1:1 fit!
      layer.style.left = '0px';
      layer.style.top = '0px';
      layer.style.width = `${vw}px`;
      layer.style.height = `${vh}px`;
      return;
    }

    // Desktop object-fit: cover + object-position: center 44%
    let rw: number;
    let rh: number;
    if (vpRatio > imgRatio) {
      rw = vw;
      rh = vw / imgRatio;
    } else {
      rh = vh;
      rw = vh * imgRatio;
    }
    const left = (vw - rw) * 0.5;
    const top = (vh - rh) * 0.44;
    layer.style.left = `${left}px`;
    layer.style.top = `${top}px`;
    layer.style.width = `${rw}px`;
    layer.style.height = `${rh}px`;
  }

  private startParallaxLoop(): void {
    const tick = () => {
      const t = performance.now() * 0.00055;
      const isMobile = window.innerWidth <= 780;
      const dx = this.targetX || Math.sin(t) * 0.2;
      const dy = this.targetY || Math.cos(t * 0.8) * 0.14;
      this.curX += (dx - this.curX) * 0.065;
      this.curY += (dy - this.curY) * 0.065;

      const el = document.getElementById('scene-media-pan');
      if (el) {
        if (isMobile) {
          const breathe = 1.015 + Math.sin(t * 1.4) * 0.008;
          el.style.transform = `scale(${breathe.toFixed(4)}) translate3d(${(-this.curX * 4).toFixed(2)}px, ${(-this.curY * 3).toFixed(2)}px, 0)`;
        } else {
          const breathe = 1.05 + Math.sin(t * 1.2) * 0.01;
          el.style.transform = `scale(${breathe.toFixed(4)}) translate3d(${(-this.curX * 14).toFixed(2)}px, ${(-this.curY * 8).toFixed(2)}px, 0)`;
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private stopAudio(): void {
    rhythmEngine.stop();
    this.chantPlaying = false;
    this.chantLine = -1;
    audioEngine.stopSpeaking();
    if (this.magicBurstTimer !== null) {
      window.clearInterval(this.magicBurstTimer);
      this.magicBurstTimer = null;
    }
  }

  private switchUnit(unitId: string): void {
    this.stopAudio();
    audioEngine.playPop(640);
    this.store.currentUnitId = unitId;
    saveStore(this.store);
    this.epIndex = 0;
    this.activeHotspot = null;
    this.episodeTriggered = false;
    this.stopTaps = 0;
    this.episodeFeedback = null;
    this.puzzleIndex = 0;
    this.pickedBlockIds = [];
    this.puzzleSolved = false;
    this.modal = 'none';
    this.render();
    audioEngine.speak(this.unit.titleEn, { clipId: `${this.unit.id}_bq` });
  }

  private goEpisode(idx: number): void {
    this.stopAudio();
    audioEngine.playPop(640);
    const total = this.unit.episodes.length;
    this.epIndex = (idx + total) % total;
    this.activeHotspot = null;
    this.episodeTriggered = false;
    this.stopTaps = 0;
    this.episodeFeedback = null;
    this.render();
    audioEngine.speak(this.episode.lineEn, { clipId: this.episode.clipId });
  }

  private triggerScenePop(): void {
    const vp = document.getElementById('cinema-viewport');
    if (!vp) return;
    vp.classList.remove('is-magic-pop');
    void vp.offsetWidth;
    vp.classList.add('is-magic-pop');
  }

  private startMagicPotSparkles(): void {
    if (this.magicBurstTimer !== null) {
      window.clearInterval(this.magicBurstTimer);
    }
    const emit = () => {
      const vp = document.getElementById('cinema-viewport');
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      this.particles?.burstAt(rect.left + rect.width * 0.5, rect.top + rect.height * 0.48, 12);
    };
    emit();
    let count = 0;
    this.magicBurstTimer = window.setInterval(() => {
      count += 1;
      emit();
      if (count >= 4 && this.magicBurstTimer !== null) {
        window.clearInterval(this.magicBurstTimer);
        this.magicBurstTimer = null;
      }
    }, 650);
  }

  private render(): void {
    const stage = document.getElementById('app-stage')!;
    stage.style.setProperty('--accent', this.unit.accent);
    stage.classList.toggle('is-overlay-open', this.tab !== 'story');

    this.renderCinemaLayer();
    this.renderTopBar();
    this.renderCartoonTitle();
    this.renderHotspots();
    this.renderOverlaySheet();
    this.renderStoryDock();
    this.renderModal();
    requestAnimationFrame(() => this.syncHotspotFrame());
  }

  private renderCinemaLayer(): void {
    const imgUrl = this.activeSceneImg;
    const vidUrl = this.activeSceneVideo;
    const freezeVideo = this.episode.kind === 'spell-stop3' && this.stopTaps >= 3;
    const imgEl = document.getElementById('scene-img') as HTMLImageElement | null;
    const vidEl = document.getElementById('scene-video') as HTMLVideoElement | null;
    const bgEl = document.getElementById('ambient-backdrop');
    if (bgEl) {
      bgEl.style.backgroundImage = `url("${imgUrl}")`;
    }
    if (imgEl && imgEl.getAttribute('src') !== imgUrl) {
      imgEl.classList.remove('is-fade-in');
      imgEl.src = imgUrl;
      imgEl.alt = this.unit.titleEn;
      void imgEl.offsetWidth;
      imgEl.classList.add('is-fade-in');
    }
    if (vidEl) {
      if (vidUrl) {
        vidEl.style.display = 'block';
        vidEl.poster = imgUrl;
        if (vidEl.getAttribute('src') !== vidUrl) {
          vidEl.src = vidUrl;
          vidEl.load();
        }
        if (freezeVideo) {
          vidEl.pause();
        } else {
          vidEl.play().catch(() => {});
        }
      } else {
        vidEl.pause();
        vidEl.removeAttribute('src');
        vidEl.style.display = 'none';
      }
    }
  }

  private renderTopBar(): void {
    const bar = document.getElementById('top-bar')!;
    bar.innerHTML = `
      <button type="button" class="pill-btn unit-switch-btn" id="btn-units">
        <span class="unit-dot">${this.unit.id.toUpperCase()}</span>
        <span>${this.unit.lessonCn}</span>
        ${icon('chevronDown', 15)}
      </button>

      <nav class="tab-pills">
        <button type="button" class="tab-pill ${this.tab === 'story' ? 'is-active' : ''}" data-tab="story">
          ${icon('film', 16)}<span>3D 绘本课</span>
        </button>
        <button type="button" class="tab-pill ${this.tab === 'builder' ? 'is-active' : ''}" data-tab="builder">
          ${icon('puzzle', 16)}<span>句型积木</span>
        </button>
        <button type="button" class="tab-pill ${this.tab === 'chant' ? 'is-active' : ''}" data-tab="chant">
          ${icon('music', 16)}<span>律动歌谣</span>
        </button>
      </nav>

      <div class="top-right-btns">
        <button type="button" class="pill-btn star-pill" id="btn-garden" title="记忆树与薄弱项">
          ${icon('sprout', 16)}<span>${this.store.totalStars}</span>
        </button>
        <button type="button" class="pill-btn icon-circle" id="btn-sentences" title="课文原句表">
          ${icon('book', 17)}
        </button>
        <button type="button" class="pill-btn icon-circle" id="btn-mute" title="开关声音">
          ${icon(audioEngine.isMuted() ? 'volumeOff' : 'volume', 17)}
        </button>
      </div>
    `;

    document.getElementById('btn-units')?.addEventListener('click', () => {
      audioEngine.playPop();
      this.modal = 'units';
      this.renderModal();
    });
    document.getElementById('btn-garden')?.addEventListener('click', () => {
      audioEngine.playPop();
      this.modal = 'garden';
      this.renderModal();
    });
    document.getElementById('btn-sentences')?.addEventListener('click', () => {
      audioEngine.playPop();
      this.modal = 'sentences';
      this.renderModal();
    });
    document.getElementById('btn-mute')?.addEventListener('click', () => {
      audioEngine.toggleMute();
      this.renderTopBar();
    });
    bar.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.stopAudio();
        audioEngine.playPop(680);
        this.tab = b.dataset.tab as AppTab;
        this.render();
      });
    });
  }

  /**
   * Plump Round-Stroke SVG 3D Cartoon Sticker Title matching user's reference image!
   * Uses SVG stroke-linejoin="round" + paint-order="stroke fill" to eliminate CSS miter spikes completely.
   */
  private renderCartoonTitle(): void {
    const wrap = document.getElementById('cartoon-title-wrap')!;
    if (this.tab !== 'story') {
      wrap.innerHTML = '';
      return;
    }
    const u = this.unit;
    const enLen = u.titleEn.length;
    const enSize = enLen > 26 ? 34 : enLen > 20 ? 38 : 42;
    const cnEsc = escXml(u.lessonCn);
    const enEsc = escXml(u.titleEn);

    wrap.innerHTML = `
      <button type="button" class="cartoon-title-btn" id="btn-title-speak" title="点击朗读单元标题">
        <svg class="cartoon-title-svg" viewBox="0 0 760 124" role="img" aria-label="${cnEsc} ${enEsc}">
          <defs>
            <filter id="ct-drop" x="-10%" y="-15%" width="120%" height="145%">
              <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#2c1905" flood-opacity="0.34" />
            </filter>
          </defs>
          <g filter="url(#ct-drop)">
            <text x="380" y="54" text-anchor="middle" class="svg-ct-cn-shadow">${cnEsc}</text>
            <text x="380" y="50" text-anchor="middle" class="svg-ct-cn">${cnEsc}</text>
            <text x="380" y="108" text-anchor="middle" class="svg-ct-en-shadow" style="font-size:${enSize}px">${enEsc}</text>
            <text x="380" y="104" text-anchor="middle" class="svg-ct-en" style="font-size:${enSize}px">${enEsc}</text>
          </g>
        </svg>
      </button>
    `;
    document.getElementById('btn-title-speak')?.addEventListener('click', (e) => {
      audioEngine.playPop(700);
      this.particles?.burstAt(e.clientX, e.clientY, 14);
      audioEngine.speak(u.titleEn, { clipId: `${u.id}_bq` });
    });
  }

  /** Direct in-scene golden ripple hotspots locked to exact 1024x768 image coordinates */
  private renderHotspots(): void {
    const layer = document.getElementById('hotspots-layer')!;
    const strip = document.getElementById('mobile-word-strip')!;
    const ep = this.episode;
    if (this.tab !== 'story' || ep.kind !== 'hotspots' || !ep.hotspots) {
      layer.innerHTML = '';
      strip.innerHTML = '';
      return;
    }

    const triggerHotspot = (hs: SceneHotspot, cx: number, cy: number) => {
      this.activeHotspot = hs;
      this.particles?.burstAt(cx, cy, 18);
      audioEngine.playStarChime();
      recordResult(this.store, this.unit.id, hs.id, hs.word, hs.zh, true);
      audioEngine.speak(hs.sentence, { clipId: hs.clipSent });
      this.renderTopBar();
      this.renderHotspots();
      this.renderStoryDock();
    };

    layer.innerHTML = ep.hotspots
      .map((hs) => {
        const isActive = this.activeHotspot?.id === hs.id;
        return `
          <button
            type="button"
            class="scene-hotspot ${isActive ? 'is-active' : ''}"
            data-hs-id="${hs.id}"
            style="left: ${hs.x}%; top: ${hs.y}%;"
            aria-label="${hs.word} ${hs.zh}"
          >
            <span class="hs-ring"></span>
            <span class="hs-dot"></span>
            <span class="hs-tag">${hs.word}</span>
          </button>
        `;
      })
      .join('');

    strip.innerHTML = ep.hotspots
      .map((hs) => {
        const isActive = this.activeHotspot?.id === hs.id;
        return `
          <button type="button" class="m-word-chip ${isActive ? 'is-active' : ''}" data-chip-id="${hs.id}">
            <strong>${hs.word}</strong>
            <span>${hs.zh}</span>
          </button>
        `;
      })
      .join('');

    layer.querySelectorAll<HTMLButtonElement>('[data-hs-id]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        const hs = ep.hotspots?.find((h) => h.id === btn.dataset.hsId);
        if (hs) triggerHotspot(hs, ev.clientX, ev.clientY);
      });
    });

    strip.querySelectorAll<HTMLButtonElement>('[data-chip-id]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        const hs = ep.hotspots?.find((h) => h.id === btn.dataset.chipId);
        if (hs) triggerHotspot(hs, ev.clientX, ev.clientY);
      });
    });
  }

  private renderStoryDock(): void {
    const dock = document.getElementById('story-dock')!;
    if (this.tab !== 'story') {
      dock.innerHTML = '';
      return;
    }

    const ep = this.episode;
    const totalEps = this.unit.episodes.length;
    const epDots = this.unit.episodes
      .map(
        (_, i) =>
          `<button type="button" class="ep-dot ${i === this.epIndex ? 'is-cur' : ''}" data-go-ep="${i}">${i + 1}</button>`
      )
      .join('');

    let mainEn = ep.lineEn;
    let mainZh = ep.lineZh;
    let mainClip = ep.clipId;
    let badgeText = ep.badge;

    if (ep.kind === 'hotspots' && this.activeHotspot) {
      badgeText = `${this.activeHotspot.word} · ${this.activeHotspot.zh}`;
      mainEn = this.activeHotspot.sentence;
      mainZh = this.activeHotspot.sentenceZh;
      mainClip = this.activeHotspot.clipSent;
    } else if (this.episodeFeedback) {
      mainEn = this.episodeFeedback.text;
      if (this.episodeFeedback.ok && ep.spellAfterZh) {
        mainZh = ep.spellAfterZh;
      }
    }

    let actionRow = '';
    if (ep.kind === 'choice' && ep.choices) {
      actionRow = `
        <div class="choice-row">
          ${ep.choices
            .map(
              (c) => `
                <button type="button" class="choice-btn tone-${c.tone}" data-choice-id="${c.id}">
                  <strong>${c.labelEn}</strong>
                  <small>${c.labelZh}</small>
                </button>
              `
            )
            .join('')}
        </div>
      `;
    } else if (ep.kind === 'spell-cook') {
      actionRow = this.episodeTriggered
        ? `<div class="spell-row"><button type="button" class="choice-btn tone-green" id="btn-ep-next"><strong>面条煮好啦！看下一幕 →</strong></button></div>`
        : `<div class="spell-row"><button type="button" class="choice-btn tone-orange is-pulse" id="btn-cast-cook"><strong>✨ ${ep.spellLabel || 'Cook, pot!'}</strong><small>点击施法启动魔法锅</small></button></div>`;
    } else if (ep.kind === 'spell-stop3') {
      const done = this.stopTaps >= 3;
      actionRow = done
        ? `<div class="spell-row"><button type="button" class="choice-btn tone-green" id="btn-ep-next"><strong>魔法锅停下来啦！看大结局 →</strong></button></div>`
        : `<div class="spell-row"><button type="button" class="choice-btn tone-pink is-pulse" id="btn-cast-stop"><strong>🛑 连点 3 下喊停：Stop! (${this.stopTaps}/3)</strong><small>Stop, stop, stop, pot!</small></button></div>`;
    } else if (ep.kind === 'finale') {
      actionRow = `
        <div class="spell-row">
          <button type="button" class="choice-btn tone-orange" id="btn-go-builder"><strong>🧩 去玩句型积木</strong></button>
          <button type="button" class="choice-btn tone-green" id="btn-go-chant"><strong>🎵 唱律动歌谣</strong></button>
        </div>
      `;
    }

    dock.innerHTML = `
      <div class="story-card ${this.episodeFeedback ? (this.episodeFeedback.ok ? 'is-ok' : 'is-hint') : ''}">
        <div class="sc-top">
          <span class="sc-badge">${badgeText}</span>
          ${totalEps > 1 ? `<div class="ep-dots">${epDots}</div>` : ''}
          <div class="sc-nav-btns">
            <button type="button" class="mini-round btn-blue" id="btn-dock-speak" title="朗读">${icon('volume', 17)}</button>
            <button type="button" class="mini-round btn-green" id="btn-dock-slow" title="慢速跟读">${icon('turtle', 17)}</button>
            ${totalEps > 1 ? `<button type="button" class="mini-round btn-purple" id="btn-ep-next-ico" title="下一幕">${icon('next', 17)}</button>` : ''}
          </div>
        </div>
        <div class="sc-line-en">${mainEn}</div>
        <div class="sc-line-zh">${mainZh}</div>
        ${actionRow}
      </div>
    `;

    document.getElementById('btn-dock-speak')?.addEventListener('click', () => {
      audioEngine.speak(mainEn, { clipId: mainClip });
    });
    document.getElementById('btn-dock-slow')?.addEventListener('click', () => {
      audioEngine.speak(mainEn, { clipId: mainClip, slow: true });
    });
    document.getElementById('btn-ep-next')?.addEventListener('click', () => this.goEpisode(this.epIndex + 1));
    document.getElementById('btn-ep-next-ico')?.addEventListener('click', () => this.goEpisode(this.epIndex + 1));

    dock.querySelectorAll<HTMLButtonElement>('[data-go-ep]').forEach((b) => {
      b.addEventListener('click', () => this.goEpisode(Number(b.dataset.goEp)));
    });

    dock.querySelectorAll<HTMLButtonElement>('[data-choice-id]').forEach((b) => {
      b.addEventListener('click', (ev) => {
        const ch = ep.choices?.find((x) => x.id === b.dataset.choiceId);
        if (!ch) return;
        if (ch.correct) {
          this.episodeFeedback = { text: ch.feedbackEn, ok: true };
          this.particles?.burstAt(ev.clientX, ev.clientY, 20);
          audioEngine.playVictory();
          recordResult(this.store, this.unit.id, ep.id, ch.labelEn, ch.labelZh, true);
          audioEngine.speak(ch.feedbackEn, {
            clipId: ch.clipId,
            onEnd: () => {
              window.setTimeout(() => {
                if (this.episode.id === ep.id && this.episodeFeedback?.ok && this.epIndex < this.unit.episodes.length - 1) {
                  this.goEpisode(this.epIndex + 1);
                }
              }, 1100);
            },
          });
        } else {
          this.episodeFeedback = { text: ch.feedbackZh, ok: false };
          audioEngine.playGentleOops();
          recordResult(this.store, this.unit.id, ep.id, ch.labelEn, ch.labelZh, false, Boolean(ch.isHeShe));
          audioEngine.speak(ch.feedbackEn);
        }
        this.renderTopBar();
        this.renderStoryDock();
      });
    });

    document.getElementById('btn-cast-cook')?.addEventListener('click', (ev) => {
      this.episodeTriggered = true;
      this.episodeFeedback = { text: ep.spellAfterEn || 'Cook, pot!', ok: true };
      audioEngine.playMagicBubbles();
      audioEngine.playStarChime();
      this.particles?.burstAt(ev.clientX, ev.clientY, 22);
      this.triggerScenePop();
      this.startMagicPotSparkles();
      recordResult(this.store, this.unit.id, 'cook_pot', 'Cook, pot!', '锅，煮吧！', true);
      this.renderCinemaLayer();
      this.renderTopBar();
      this.renderStoryDock();
      audioEngine.speak('Cook, pot!', {
        clipId: 'mp_2_grandma',
        onEnd: () => {
          window.setTimeout(() => audioEngine.speak(ep.spellAfterEn || 'Wow! I like noodles!', { clipId: ep.spellAfterClip }), 260);
        },
      });
    });

    document.getElementById('btn-cast-stop')?.addEventListener('click', (ev) => {
      this.stopTaps += 1;
      this.triggerScenePop();
      if (this.stopTaps < 3) {
        audioEngine.playPop(540 + this.stopTaps * 120);
        this.particles?.burstAt(ev.clientX, ev.clientY, 14);
        this.episodeFeedback = {
          text: this.stopTaps === 1 ? 'Stop!（1声停不下，快继续点！）' : 'Stop, stop!（再来最后 1 声！）',
          ok: false,
        };
        audioEngine.speak(this.stopTaps === 1 ? 'Stop!' : 'Stop, stop!', {
          clipId: this.stopTaps === 1 ? 'mp_5_stop1' : 'mp_5_stop2',
        });
      } else {
        this.episodeFeedback = { text: ep.spellAfterEn || 'Stop, stop, stop, pot!', ok: true };
        audioEngine.playVictory();
        this.particles?.celebrate();
        recordResult(this.store, this.unit.id, 'stop_pot', 'Stop, stop, stop, pot!', '锅停停停！', true);
        this.renderCinemaLayer();
        audioEngine.speak('Stop, stop, stop, pot!', { clipId: 'mp_5_stop3' });
      }
      this.renderTopBar();
      this.renderStoryDock();
    });

    document.getElementById('btn-go-builder')?.addEventListener('click', () => {
      this.tab = 'builder';
      this.render();
    });
    document.getElementById('btn-go-chant')?.addEventListener('click', () => {
      this.tab = 'chant';
      this.render();
    });
  }

  private renderOverlaySheet(): void {
    const wrap = document.getElementById('overlay-sheet-wrap')!;
    if (this.tab === 'story') {
      wrap.innerHTML = '';
      return;
    }

    if (this.tab === 'builder') {
      const puzzles = this.unit.puzzles;
      const p = puzzles[this.puzzleIndex % puzzles.length];
      const slots = p.solution.map((_, i) => {
        const bid = this.pickedBlockIds[i];
        const blk = bid ? p.blocks.find((b) => b.id === bid) : null;
        return blk
          ? `<button type="button" class="blk role-${blk.role}" data-rm-slot="${i}">${blk.text}</button>`
          : `<span class="slot-blank">${i + 1}</span>`;
      });

      wrap.innerHTML = `
        <div class="sheet-card">
          <div class="sheet-head">
            <div>
              <div class="sheet-title">🧩 句型魔法积木 (${this.puzzleIndex + 1}/${puzzles.length})</div>
              <div class="sheet-sub">按顺序点击彩色积木拼出课本完整英语句子</div>
            </div>
            <button type="button" class="mini-round btn-blue" id="btn-puz-listen">${icon('volume', 17)}</button>
          </div>
          <div class="puz-q">
            <strong>${p.questionEn}</strong>
            <small>${p.questionZh}</small>
          </div>
          <div class="puz-slots ${this.puzzleSolved ? 'is-ok' : ''}">${slots.join('')}</div>
          <div class="puz-msg ${this.puzzleSolved ? 'is-ok' : ''}">
            ${this.puzzleSolved ? `拼句成功：<strong>${p.targetEn}</strong> (${p.targetZh})` : this.puzzleHint || '蓝色 = 男生 He’s，粉色 = 女生 She’s'}
          </div>
          <div class="puz-blocks">
            ${p.blocks
              .map((b) => {
                const used = this.pickedBlockIds.includes(b.id);
                return `<button type="button" class="blk role-${b.role} ${used ? 'is-used' : ''}" data-pick-blk="${b.id}" ${used || this.puzzleSolved ? 'disabled' : ''}>${b.text}</button>`;
              })
              .join('')}
          </div>
          <div class="sheet-foot">
            <button type="button" class="pill-btn" id="btn-puz-reset">${icon('replay', 15)}<span>重拼</span></button>
            <button type="button" class="pill-btn btn-accent" id="btn-puz-next"><span>下一句</span>${icon('next', 15)}</button>
          </div>
        </div>
      `;

      document.getElementById('btn-puz-listen')?.addEventListener('click', () => audioEngine.speak(p.targetEn, { clipId: p.clipId }));
      document.getElementById('btn-puz-reset')?.addEventListener('click', () => {
        this.pickedBlockIds = [];
        this.puzzleHint = null;
        this.puzzleSolved = false;
        this.renderOverlaySheet();
      });
      document.getElementById('btn-puz-next')?.addEventListener('click', () => {
        this.puzzleIndex = (this.puzzleIndex + 1) % puzzles.length;
        this.pickedBlockIds = [];
        this.puzzleHint = null;
        this.puzzleSolved = false;
        this.renderOverlaySheet();
      });
      wrap.querySelectorAll<HTMLButtonElement>('[data-pick-blk]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          const id = btn.dataset.pickBlk!;
          const blk = p.blocks.find((x) => x.id === id);
          if (!blk) return;
          const expected = p.solution[this.pickedBlockIds.length];
          if (id === expected) {
            audioEngine.playPop(620 + this.pickedBlockIds.length * 90);
            audioEngine.speak(blk.text);
            this.pickedBlockIds.push(id);
            this.puzzleHint = null;
            if (this.pickedBlockIds.length === p.solution.length) {
              this.puzzleSolved = true;
              if (!this.store.builtPuzzles.includes(p.id)) this.store.builtPuzzles.push(p.id);
              recordResult(this.store, this.unit.id, p.id, p.targetEn, p.targetZh, true);
              this.particles?.burstAt(ev.clientX, ev.clientY, 20);
              audioEngine.playVictory();
              window.setTimeout(() => audioEngine.speak(p.targetEn, { clipId: p.clipId }), 260);
              this.renderTopBar();
            }
          } else {
            audioEngine.playGentleOops();
            const isHeShe = (expected === 'he' && id === 'she') || (expected === 'she' && id === 'he');
            recordResult(this.store, this.unit.id, p.id, p.targetEn, p.targetZh, false, isHeShe);
            this.puzzleHint = p.hintZh;
            this.renderTopBar();
          }
          this.renderOverlaySheet();
        });
      });
      wrap.querySelectorAll<HTMLButtonElement>('[data-rm-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.puzzleSolved) return;
          this.pickedBlockIds.splice(Number(btn.dataset.rmSlot), 1);
          this.renderOverlaySheet();
        });
      });
      return;
    }

    // Chant tab
    const lines = this.unit.chantLines;
    wrap.innerHTML = `
      <div class="sheet-card">
        <div class="sheet-head">
          <div>
            <div class="sheet-title">🎵 ${this.unit.chantTitle}</div>
            <div class="sheet-sub">踩着木琴鼓点开口跟唱，点击底部拍手鼓垫打节拍</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="pill-btn ${this.chantBpm < 85 ? 'is-on' : ''}" id="btn-ch-slow">慢速</button>
            <button type="button" class="pill-btn ${this.chantPlaying ? 'btn-red' : 'btn-green-pill'}" id="btn-ch-play">
              ${icon(this.chantPlaying ? 'stop' : 'play', 15)}<span>${this.chantPlaying ? '停止' : '打节拍'}</span>
            </button>
          </div>
        </div>
        <div class="chant-list">
          ${lines
            .map(
              (l, i) => `
              <div class="ch-row ${this.chantLine === i ? 'is-active' : ''}" data-ch-row="${i}">
                <div class="ch-en">${l.en}</div>
                <div class="ch-zh">${l.zh}</div>
              </div>
            `
            )
            .join('')}
        </div>
        <button type="button" class="clap-btn" id="btn-clap">
          ${icon('clap', 20)}<span>跟着节拍拍拍手！</span>
          ${this.clapCombo > 0 ? `<span class="clap-combo">Combo ×${this.clapCombo}</span>` : ''}
        </button>
      </div>
    `;

    document.getElementById('btn-ch-slow')?.addEventListener('click', () => {
      this.chantBpm = this.chantBpm < 85 ? 92 : 76;
      if (this.chantPlaying) rhythmEngine.setBpm(this.chantBpm);
      this.renderOverlaySheet();
    });
    document.getElementById('btn-ch-play')?.addEventListener('click', () => {
      if (this.chantPlaying) {
        this.stopAudio();
        this.renderOverlaySheet();
        return;
      }
      this.chantPlaying = true;
      const totalBeats = lines.reduce((a, b) => a + b.beats, 0);
      rhythmEngine.start(this.chantBpm, (b) => {
        const c = b % totalBeats;
        let acc = 0;
        let li = 0;
        for (let i = 0; i < lines.length; i++) {
          if (c < acc + lines[i].beats) {
            li = i;
            break;
          }
          acc += lines[i].beats;
        }
        if (li !== this.chantLine) {
          this.chantLine = li;
          audioEngine.speak(lines[li].en, { slow: this.chantBpm < 85 });
          document.querySelectorAll<HTMLElement>('.ch-row').forEach((el, idx) => el.classList.toggle('is-active', idx === li));
        }
      });
      this.renderOverlaySheet();
    });
    wrap.querySelectorAll<HTMLElement>('[data-ch-row]').forEach((r) => {
      r.addEventListener('click', () => {
        const l = lines[Number(r.dataset.chRow)];
        if (l) {
          rhythmEngine.playUserClap();
          audioEngine.speak(l.en);
        }
      });
    });
    document.getElementById('btn-clap')?.addEventListener('click', (ev) => {
      rhythmEngine.playUserClap();
      this.clapCombo += 1;
      this.particles?.burstAt(ev.clientX, ev.clientY, 12);
      this.renderOverlaySheet();
    });
  }

  private renderModal(): void {
    const root = document.getElementById('modal-root')!;
    if (this.modal === 'none') {
      root.innerHTML = '';
      return;
    }

    let html = '';
    if (this.modal === 'units') {
      html = `
        <div class="m-head"><h3>📚 2024 新课标沪教版一年级上册 (1A)</h3><button type="button" class="pill-btn icon-circle" id="m-close">${icon('close', 17)}</button></div>
        <div class="u-grid">
          ${UNIT_BOOKS.map(
            (u) => `
            <button type="button" class="u-card ${u.id === this.unit.id ? 'is-cur' : ''}" data-pick-u="${u.id}">
              <img src="${u.episodes[0].sceneImg}" alt="${u.titleEn}" class="u-thumb" />
              <div class="u-meta">
                <span class="u-badge" style="background:${u.accent}">${u.lessonCn}</span>
                <strong>${u.titleEn}</strong>
                <small>${u.titleZh}</small>
              </div>
            </button>
          `
          ).join('')}
        </div>
      `;
    } else if (this.modal === 'sentences') {
      html = `
        <div class="m-head"><h3>📖 ${this.unit.lessonCn} 全部课文原句</h3><button type="button" class="pill-btn icon-circle" id="m-close">${icon('close', 17)}</button></div>
        <div class="sent-list">
          ${this.unit.allSentences
            .map(
              (s, i) => `
            <button type="button" class="sent-item" data-say-s="${i}">
              <div>
                <span class="sc-badge">${s.tag}</span>
                ${s.qEn ? `<div class="si-q">Q: ${s.qEn}</div>` : ''}
                <div class="si-en">${s.en}</div>
                <div class="si-zh">${s.zh}</div>
              </div>
              <span class="mini-round btn-blue">${icon('volume', 16)}</span>
            </button>
          `
            )
            .join('')}
        </div>
      `;
    } else if (this.modal === 'garden') {
      const weak = getWeakItems(this.store);
      html = `
        <div class="m-head"><h3>🌱 艾宾浩斯记忆花园 & 学情洞察</h3><button type="button" class="pill-btn icon-circle" id="m-close">${icon('close', 17)}</button></div>
        <div class="stats-row">
          <div class="s-box"><strong>⭐ ${this.store.totalStars}</strong><span>累计星星</span></div>
          <div class="s-box"><strong>🧩 ${this.store.builtPuzzles.length}</strong><span>拼出句型</span></div>
          <div class="s-box"><strong>⚠️ ${this.store.heSheMistakes}</strong><span>He/She 混淆</span></div>
        </div>
        ${this.store.heSheMistakes > 0 ? `<div class="insight-box">💡 建议多练 Unit 1 第 2 幕与句型积木，强化男生用 <strong>He's</strong>、女生用 <strong>She's</strong>！</div>` : ''}
        <div class="weak-box">
          <strong>待巩固薄弱词：</strong>
          <div class="weak-list">
            ${weak.length ? weak.map((w) => `<span class="w-chip">${w.label} (${w.zh})${w.mistakes ? ` · 错${w.mistakes}次` : ''}</span>`).join('') : '<span style="color:#666;font-size:13px;">多点读和闯关后会自动记录薄弱项！</span>'}
          </div>
        </div>
      `;
    }

    root.innerHTML = `<div class="modal-mask" id="m-mask"><div class="modal-box">${html}</div></div>`;
    const close = () => {
      this.modal = 'none';
      this.renderModal();
    };
    document.getElementById('m-close')?.addEventListener('click', close);
    document.getElementById('m-mask')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'm-mask') close();
    });
    root.querySelectorAll<HTMLElement>('[data-pick-u]').forEach((b) => {
      b.addEventListener('click', () => this.switchUnit(b.dataset.pickU!));
    });
    root.querySelectorAll<HTMLElement>('[data-say-s]').forEach((b) => {
      b.addEventListener('click', () => {
        const s = this.unit.allSentences[Number(b.dataset.sayS)];
        if (s) audioEngine.speak(s.en, { clipId: s.clipId });
      });
    });
  }
}

new Unified3DStorybookApp(document.getElementById('app')!);
