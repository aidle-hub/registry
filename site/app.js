// =========================================================================
// Aidle 组件市场官网主控制器（真实 index.json 驱动 + 统一详情安装弹窗 + aidle:// 深链唤起）
// =========================================================================

(function () {
  const {
    CATEGORIES,
    AIDLE_RELEASES_URL,
    escapeHtml,
    icon,
    formatBytes,
    normalizePlugin,
    setCatalog,
    getCatalog,
    getEntry,
    avatarHtml,
    renderWidget,
    refreshClock,
    buildSingleInstallUri,
    buildBatchInstallUri,
    launchAidleProtocol,
  } = window.AidleRegistry;

  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];

  const THEME_KEY = "aidle.registry.theme.v1";
  const BOOKMARKS_KEY = "aidle.registry.bookmarks.v1";

  const state = {
    loading: true,
    loadError: false,
    indexMeta: null,
    source: "all", // all | official | community
    category: "all",
    savedOnly: false,
    query: "",
    browsing: false,
    bookmarks: new Set(),
  };

  try {
    const saved = JSON.parse(window.localStorage.getItem(BOOKMARKS_KEY) || "[]");
    if (Array.isArray(saved)) saved.forEach((id) => state.bookmarks.add(String(id)));
  } catch {}

  function saveBookmarks() {
    try {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...state.bookmarks]));
    } catch {}
  }

  function hydrateIcons() {
    $$("[data-icon]").forEach((el) => {
      el.innerHTML = icon(el.dataset.icon, Number(el.dataset.size || 16));
    });
  }

  function updateThemeIcon() {
    const isLight = document.documentElement.classList.contains("light");
    const btn = $("#web-theme-btn");
    if (btn) btn.innerHTML = icon(isLight ? "Moon" : "Sun", 15);
  }

  function toggleTheme() {
    const nextLight = !document.documentElement.classList.contains("light");
    document.documentElement.classList.toggle("light", nextLight);
    try {
      window.localStorage.setItem(THEME_KEY, nextLight ? "light" : "dark");
    } catch {}
    updateThemeIcon();
  }

  function showToast(message, actionLabel = null, onAction = null) {
    const stack = $("#toast-stack");
    const item = document.createElement("div");
    item.className = "toast-item";
    const span = document.createElement("span");
    span.textContent = message;
    item.append(span);
    if (actionLabel && onAction) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toast-action";
      btn.textContent = actionLabel;
      btn.addEventListener("click", () => {
        onAction();
        item.remove();
      });
      item.append(btn);
    }
    stack.append(item);
    setTimeout(() => {
      item
        .animate(
          [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "translateY(6px)" },
          ],
          { duration: 200 },
        )
        .addEventListener("finish", () => item.remove());
    }, 3400);
  }

  function filteredCatalog() {
    const q = state.query.trim().toLowerCase();
    return getCatalog().filter((item) => {
      if (state.source === "official" && !item.official) return false;
      if (state.source === "community" && item.official) return false;
      if (state.savedOnly && !state.bookmarks.has(item.id)) return false;
      if (state.category !== "all" && !item.tags.includes(state.category)) return false;
      if (!q) return true;
      const hay = [
        item.name,
        item.author,
        item.authorGithub,
        item.id,
        ...item.keywords,
        item.description,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  function renderFeed() {
    const feed = $("#feed");
    if (state.loading) {
      feed.innerHTML = `<div class="empty-state">
        <span class="empty-icon">${icon("RefreshCw", 22)}</span>
        <h3>正在加载组件市场</h3>
        <p>所有上架组件均经人工源码审核，并在 Aidle 客户端完成安全校验后安装</p>
      </div>`;
      return;
    }

    if (state.loadError) {
      feed.innerHTML = `<div class="empty-state">
        <span class="empty-icon">${icon("ShieldAlert", 22)}</span>
        <h3>暂时无法加载组件列表</h3>
        <p>请检查网络连接，或点击下方按钮重新拉取 index.json</p>
        <div class="empty-actions">
          <button type="button" class="pill-btn primary" id="retry-index-btn">重新加载</button>
        </div>
      </div>`;
      $("#retry-index-btn")?.addEventListener("click", () => void loadRegistryIndex());
      return;
    }

    const allCount = getCatalog().length;
    const list = filteredCatalog();
    if (!list.length) {
      const hasFilters = Boolean(
        state.query.trim() || state.category !== "all" || state.savedOnly || state.source !== "all",
      );
      feed.innerHTML = `<div class="empty-state">
        <span class="empty-icon">${icon(state.savedOnly ? "Bookmark" : allCount === 0 ? "Package" : "Search", 22)}</span>
        <h3>${
          state.savedOnly
            ? "还没有收藏的组件"
            : allCount === 0
              ? "组件市场正在准备首批组件"
              : "没有找到符合条件的组件"
        }</h3>
        <p>${
          state.savedOnly
            ? "点击任意组件卡片右下角的书签图标，即可将喜欢的桌面组件收入收藏。"
            : allCount === 0
              ? "你可以直接用本机 AI Agent 在 Aidle 里生成专属组件，或参考投稿指南向仓库提交 PR。"
              : "试试更换关键词，或者直接用你的 AI Agent 定制一个专属桌面组件。"
        }</p>
        <div class="empty-actions">
          ${hasFilters ? `<button type="button" class="pill-btn" id="reset-filters-btn">重置筛选</button>` : ""}
          <button type="button" class="pill-btn ai-btn" id="empty-agent-btn">
            ${icon("Sparkles", 13)}
            <span>AI 定制组件</span>
          </button>
        </div>
      </div>`;
      $("#reset-filters-btn")?.addEventListener("click", resetFilters);
      $("#empty-agent-btn")?.addEventListener("click", openWebAgentHandoffModal);
      return;
    }

    feed.innerHTML = list
      .map((item) => {
        const onDesk = window.AidleStage.hasId(item.id);
        const saved = state.bookmarks.has(item.id);
        const safeId = escapeHtml(item.id);
        const safeName = escapeHtml(item.name);
        const safeAuthor = escapeHtml(item.author);

        return `<article class="tile${onDesk ? " on-desk" : ""}" role="listitem" data-id="${safeId}">
          <div class="sample tone-${escapeHtml(item.tone)}" data-card-body="${safeId}" draggable="true" tabindex="0" role="button" aria-label="${onDesk ? "移出" : "放入"}预览桌面 ${safeName}">
            <div class="widget-shell">${renderWidget(item)}</div>
            <span class="sample-hover-cue">${onDesk ? "已在桌面 点击移出" : "点击放上桌面"}</span>
          </div>
          <div class="strip">
            <div class="strip-meta">
              <div class="item-title">
                <span>${safeName}</span>
                ${item.official ? `<span class="badge-official">官方</span>` : ""}
              </div>
              <span class="item-author">${safeAuthor}</span>
            </div>
            <div class="strip-actions">
              <button type="button" class="card-icon-btn bookmark" data-card-bookmark="${safeId}" aria-pressed="${saved}" title="${saved ? "取消收藏" : "收藏组件"}" aria-label="${saved ? "取消收藏" : "收藏组件"}">
                ${icon("Bookmark", 15)}
              </button>
              <button type="button" class="card-icon-btn" data-card-open="${safeId}" title="查看详细信息" aria-label="查看 ${safeName} 详细信息">
                ${icon("Info", 15)}
              </button>
              <button type="button" class="pick-btn" data-card-pick="${safeId}" aria-pressed="${onDesk}" title="${onDesk ? "从预览桌面移出" : "放到预览桌面"}" aria-label="${onDesk ? "从预览桌面移出" : "放到预览桌面"}">
                ${icon(onDesk ? "Check" : "Plus", 14)}
              </button>
            </div>
          </div>
        </article>`;
      })
      .join("");

    refreshClock();
  }

  function resetFilters() {
    state.source = "all";
    state.category = "all";
    state.savedOnly = false;
    state.query = "";
    $("#search-input").value = "";
    $("#search-clear").hidden = true;
    $$("[data-source]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.source === "all")),
    );
    $("#saved-filter").setAttribute("aria-pressed", "false");
    updateCategoryLabel();
    renderFeed();
  }

  // ── 卡片点击与拖拽交互 ──
  $("#feed").addEventListener("click", (e) => {
    const bookmarkBtn = e.target.closest("[data-card-bookmark]");
    if (bookmarkBtn) {
      const id = bookmarkBtn.dataset.cardBookmark;
      if (state.bookmarks.has(id)) state.bookmarks.delete(id);
      else state.bookmarks.add(id);
      saveBookmarks();
      renderFeed();
      return;
    }

    const openBtn = e.target.closest("[data-card-open]");
    if (openBtn) {
      openComponentModal(openBtn.dataset.cardOpen);
      return;
    }

    const pickBtn = e.target.closest("[data-card-pick]");
    if (pickBtn) {
      const id = pickBtn.dataset.cardPick;
      const sampleEl = pickBtn.closest(".tile")?.querySelector(".sample");
      handleCardToStage(id, sampleEl);
      return;
    }

    const bodyEl = e.target.closest("[data-card-body]");
    if (bodyEl) {
      handleCardToStage(bodyEl.dataset.cardBody, bodyEl);
    }
  });

  $("#feed").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const bodyEl = e.target.closest("[data-card-body]");
    if (!bodyEl) return;
    e.preventDefault();
    bodyEl.click();
  });

  $("#feed").addEventListener("dragstart", (e) => {
    const sample = e.target.closest("[data-card-body]");
    if (!sample) return;
    if (state.browsing) setBrowsing(false);
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData("text/aidle-id", sample.dataset.cardBody);
  });

  function handleCardToStage(id, sourceEl) {
    const entry = getEntry(id);
    if (!entry) return;
    if (state.browsing) {
      const added = window.AidleStage.toggleId(id, null);
      showToast(
        added ? `已将「${entry.name}」加入预览桌面` : `已从预览桌面移出「${entry.name}」`,
        "查看预览",
        () => setBrowsing(false),
      );
      return;
    }
    window.AidleStage.toggleId(id, sourceEl);
  }

  // ── 3×3 分类弹层 ──
  const categoryBtn = $("#category-btn");
  const categoryPopover = $("#category-popover");

  function updateCategoryLabel() {
    const info = CATEGORIES[state.category] || CATEGORIES.all;
    $("#category-label").textContent = info.label;
    categoryBtn.dataset.active = String(state.category !== "all");
  }

  function renderCategoryPopover() {
    categoryPopover.innerHTML = Object.entries(CATEGORIES)
      .map(
        ([key, info]) =>
          `<button type="button" data-cat="${escapeHtml(key)}" aria-pressed="${state.category === key}">${icon(info.icon, 18)}<span>${escapeHtml(info.label)}</span></button>`,
      )
      .join("");
  }

  function closeCategoryPopover() {
    categoryPopover.hidden = true;
    categoryBtn.setAttribute("aria-expanded", "false");
  }

  function toggleCategoryPopover() {
    if (!categoryPopover.hidden) {
      closeCategoryPopover();
      return;
    }
    renderCategoryPopover();
    categoryPopover.hidden = false;
    categoryBtn.setAttribute("aria-expanded", "true");

    const rect = categoryBtn.getBoundingClientRect();
    const popW = categoryPopover.offsetWidth || 312;
    const popH = categoryPopover.offsetHeight || 206;
    const left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.right - popW));
    const spaceBelow = window.innerHeight - rect.bottom - 14;
    const top = spaceBelow >= popH ? rect.bottom + 8 : Math.max(12, rect.top - popH - 8);
    categoryPopover.style.left = Math.round(left) + "px";
    categoryPopover.style.top = Math.round(top) + "px";
  }

  categoryBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleCategoryPopover();
  });

  categoryPopover.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-cat]");
    if (!btn) return;
    state.category = btn.dataset.cat;
    updateCategoryLabel();
    closeCategoryPopover();
    renderFeed();
  });

  document.addEventListener("click", (e) => {
    if (
      !categoryPopover.hidden &&
      !categoryPopover.contains(e.target) &&
      !categoryBtn.contains(e.target)
    ) {
      closeCategoryPopover();
    }
  });

  // ── 展开全库 / 返回预览开关 ──
  const toggleExpandBtn = $("#toggle-expand");
  const expandLabel = $("#expand-label");
  const expandBadge = $("#expand-badge");

  function syncExpandButton() {
    const count = window.AidleStage.allIdsOnDesk().length;
    toggleExpandBtn.setAttribute("aria-pressed", String(state.browsing));
    toggleExpandBtn.querySelector("span[data-icon]").innerHTML = icon(
      state.browsing ? "Monitor" : "LayoutGrid",
      14,
    );
    expandLabel.textContent = state.browsing ? "返回预览" : "展开全库";
    expandBadge.textContent = String(count);
    expandBadge.hidden = !state.browsing || count === 0;
  }

  function setBrowsing(next) {
    state.browsing = Boolean(next);
    document.body.classList.toggle("browsing", state.browsing);
    syncExpandButton();
  }

  toggleExpandBtn.addEventListener("click", () => setBrowsing(!state.browsing));

  // =========================================================================
  // 统一模态弹窗系统（详情与安装合一 / 整组导入 / AI 定制组件）
  // =========================================================================
  const modalRoot = $("#modal-root");

  function closeModal() {
    modalRoot.innerHTML = "";
  }

  function mountModal(innerHtml) {
    modalRoot.innerHTML = `<div class="modal-backdrop" id="active-modal-backdrop">${innerHtml}</div>`;
    $("#active-modal-backdrop").addEventListener("click", (e) => {
      if (e.target.id === "active-modal-backdrop") closeModal();
    });
  }

  function openComponentModal(id, { showHandoff = false } = {}) {
    const item = getEntry(id);
    if (!item) return;

    let handoffOpen = Boolean(showHandoff);
    const uri = buildSingleInstallUri(item);

    if (handoffOpen && uri) {
      launchAidleProtocol(uri);
    }

    function renderUnified() {
      const saved = state.bookmarks.has(id);
      const onDesk = window.AidleStage.hasId(id);

      mountModal(`
        <div class="modal-card${handoffOpen ? " handoff-active" : ""}" role="dialog" aria-modal="true" aria-label="${escapeHtml(item.name)} 详情与安装">
          <div class="modal-hero tone-${escapeHtml(item.tone)}">
            <div class="widget-shell">${renderWidget(item)}</div>
            <div class="modal-hero-acts">
              <button type="button" class="modal-hero-btn" id="unified-bookmark" aria-pressed="${saved}" title="${saved ? "取消收藏" : "收藏组件"}" aria-label="${saved ? "取消收藏" : "收藏组件"}">
                ${icon("Bookmark", 15)}
              </button>
              <button type="button" class="modal-hero-btn" id="unified-close" title="关闭" aria-label="关闭弹窗">
                ${icon("X", 15)}
              </button>
            </div>
          </div>

          <div class="modal-body">
            <div class="modal-identity">
              ${avatarHtml(item, 42)}
              <div>
                <h2>${escapeHtml(item.name)}</h2>
                <div class="meta-row">
                  <span>${escapeHtml(item.author)}</span>
                  ${item.official ? `<span class="badge-official">官方</span>` : `<span class="perm-tag">社区</span>`}
                  <span class="mono-num">v${escapeHtml(item.version)}</span>
                </div>
              </div>
            </div>

            <p class="modal-desc">${escapeHtml(item.description || "暂无组件简介")}</p>

            <div class="drawer-section">
              <div class="drawer-section-title">
                ${icon(item.hasSensitive ? "ShieldAlert" : "ShieldCheck", 14)}
                <span>权限与安全说明</span>
              </div>
              <div class="perm-tags">
                ${!item.hasSensitive ? `<span class="perm-tag safe">纯本地运行 无需联网</span>` : ""}
                ${item.permissions
                  .map(
                    (p) =>
                      `<span class="perm-tag${p.sensitive ? " sensitive" : ""}">${p.sensitive ? icon("ShieldAlert", 12) : ""}${escapeHtml(p.label)}</span>`,
                  )
                  .join("")}
              </div>
              ${item.permissionNotes ? `<p class="perm-note">${escapeHtml(item.permissionNotes)}</p>` : ""}
            </div>

            ${
              handoffOpen && uri
                ? `<div class="handoff-inline">
                    <div class="handoff-inline-head">
                      <span>已尝试唤起本地 Aidle 安装确认</span>
                    </div>
                    <div class="uri-box">${escapeHtml(uri)}</div>
                    <p class="perm-note">如未弹出 Aidle 客户端，说明本机尚未安装 Aidle。下载安装后即可一键安全导入并接入本机 AI Agent 定制组件。</p>
                    <div class="handoff-inline-acts">
                      <a class="modal-btn primary" href="${AIDLE_RELEASES_URL}" target="_blank" rel="noopener noreferrer" style="height:30px;font-size:12px">
                        ${icon("Download", 13)}
                        <span>下载 Aidle for Windows</span>
                      </a>
                      <button type="button" class="modal-btn" id="unified-copy-uri" style="height:30px;font-size:12px">
                        ${icon("Copy", 13)}
                        <span>复制导入链接</span>
                      </button>
                    </div>
                  </div>`
                : ""
            }

            <details class="tech-accordion">
              <summary>
                <span>校验与版本信息</span>
                ${icon("ChevronDown", 14)}
              </summary>
              <div class="tech-grid">
                <dl class="tech-row"><dt>组件标识</dt><dd class="mono-num">${escapeHtml(item.id)}</dd></dl>
                <dl class="tech-row"><dt>包体积</dt><dd class="mono-num">${escapeHtml(formatBytes(item.packageBytes))}</dd></dl>
                <dl class="tech-row"><dt>最低宿主版本</dt><dd class="mono-num">${escapeHtml(item.minAidleVersion)}</dd></dl>
                ${item.license ? `<dl class="tech-row"><dt>开源协议</dt><dd>${escapeHtml(item.license)}</dd></dl>` : ""}
                ${item.sha256 ? `<dl class="tech-row"><dt>SHA-256</dt><dd class="mono-num">${escapeHtml(item.sha256)}</dd></dl>` : ""}
                ${item.sourceCommit ? `<dl class="tech-row"><dt>锁定提交</dt><dd class="mono-num">${escapeHtml(item.sourceCommit.slice(0, 12))}</dd></dl>` : ""}
                <div class="tech-links">
                  ${
                    item.repo
                      ? `<a href="${escapeHtml(item.repo)}" target="_blank" rel="noopener noreferrer">${icon("ExternalLink", 12)}查看源码仓库</a>`
                      : ""
                  }
                  ${
                    item.packageRel
                      ? `<a href="${escapeHtml(item.packageRel)}" download>${icon("Download", 12)}下载 .aidlepkg</a>`
                      : ""
                  }
                  ${item.funding
                    .map(
                      (f) =>
                        `<a href="${escapeHtml(f.url)}" target="_blank" rel="noopener noreferrer">${icon("Heart", 12)}${
                          f.type === "afdian"
                            ? "爱发电支持"
                            : f.type === "github-sponsors"
                              ? "GitHub Sponsors"
                              : "赞助支持"
                        }</a>`,
                    )
                    .join("")}
                </div>
              </div>
            </details>
          </div>

          <div class="modal-foot">
            <button type="button" class="modal-btn" id="unified-toggle-desk">
              ${icon(onDesk ? "X" : "Plus", 14)}
              <span>${onDesk ? "移出预览桌面" : "放入预览桌面"}</span>
            </button>
            <button type="button" class="modal-btn primary" id="unified-web-install" ${uri ? "" : "disabled"}>
              ${icon("Download", 14)}
              <span>${handoffOpen ? "重新唤起" : "在 Aidle 中安装"}</span>
            </button>
          </div>
        </div>
      `);

      refreshClock();

      $("#unified-close").addEventListener("click", closeModal);
      $("#unified-bookmark").addEventListener("click", () => {
        if (state.bookmarks.has(id)) state.bookmarks.delete(id);
        else state.bookmarks.add(id);
        saveBookmarks();
        renderFeed();
        renderUnified();
      });

      $("#unified-toggle-desk").addEventListener("click", () => {
        window.AidleStage.toggleId(id, null);
        renderUnified();
      });

      $("#unified-web-install").addEventListener("click", () => {
        if (!uri) return;
        launchAidleProtocol(uri);
        handoffOpen = true;
        renderUnified();
      });

      $("#unified-copy-uri")?.addEventListener("click", () => {
        if (!uri) return;
        navigator.clipboard?.writeText(uri).catch(() => {});
        showToast("已复制导入协议链接");
      });
    }

    renderUnified();
  }

  function openBatchInstallModal(ids) {
    const entries = ids.map(getEntry).filter(Boolean);
    if (!entries.length) return;
    if (entries.length === 1) {
      openComponentModal(entries[0].id, { showHandoff: true });
      return;
    }

    const checkedIds = new Set(entries.map((e) => e.id));

    function buildPermissionsSummary() {
      const seen = new Set();
      const list = [];
      for (const item of entries) {
        if (!checkedIds.has(item.id)) continue;
        for (const p of item.permissions) {
          const sig = `${p.label}:${p.sensitive}`;
          if (!seen.has(sig)) {
            seen.add(sig);
            list.push(p);
          }
        }
      }
      return list;
    }

    function renderBatch() {
      const selectedEntries = entries.filter((e) => checkedIds.has(e.id));
      const selectedCount = selectedEntries.length;
      const uri = buildBatchInstallUri(selectedEntries);
      const perms = buildPermissionsSummary();
      const sensitiveList = perms.filter((p) => p.sensitive);

      mountModal(`
        <div class="modal-card" role="dialog" aria-modal="true" aria-label="导入桌面组件组合到 Aidle">
          <div class="modal-head">
            <div class="modal-icon">${icon("Download", 18)}</div>
            <div class="modal-head-text">
              <h3>导入这 ${selectedCount} 个组件到 Aidle</h3>
              <p>将所选组件一次性带入 Aidle 客户端，由你核对权限并滑动确认安装</p>
            </div>
            <button type="button" class="icon-btn" id="modal-close-x" aria-label="关闭">${icon("X", 15)}</button>
          </div>

          <div class="modal-body">
            <div class="import-list">
              ${entries
                .map(
                  (item) => `<label class="import-item">
                    <input type="checkbox" data-check-id="${escapeHtml(item.id)}" ${checkedIds.has(item.id) ? "checked" : ""}>
                    ${avatarHtml(item, 32)}
                    <div class="import-item-meta">
                      <strong>${escapeHtml(item.name)}</strong>
                      <small>${escapeHtml(item.author)} <span class="mono-num">v${escapeHtml(item.version)}</span></small>
                    </div>
                    ${item.official ? `<span class="badge-official">官方</span>` : `<span class="perm-tag">社区</span>`}
                  </label>`,
                )
                .join("")}
            </div>

            <div class="drawer-section">
              <div class="drawer-section-title">
                ${icon(sensitiveList.length ? "ShieldAlert" : "ShieldCheck", 14)}
                <span>${sensitiveList.length ? "涉及的权限汇总" : "安全校验说明"}</span>
              </div>
              <div class="perm-tags">
                ${
                  sensitiveList.length === 0
                    ? `<span class="perm-tag safe">均为纯本地运行组件，无需联网或敏感权限</span>`
                    : perms
                        .map(
                          (p) =>
                            `<span class="perm-tag${p.sensitive ? " sensitive" : ""}">${p.sensitive ? icon("ShieldAlert", 12) : ""}${escapeHtml(p.label)}</span>`,
                        )
                        .join("")
                }
              </div>
            </div>

            ${
              uri
                ? `<div class="handoff-inline">
                    <div class="handoff-inline-head"><span>导入协议与未安装兜底</span></div>
                    <div class="uri-box">${escapeHtml(uri)}</div>
                    <div class="handoff-inline-acts">
                      <a class="modal-btn primary" href="${AIDLE_RELEASES_URL}" target="_blank" rel="noopener noreferrer" style="height:30px;font-size:12px">
                        ${icon("Download", 13)}
                        <span>下载 Aidle for Windows</span>
                      </a>
                      <button type="button" class="modal-btn" id="batch-copy-uri" style="height:30px;font-size:12px">
                        ${icon("Copy", 13)}
                        <span>复制导入链接</span>
                      </button>
                    </div>
                  </div>`
                : ""
            }
          </div>

          <div class="modal-foot">
            <button type="button" class="modal-btn" id="batch-cancel">取消</button>
            <button type="button" class="modal-btn primary" id="batch-launch" ${uri ? "" : "disabled"}>
              ${icon("Download", 13)}
              <span>在 Aidle 中导入</span>
            </button>
          </div>
        </div>
      `);

      $("#modal-close-x").addEventListener("click", closeModal);
      $("#batch-cancel").addEventListener("click", closeModal);
      $("#batch-copy-uri")?.addEventListener("click", () => {
        if (!uri) return;
        navigator.clipboard?.writeText(uri).catch(() => {});
        showToast("已复制整组导入协议链接");
      });
      $("#batch-launch").addEventListener("click", () => {
        if (!uri) return;
        launchAidleProtocol(uri);
        showToast("已尝试唤起 Aidle 打开批量导入确认");
      });

      $$("input[data-check-id]", modalRoot).forEach((cb) => {
        cb.addEventListener("change", () => {
          if (cb.checked) checkedIds.add(cb.dataset.checkId);
          else checkedIds.delete(cb.dataset.checkId);
          renderBatch();
        });
      });
    }

    renderBatch();
  }

  function openWebAgentHandoffModal() {
    const uri = "aidle://navigate?tab=create";
    launchAidleProtocol(uri);

    mountModal(`
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="前往 Aidle 新增桌面组件">
        <div class="modal-head">
          <div class="modal-icon ai">${icon("Sparkles", 18)}</div>
          <div class="modal-head-text">
            <h3>前往 Aidle「新增桌面组件」</h3>
            <p>Aidle 支持接入你本机的 AI Agent（MCP 与 Skill），用自然语言即可创建并热更新专属桌面组件</p>
          </div>
          <button type="button" class="icon-btn" id="modal-close-x" aria-label="关闭">${icon("X", 15)}</button>
        </div>

        <div class="modal-body">
          <div class="uri-box">${uri}</div>
          <div class="drawer-section">
            <div class="drawer-section-title">
              ${icon("Info", 14)}
              <span>还没有安装 Aidle？</span>
            </div>
            <p class="perm-note">安装 Aidle 后，在主控台一键接入 Qoder、Codex CLI、Claude Code 等本机 AI 编程助手，说一句话即可把想法变成液态玻璃桌面组件。</p>
            <div class="handoff-inline-acts" style="margin-top:2px">
              <a class="modal-btn primary" href="${AIDLE_RELEASES_URL}" target="_blank" rel="noopener noreferrer" style="height:32px;font-size:12px">
                ${icon("Download", 13)}
                <span>下载 Aidle for Windows</span>
              </a>
              <button type="button" class="modal-btn" id="agent-copy-uri" style="height:32px;font-size:12px">
                ${icon("Copy", 13)}
                <span>复制唤起链接</span>
              </button>
            </div>
          </div>
        </div>

        <div class="modal-foot">
          <button type="button" class="modal-btn" id="agent-cancel">关闭</button>
          <button type="button" class="modal-btn primary" id="agent-relaunch">
            ${icon("Sparkles", 13)}
            <span>重新唤起 Aidle</span>
          </button>
        </div>
      </div>
    `);

    $("#modal-close-x").addEventListener("click", closeModal);
    $("#agent-cancel").addEventListener("click", closeModal);
    $("#agent-copy-uri").addEventListener("click", () => {
      navigator.clipboard?.writeText(uri).catch(() => {});
      showToast("已复制链接 aidle://navigate?tab=create");
    });
    $("#agent-relaunch").addEventListener("click", () => {
      launchAidleProtocol(uri);
      showToast("已重新尝试唤起 Aidle");
    });
  }

  // =========================================================================
  // 真实 index.json 拉取与事件绑定
  // =========================================================================
  async function loadRegistryIndex() {
    state.loading = true;
    state.loadError = false;
    renderFeed();

    try {
      const resp = await fetch("./index.json", { cache: "no-cache" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const doc = await resp.json();
      const rawPlugins = Array.isArray(doc?.plugins) ? doc.plugins : [];
      const normalized = rawPlugins.map(normalizePlugin).filter(Boolean);
      setCatalog(normalized);
      state.indexMeta = {
        serial: Number(doc?.serial || 0),
        generatedAt: String(doc?.generatedAt || ""),
      };
      state.loading = false;

      const metaEl = $("#registry-meta-text");
      if (metaEl) {
        const parts = [`共 ${normalized.length} 个已审核组件`];
        if (state.indexMeta.generatedAt) parts.push(`更新于 ${state.indexMeta.generatedAt.slice(0, 10)}`);
        metaEl.textContent = parts.join("  ");
      }

      window.AidleStage.hydrateCatalog();
      renderFeed();
    } catch {
      state.loading = false;
      state.loadError = true;
      setCatalog([]);
      renderFeed();
    }
  }

  $$("[data-source]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.source = btn.dataset.source;
      $$("[data-source]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      renderFeed();
    });
  });

  $("#saved-filter").addEventListener("click", () => {
    state.savedOnly = !state.savedOnly;
    $("#saved-filter").setAttribute("aria-pressed", String(state.savedOnly));
    renderFeed();
  });

  const searchInput = $("#search-input");
  const searchClear = $("#search-clear");
  searchInput.addEventListener("input", () => {
    state.query = searchInput.value;
    searchClear.hidden = !state.query;
    renderFeed();
  });
  searchClear.addEventListener("click", () => {
    state.query = "";
    searchInput.value = "";
    searchClear.hidden = true;
    searchInput.focus();
    renderFeed();
  });

  $("#web-agent-btn").addEventListener("click", openWebAgentHandoffModal);
  $("#web-theme-btn").addEventListener("click", toggleTheme);
  $("#web-brand-link").addEventListener("click", (e) => {
    e.preventDefault();
    if (state.browsing) setBrowsing(false);
    $("#feed-scroll").scrollTo({ top: 0, behavior: "smooth" });
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    } else if (e.key === "Escape") {
      if (modalRoot.innerHTML) closeModal();
      else if (!categoryPopover.hidden) closeCategoryPopover();
    }
  });

  hydrateIcons();
  updateThemeIcon();
  updateCategoryLabel();

  window.AidleStage.initWallpaper({
    onDeskChange: () => {
      syncExpandButton();
      renderFeed();
    },
    onOpenDetails: (id) => openComponentModal(id),
    onRequestInstall: (ids) => {
      if (ids.length === 1) openComponentModal(ids[0], { showHandoff: true });
      else openBatchInstallModal(ids);
    },
    onToast: (msg, label, fn) => showToast(msg, label, fn),
  });

  void loadRegistryIndex();
  setInterval(refreshClock, 15000);
})();
