(() => {
  "use strict";

  const config = window.PORTFOLIO_CONFIG;
  if (!config) return;

  const { site, categories, projects } = config;

  // Application State
  const state = {
    category: "all",
    view: "bento", // "bento" | "index"
    activeProjectId: null,
    cmdOpen: false,
    cmdIndex: 0
  };

  // DOM References
  const dom = {
    navBrand: document.getElementById("nav-brand"),
    heroStatus: document.getElementById("hero-status"),
    heroLocation: document.getElementById("hero-location"),
    liveClock: document.getElementById("live-clock"),
    statTotal: document.getElementById("stat-total"),
    statCategories: document.getElementById("stat-categories"),
    visibleCount: document.getElementById("visible-count"),
    filterRail: document.getElementById("filter-rail"),
    filterIndicator: document.getElementById("filter-indicator"),
    viewButtons: document.querySelectorAll(".view-btn"),
    bentoGrid: document.getElementById("bento-grid"),
    indexList: document.getElementById("index-list"),
    hoverPreview: document.getElementById("hover-preview"),
    hoverPreviewInner: document.getElementById("hover-preview-inner"),
    orbitStage: document.getElementById("orbit-stage"),
    orbitGroup: document.getElementById("orbit-group"),
    randomBtn: document.getElementById("hero-random-work"),
    socialPills: document.getElementById("social-pills"),
    footerEmail: document.getElementById("footer-email"),
    footerCopyright: document.getElementById("footer-copyright"),
    copyEmailBtn: document.getElementById("copy-email-btn"),
    copyBadge: document.getElementById("copy-badge"),
    toast: document.getElementById("toast-pill"),
    // Modal
    modal: document.getElementById("project-modal"),
    modalIndex: document.getElementById("modal-index"),
    modalCategory: document.getElementById("modal-category"),
    modalYear: document.getElementById("modal-year"),
    modalMedia: document.getElementById("modal-media"),
    modalTitle: document.getElementById("modal-title"),
    modalSubtitle: document.getElementById("modal-subtitle"),
    modalSummary: document.getElementById("modal-summary"),
    modalHighlights: document.getElementById("modal-highlights"),
    modalMetrics: document.getElementById("modal-metrics"),
    modalRole: document.getElementById("modal-role"),
    modalMetaYear: document.getElementById("modal-meta-year"),
    modalTags: document.getElementById("modal-tags"),
    modalLiveLink: document.getElementById("modal-live-link"),
    modalRepoLink: document.getElementById("modal-repo-link"),
    modalPrev: document.getElementById("modal-prev"),
    modalNext: document.getElementById("modal-next"),
    modalClose: document.getElementById("modal-close"),
    // Command Palette
    openCmdBtn: document.getElementById("open-cmd"),
    cmdPalette: document.getElementById("cmd-palette"),
    cmdInput: document.getElementById("cmd-input"),
    cmdResults: document.getElementById("cmd-results"),
    cmdClose: document.getElementById("cmd-close"),
    navLinks: document.querySelectorAll(".nav-link")
  };

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */
  const pad2 = (n) => String(n).padStart(2, "0");

  const escapeHtml = (str = "") =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  let toastTimer = null;
  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove("is-visible");
    }, 2400);
  }

  function getFilteredProjects() {
    if (state.category === "all") return projects;
    return projects.filter((p) => p.category === state.category);
  }

  /* ------------------------------------------------------------------------
     Hydrate Site Metadata & Clock
     ------------------------------------------------------------------------ */
  function initSiteMeta() {
    if (dom.navBrand) dom.navBrand.textContent = site.brand;
    if (dom.heroStatus) dom.heroStatus.textContent = site.statusText;
    if (dom.heroLocation) dom.heroLocation.textContent = site.location.toUpperCase();
    if (dom.statTotal) dom.statTotal.textContent = pad2(projects.length);
    if (dom.statCategories) dom.statCategories.textContent = pad2(Math.max(0, categories.length - 1));
    if (dom.footerEmail) dom.footerEmail.textContent = site.email;
    if (dom.footerCopyright) {
      dom.footerCopyright.textContent = `© ${site.year} ${site.brand} · Craft in Black`;
    }

    if (dom.socialPills) {
      dom.socialPills.innerHTML = site.socials
        .map(
          (item) => `
          <a class="social-pill" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
            <span>${escapeHtml(item.label)}</span>
            <span class="mono" style="font-size:11px;color:var(--ink-muted)">${escapeHtml(item.handle)}</span>
          </a>
        `
        )
        .join("");
    }

    updateClock();
    setInterval(updateClock, 1000);
  }

  function updateClock() {
    if (!dom.liveClock) return;
    try {
      const now = new Date();
      const formatted = new Intl.DateTimeFormat("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Shanghai"
      }).format(now);
      dom.liveClock.textContent = `${formatted} CST`;
    } catch {
      const now = new Date();
      dom.liveClock.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    }
  }

  /* ------------------------------------------------------------------------
     Platform Vector Logos (Crisp SVG Emblems for Cover Badges)
     ------------------------------------------------------------------------ */
  const PLATFORM_LOGOS = {
    linuxdo: `
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="#F4F5F8"/>
        <path d="M 3.055 8.8 A 9.5 9.5 0 0 1 20.945 8.8 Z" fill="#1C1C1E"/>
        <path d="M 20.945 15.2 A 9.5 9.5 0 0 1 3.055 15.2 Z" fill="#FFB003"/>
        <circle cx="12" cy="12" r="9.5" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1"/>
      </svg>
    `,
    v2ex: `
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="6" fill="#1E2028" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
        <text x="12" y="15.3" text-anchor="middle" fill="#F4F5F8" font-family="Space Grotesk, sans-serif" font-weight="800" font-size="9.5" letter-spacing="-0.6">V2</text>
      </svg>
    `,
    juejin: `
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M12 4.2L15.1 6.7L12 9.2L8.9 6.7L12 4.2Z" fill="#1E80FF"/>
        <path d="M12 11.4L17.4 7.1L19.1 8.5L12 14.2L4.9 8.5L6.6 7.1L12 11.4Z" fill="#1E80FF"/>
        <path d="M12 16.4L19.5 10.4L21.2 11.8L12 19.2L2.8 11.8L4.5 10.4L12 16.4Z" fill="#1E80FF"/>
      </svg>
    `,
    zhihu: `
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="6" fill="#0066FF"/>
        <text x="12" y="16.1" text-anchor="middle" fill="#FFFFFF" font-family="Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif" font-weight="700" font-size="11.5">知</text>
      </svg>
    `
  };

  function buildPlatformDock(platforms) {
    if (!Array.isArray(platforms) || !platforms.length) return "";
    const pills = platforms
      .map(
        (item) => `
          <span class="cover-platform-pill" title="支持 ${escapeHtml(item.label)}">
            <span class="cover-platform-icon">${PLATFORM_LOGOS[item.id] || ""}</span>
            <span class="cover-platform-name">${escapeHtml(item.label)}</span>
          </span>
        `
      )
      .join("");
    return `<div class="cover-platform-dock" aria-label="支持平台">${pills}</div>`;
  }

  /* ------------------------------------------------------------------------
     Live Interactive Miniature Previews (Projects 05 & 06)
     ------------------------------------------------------------------------ */
  function buildMediaMarkup(project, isModal = false) {
    const platformDock = buildPlatformDock(project.platforms);
    if (project.cover) {
      const posStyle = !isModal && project.coverPosition ? ` style="object-position:${escapeHtml(project.coverPosition)}"` : "";
      return `
        <img class="work-cover-img"${posStyle} src="${escapeHtml(project.cover)}" alt="${escapeHtml(project.title)} 作品预览" loading="${isModal ? "eager" : "lazy"}" />
        ${platformDock}
      `;
    }

    if (project.livePreview === "matrix") {
      const cells = Array.from({ length: 28 }, (_, idx) => {
        const defaultLit = [3, 9, 10, 17, 23].includes(idx) ? " is-lit" : [4, 11, 16].includes(idx) ? " is-warm" : "";
        return `<span class="pebble-cell${defaultLit}" data-cell="${idx}"></span>`;
      }).join("");
      return `
        <div class="live-stage" data-matrix-stage>
          <div class="pebble-matrix" aria-hidden="true">${cells}</div>
        </div>
      `;
    }

    if (project.livePreview === "specimen") {
      return `
        <div class="specimen-stage" aria-hidden="true">
          <div class="specimen-display">
            <span class="specimen-glyph">Aa 字</span>
            <div class="specimen-meta">
              <div>CLAMP(1.5rem, 4vw)</div>
              <div>TRACKING -0.04EM</div>
              <div>RADIUS 32PX</div>
            </div>
          </div>
          <div class="specimen-bars">
            <div class="specimen-bar-row">
              <span class="specimen-bar-label">H1</span>
              <div class="specimen-bar-track"><div class="specimen-bar-fill fill-accent" style="width:86%"></div></div>
            </div>
            <div class="specimen-bar-row">
              <span class="specimen-bar-label">H2</span>
              <div class="specimen-bar-track"><div class="specimen-bar-fill" style="width:64%"></div></div>
            </div>
            <div class="specimen-bar-row">
              <span class="specimen-bar-label">BODY</span>
              <div class="specimen-bar-track"><div class="specimen-bar-fill" style="width:42%"></div></div>
            </div>
          </div>
        </div>
      `;
    }

    return `<div class="live-stage"><span class="mono" style="color:var(--ink-muted)">${escapeHtml(project.title)}</span></div>`;
  }

  function bindMatrixInteractions(root = document) {
    root.querySelectorAll("[data-matrix-stage]").forEach((stage) => {
      const cells = Array.from(stage.querySelectorAll(".pebble-cell"));
      if (!cells.length) return;

      stage.addEventListener("pointermove", (e) => {
        const rect = stage.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;

        cells.forEach((cell) => {
          const cRect = cell.getBoundingClientRect();
          const cx = cRect.left - rect.left + cRect.width / 2;
          const cy = cRect.top - rect.top + cRect.height / 2;
          const dist = Math.hypot(px - cx, py - cy);

          cell.classList.toggle("is-lit", dist < 56);
          cell.classList.toggle("is-warm", dist >= 56 && dist < 96);
        });
      });

      stage.addEventListener("pointerleave", () => {
        cells.forEach((cell, idx) => {
          cell.classList.toggle("is-lit", [3, 9, 10, 17, 23].includes(idx));
          cell.classList.toggle("is-warm", [4, 11, 16].includes(idx));
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Sliding Pill Category Filter
     ------------------------------------------------------------------------ */
  function initFilters() {
    const fragment = document.createDocumentFragment();
    categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-tab${cat.id === state.category ? " is-active" : ""}`;
      btn.dataset.category = cat.id;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", cat.id === state.category ? "true" : "false");
      btn.textContent = cat.label;

      btn.addEventListener("click", () => {
        if (state.category === cat.id) return;
        state.category = cat.id;
        updateFilterTabs();
        renderWorks();
      });

      fragment.appendChild(btn);
    });

    dom.filterRail.appendChild(fragment);
    requestAnimationFrame(moveFilterIndicator);

    window.addEventListener("resize", moveFilterIndicator);
  }

  function updateFilterTabs() {
    dom.filterRail.querySelectorAll(".filter-tab").forEach((tab) => {
      const active = tab.dataset.category === state.category;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    moveFilterIndicator();
  }

  function moveFilterIndicator() {
    const activeTab = dom.filterRail.querySelector(".filter-tab.is-active");
    if (!activeTab || !dom.filterIndicator) return;
    dom.filterIndicator.style.width = `${activeTab.offsetWidth}px`;
    dom.filterIndicator.style.transform = `translateX(${activeTab.offsetLeft - 5}px)`;
  }

  /* ------------------------------------------------------------------------
     Render Works (Bento Gallery & Swiss Index List)
     ------------------------------------------------------------------------ */
  function renderWorks() {
    const list = getFilteredProjects();
    dom.visibleCount.textContent = pad2(list.length);

    // Bento Grid classes for balanced filtered layout
    dom.bentoGrid.classList.toggle("is-filtered", state.category !== "all" && list.length > 1);
    dom.bentoGrid.classList.toggle("is-single", list.length === 1);

    // Render Bento Gallery
    dom.bentoGrid.innerHTML = list
      .map((project, i) => {
        const spanClass = `span-${project.span || "half"}`;
        const tagsHtml = project.tags
          .slice(0, 3)
          .map((tag) => `<span class="work-tag">${escapeHtml(tag)}</span>`)
          .join("");

        return `
          <article
            class="work-card flat-card ${spanClass} reveal-in"
            style="animation-delay: ${i * 55}ms"
            data-spotlight
            data-project-id="${escapeHtml(project.id)}"
            tabindex="0"
            role="button"
            aria-label="查看作品 ${escapeHtml(project.title)} 详情"
          >
            <div class="work-media">
              <div class="work-media-top">
                <span class="work-badge mono">
                  <span class="work-badge-dot" style="background-color:${escapeHtml(project.accent || "#D2FF4D")}"></span>
                  <span>${escapeHtml(project.index)} · ${escapeHtml(project.categoryLabel)}</span>
                </span>
                <a
                  class="work-corner-btn"
                  href="${escapeHtml(project.liveUrl || "#")}"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="直接打开 ${escapeHtml(project.title)}"
                  aria-label="直接打开作品 ${escapeHtml(project.title)}"
                  data-direct-link
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="7" y1="17" x2="17" y2="7"></line>
                    <polyline points="7 7 17 7 17 17"></polyline>
                  </svg>
                </a>
              </div>
              ${buildMediaMarkup(project)}
            </div>

            <div class="work-body">
              <div class="work-head-row">
                <h3 class="work-title">${escapeHtml(project.title)}</h3>
                <span class="work-year mono">${escapeHtml(project.year)}</span>
              </div>
              <p class="work-subtitle">${escapeHtml(project.subtitle)}</p>
              <div class="work-tags-row">${tagsHtml}</div>
            </div>
          </article>
        `;
      })
      .join("");

    // Render Swiss Index List
    dom.indexList.innerHTML = list
      .map(
        (project, i) => `
          <div
            class="index-row reveal-in"
            style="animation-delay: ${i * 40}ms"
            data-project-id="${escapeHtml(project.id)}"
            tabindex="0"
            role="button"
            aria-label="查看作品 ${escapeHtml(project.title)} 详情"
          >
            <span class="index-num">${escapeHtml(project.index)}</span>
            <span class="index-title">${escapeHtml(project.title)}</span>
            <span class="index-sub">${escapeHtml(project.subtitle)}</span>
            <span class="index-cat">${escapeHtml(project.categoryLabel)}</span>
            <span class="index-year">${escapeHtml(project.year)}</span>
            <a
              class="index-arrow"
              href="${escapeHtml(project.liveUrl || "#")}"
              target="_blank"
              rel="noopener noreferrer"
              title="直接打开 ${escapeHtml(project.title)}"
              aria-label="直接打开作品 ${escapeHtml(project.title)}"
              data-direct-link
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="7" y1="17" x2="17" y2="7"></line>
                <polyline points="7 7 17 7 17 17"></polyline>
              </svg>
            </a>
          </div>
        `
      )
      .join("");

    // Wire up interactive triggers on new DOM nodes
    bindCardInteractions();
    bindSpotlightCards(dom.bentoGrid);
    bindMatrixInteractions(dom.bentoGrid);
    syncViewVisibility();
  }

  function syncViewVisibility() {
    const isBento = state.view === "bento";
    dom.bentoGrid.hidden = !isBento;
    dom.indexList.hidden = isBento;
    if (isBento) hideHoverPreview();
  }

  function bindCardInteractions() {
    // Prevent direct external/work links from also opening the detail modal
    document.querySelectorAll("[data-direct-link]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.stopPropagation();
      });
    });

    // Bento cards
    dom.bentoGrid.querySelectorAll(".work-card").forEach((card) => {
      const id = card.dataset.projectId;
      card.addEventListener("click", () => openProjectModal(id));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openProjectModal(id);
        }
      });
    });

    // Index rows + floating hover preview
    dom.indexList.querySelectorAll(".index-row").forEach((row) => {
      const id = row.dataset.projectId;
      const project = projects.find((p) => p.id === id);

      row.addEventListener("click", () => openProjectModal(id));
      row.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openProjectModal(id);
        }
      });

      row.addEventListener("pointerenter", (e) => {
        if (window.innerWidth <= 768 || !project) return;
        dom.hoverPreviewInner.innerHTML = buildMediaMarkup(project);
        dom.hoverPreview.classList.add("is-visible");
        positionHoverPreview(e.clientX, e.clientY);
      });

      row.addEventListener("pointermove", (e) => {
        if (window.innerWidth <= 768) return;
        positionHoverPreview(e.clientX, e.clientY);
      });

      row.addEventListener("pointerleave", hideHoverPreview);
    });
  }

  function positionHoverPreview(x, y) {
    const offset = 22;
    const width = 248;
    const height = 164;
    let left = x + offset;
    let top = y - height - 18;

    if (left + width > window.innerWidth - 16) {
      left = x - width - offset;
    }
    if (top < 16) top = y + 20;
    if (top + height > window.innerHeight - 16) {
      top = window.innerHeight - height - 16;
    }

    dom.hoverPreview.style.transform = `translate3d(${left}px, ${top}px, 0) scale(1)`;
  }

  function hideHoverPreview() {
    dom.hoverPreview.classList.remove("is-visible");
  }

  /* ------------------------------------------------------------------------
     View Mode Switcher
     ------------------------------------------------------------------------ */
  function initViewSwitcher() {
    dom.viewButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextView = btn.dataset.view;
        if (!nextView || nextView === state.view) return;
        state.view = nextView;
        dom.viewButtons.forEach((b) => {
          const active = b.dataset.view === state.view;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        });
        syncViewVisibility();
      });
    });
  }

  /* ------------------------------------------------------------------------
     Subtle Cursor Sheen & Hero Kinetic Orbit
     ------------------------------------------------------------------------ */
  function bindSpotlightCards(root = document) {
    root.querySelectorAll("[data-spotlight]").forEach((card) => {
      if (card.dataset.spotlightBound) return;
      card.dataset.spotlightBound = "1";

      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        card.style.setProperty("--my", `${e.clientY - rect.top}px`);
      });
    });
  }

  function initHeroOrbit() {
    if (!dom.orbitStage || !dom.orbitGroup) return;
    dom.orbitStage.addEventListener("pointermove", (e) => {
      const rect = dom.orbitStage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      dom.orbitGroup.style.transform = `translate(${nx * 16}px, ${ny * 12}px)`;
    });

    dom.orbitStage.addEventListener("pointerleave", () => {
      dom.orbitGroup.style.transform = "translate(0px, 0px)";
    });
  }

  /* ------------------------------------------------------------------------
     Project Detail Modal Sheet
     ------------------------------------------------------------------------ */
  function openProjectModal(projectId) {
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;

    state.activeProjectId = project.id;
    hideHoverPreview();

    dom.modalIndex.textContent = project.index;
    dom.modalCategory.textContent = project.categoryLabel;
    dom.modalYear.textContent = project.year;
    dom.modalMedia.innerHTML = buildMediaMarkup(project, true);
    bindMatrixInteractions(dom.modalMedia);

    dom.modalTitle.textContent = project.title;
    dom.modalSubtitle.textContent = project.subtitle;
    dom.modalSummary.textContent = project.summary;
    dom.modalRole.textContent = project.role;
    dom.modalMetaYear.textContent = project.year;

    dom.modalHighlights.innerHTML = project.highlights
      .map((line) => `<li>${escapeHtml(line)}</li>`)
      .join("");

    dom.modalMetrics.innerHTML = (project.metrics || [])
      .map(
        (m) => `
        <div class="metric-chip">
          <span class="metric-val">${escapeHtml(m.value)}</span>
          <span class="metric-label">${escapeHtml(m.label)}</span>
        </div>
      `
      )
      .join("");

    dom.modalTags.innerHTML = project.tags
      .map((tag) => `<span class="work-tag">${escapeHtml(tag)}</span>`)
      .join("");

    dom.modalLiveLink.href = project.liveUrl || "#";
    const liveSpan = dom.modalLiveLink.querySelector("span");
    if (liveSpan) liveSpan.textContent = project.liveLabel || "访问在线作品";

    dom.modalRepoLink.href = project.repoUrl || "#";
    const repoSpan = dom.modalRepoLink.querySelector("span");
    if (repoSpan) repoSpan.textContent = project.repoLabel || "查看项目源码 / 说明";
    dom.modalRepoLink.style.display = project.repoUrl ? "inline-flex" : "none";

    dom.modal.hidden = false;
    document.body.classList.add("no-scroll");
  }

  function closeProjectModal() {
    if (dom.modal.hidden) return;
    dom.modal.hidden = true;
    state.activeProjectId = null;
    if (!state.cmdOpen) {
      document.body.classList.remove("no-scroll");
    }
  }

  function stepModal(delta) {
    if (!state.activeProjectId) return;
    const list = getFilteredProjects();
    const idx = list.findIndex((p) => p.id === state.activeProjectId);
    const baseList = idx === -1 ? projects : list;
    const baseIdx = idx === -1 ? projects.findIndex((p) => p.id === state.activeProjectId) : idx;
    const nextIdx = (baseIdx + delta + baseList.length) % baseList.length;
    openProjectModal(baseList[nextIdx].id);
  }

  function initModal() {
    dom.modalClose.addEventListener("click", closeProjectModal);
    dom.modalPrev.addEventListener("click", () => stepModal(-1));
    dom.modalNext.addEventListener("click", () => stepModal(1));

    dom.modal.addEventListener("click", (e) => {
      if (e.target === dom.modal) closeProjectModal();
    });

    if (dom.randomBtn) {
      dom.randomBtn.addEventListener("click", () => {
        const pick = projects[Math.floor(Math.random() * projects.length)];
        if (pick) openProjectModal(pick.id);
      });
    }
  }

  /* ------------------------------------------------------------------------
     Quick Command Palette (⌘K / Ctrl+K)
     ------------------------------------------------------------------------ */
  function getCmdMatches(query) {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      const haystack = [p.title, p.subtitle, p.categoryLabel, p.year, ...p.tags].join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }

  function renderCmdResults() {
    const matches = getCmdMatches(dom.cmdInput.value);
    if (!matches.length) {
      dom.cmdResults.innerHTML = `<div class="cmd-empty">没有找到匹配的作品，试试输入「Web」「SVG」或「实验」</div>`;
      return;
    }

    if (state.cmdIndex >= matches.length) state.cmdIndex = 0;

    dom.cmdResults.innerHTML = matches
      .map(
        (p, idx) => `
        <button
          type="button"
          class="cmd-item${idx === state.cmdIndex ? " is-selected" : ""}"
          data-cmd-id="${escapeHtml(p.id)}"
          role="option"
          aria-selected="${idx === state.cmdIndex ? "true" : "false"}"
        >
          <span class="cmd-item-left">
            <span class="mono" style="font-size:12px;color:var(--accent)">${escapeHtml(p.index)}</span>
            <span style="min-width:0">
              <div class="cmd-item-title">${escapeHtml(p.title)}</div>
              <div class="cmd-item-sub">${escapeHtml(p.subtitle)}</div>
            </span>
          </span>
          <span class="pill-mini">${escapeHtml(p.categoryLabel)}</span>
        </button>
      `
      )
      .join("");

    dom.cmdResults.querySelectorAll(".cmd-item").forEach((item, idx) => {
      item.addEventListener("mouseenter", () => {
        state.cmdIndex = idx;
        dom.cmdResults.querySelectorAll(".cmd-item").forEach((el, i) => {
          el.classList.toggle("is-selected", i === idx);
        });
      });
      item.addEventListener("click", () => {
        const id = item.dataset.cmdId;
        closeCmdPalette();
        openProjectModal(id);
      });
    });
  }

  function openCmdPalette() {
    state.cmdOpen = true;
    state.cmdIndex = 0;
    dom.cmdPalette.hidden = false;
    dom.cmdInput.value = "";
    document.body.classList.add("no-scroll");
    renderCmdResults();
    requestAnimationFrame(() => dom.cmdInput.focus());
  }

  function closeCmdPalette() {
    if (!state.cmdOpen) return;
    state.cmdOpen = false;
    dom.cmdPalette.hidden = true;
    if (!state.activeProjectId) {
      document.body.classList.remove("no-scroll");
    }
  }

  function initCommandPalette() {
    dom.openCmdBtn.addEventListener("click", openCmdPalette);
    dom.cmdClose.addEventListener("click", closeCmdPalette);
    dom.cmdPalette.addEventListener("click", (e) => {
      if (e.target === dom.cmdPalette) closeCmdPalette();
    });

    dom.cmdInput.addEventListener("input", () => {
      state.cmdIndex = 0;
      renderCmdResults();
    });

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (state.cmdOpen) closeCmdPalette();
        else openCmdPalette();
        return;
      }

      if (state.cmdOpen) {
        const matches = getCmdMatches(dom.cmdInput.value);
        if (e.key === "Escape") {
          e.preventDefault();
          closeCmdPalette();
        } else if (e.key === "ArrowDown" && matches.length) {
          e.preventDefault();
          state.cmdIndex = (state.cmdIndex + 1) % matches.length;
          renderCmdResults();
        } else if (e.key === "ArrowUp" && matches.length) {
          e.preventDefault();
          state.cmdIndex = (state.cmdIndex - 1 + matches.length) % matches.length;
          renderCmdResults();
        } else if (e.key === "Enter" && matches[state.cmdIndex]) {
          e.preventDefault();
          const chosen = matches[state.cmdIndex].id;
          closeCmdPalette();
          openProjectModal(chosen);
        }
        return;
      }

      if (!dom.modal.hidden) {
        if (e.key === "Escape") closeProjectModal();
        else if (e.key === "ArrowLeft") stepModal(-1);
        else if (e.key === "ArrowRight") stepModal(1);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Copy Email Pill & Active Nav Spy
     ------------------------------------------------------------------------ */
  function initCopyEmail() {
    if (!dom.copyEmailBtn) return;
    dom.copyEmailBtn.addEventListener("click", async () => {
      const email = site.email;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(email);
        } else {
          const area = document.createElement("textarea");
          area.value = email;
          area.style.position = "fixed";
          area.style.opacity = "0";
          document.body.appendChild(area);
          area.select();
          document.execCommand("copy");
          document.body.removeChild(area);
        }
        dom.copyEmailBtn.classList.add("is-copied");
        dom.copyBadge.textContent = "已复制 ✓";
        showToast(`邮箱 ${email} 已复制到剪贴板`);
        setTimeout(() => {
          dom.copyEmailBtn.classList.remove("is-copied");
          dom.copyBadge.textContent = "复制邮箱";
        }, 2200);
      } catch {
        showToast(`请手动联系：${email}`);
      }
    });
  }

  function initScrollSpy() {
    const sections = ["works", "craft", "contact"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (!sections.length || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          dom.navLinks.forEach((link) => {
            link.classList.toggle("is-active", link.getAttribute("href") === `#${id}`);
          });
        });
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );

    sections.forEach((sec) => observer.observe(sec));
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  initSiteMeta();
  initFilters();
  initViewSwitcher();
  renderWorks();
  bindSpotlightCards(document);
  initHeroOrbit();
  initModal();
  initCommandPalette();
  initCopyEmail();
  initScrollSpy();
})();
