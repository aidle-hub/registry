// =========================================================================
// Aidle 官网顶部固定实时预览舞台引擎
// 5 款壁纸 Hover 预览 + 本地上传 / 抛物线飞入 / 点击出选框 / 刻意重叠磁吸合并
// =========================================================================

window.AidleStage = (function () {
  const { SCENES, icon, getEntry, getCatalog, renderWidget, refreshClock } = window.AidleRegistry;
  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const TIP_KEY = "aidle.registry.stageTipSeen.v1";
  const MAX_WALL_FILE_BYTES = 15 * 1024 * 1024;

  const stageEl = $("#stage");
  const surfaceEl = $("#stage-surface");
  const deskLayer = $("#desk-layer");
  const ornamentEl = $("#ornament");
  const wallStripEl = $("#wall-strip");
  const wallLocalBtn = $("#wall-local");
  const wallFileInput = $("#wall-file");
  const wallErrorEl = $("#wall-error");
  const emptyCueEl = $("#stage-empty-cue");
  const onboardingTipEl = $("#stage-onboarding-tip");
  const snapV = $("#snap-v");
  const snapH = $("#snap-h");
  const mergeHintEl = $("#merge-hint");

  const tidyBtn = $("#tidy-btn");
  const shareBtn = $("#share-btn");
  const clearBtn = $("#clear-btn");
  const batchInstallBtn = $("#batch-install-btn");
  const batchInstallLabel = $("#batch-install-label");

  let nodes = [];
  let selectedNodeId = null;
  let activeWall = 0; // 默认雪山
  let localWallUrl = null;
  let peekTimer = null;
  let peeking = false;
  let loadSeq = 0;
  let tipTimer = null;
  let callbacks = {};

  function defaultIds() {
    return getCatalog()
      .slice(0, 3)
      .map((item) => item.id);
  }

  function allIdsOnDesk() {
    const out = [];
    for (const n of nodes) {
      for (const id of n.ids) out.push(id);
    }
    return out;
  }

  function hasId(id) {
    return nodes.some((n) => n.ids.includes(id));
  }

  function notifyChange() {
    const ids = allIdsOnDesk();
    const count = ids.length;
    const hasCatalog = getCatalog().length > 0;
    emptyCueEl.hidden = count > 0 || !hasCatalog;
    tidyBtn.hidden = count === 0;
    shareBtn.hidden = count === 0;
    clearBtn.hidden = count === 0;
    batchInstallBtn.hidden = count === 0;
    batchInstallLabel.textContent =
      count === 1 ? "安装这个组件到 Aidle" : `安装这 ${count} 个到 Aidle`;
    callbacks.onDeskChange?.(ids);
  }

  function showOnboardingTipIfNeeded() {
    if (!getCatalog().length) return;
    try {
      if (window.localStorage.getItem(TIP_KEY)) return;
    } catch {}
    onboardingTipEl.classList.add("show");
    clearTimeout(tipTimer);
    tipTimer = setTimeout(dismissOnboardingTip, 4200);
  }

  function dismissOnboardingTip() {
    clearTimeout(tipTimer);
    if (!onboardingTipEl.classList.contains("show")) return;
    onboardingTipEl.classList.remove("show");
    onboardingTipEl.classList.add("hiding");
    try {
      window.localStorage.setItem(TIP_KEY, "1");
    } catch {}
  }

  function paintWallpaper(sceneId, customUrl, isPeek = false) {
    const paper = document.createElement("div");
    paper.className = customUrl ? "stage-paper custom-wall" : `stage-paper scene s${sceneId}`;
    if (customUrl) {
      paper.style.backgroundImage = `url("${customUrl}")`;
    }
    const prior = surfaceEl.lastElementChild;
    surfaceEl.append(paper);
    if (prior) {
      const anim = paper.animate(
        [
          { opacity: 0, transform: "scale(1.028)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: isPeek ? 320 : 440, easing: "cubic-bezier(0.19, 1, 0.28, 1)" },
      );
      anim.onfinish = () => {
        while (surfaceEl.children.length > 1) surfaceEl.firstElementChild.remove();
      };
    }
    if (!isPeek) {
      activeWall = customUrl ? -1 : sceneId;
      wallLocalBtn.setAttribute("aria-pressed", String(Boolean(customUrl)));
      $$("[data-scene]", wallStripEl).forEach((btn) => {
        btn.setAttribute("aria-pressed", String(Number(btn.dataset.scene) === activeWall));
      });
    }
  }

  function endPeek() {
    clearTimeout(peekTimer);
    if (!peeking) return;
    peeking = false;
    paintWallpaper(activeWall >= 0 ? activeWall : 0, localWallUrl, true);
  }

  function initWallStrip() {
    wallStripEl.innerHTML = SCENES.map(
      (s) =>
        `<button type="button" data-scene="${s.id}" title="${s.name}壁纸" aria-label="${s.name}壁纸" aria-pressed="${s.id === activeWall}"><span class="scene s${s.id}"></span></button>`,
    ).join("");

    wallStripEl.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-scene]");
      if (!btn) return;
      clearTimeout(peekTimer);
      peeking = false;
      if (localWallUrl) {
        URL.revokeObjectURL(localWallUrl);
        localWallUrl = null;
      }
      wallErrorEl.hidden = true;
      paintWallpaper(Number(btn.dataset.scene), null, false);
    });

    wallStripEl.addEventListener("pointerover", (e) => {
      if (e.pointerType !== "mouse") return;
      const btn = e.target.closest("button[data-scene]");
      if (!btn) return;
      const targetId = Number(btn.dataset.scene);
      if (targetId === activeWall && !localWallUrl) return;
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => {
        peeking = true;
        paintWallpaper(targetId, null, true);
      }, 150);
    });

    wallStripEl.addEventListener("pointerleave", endPeek);

    wallLocalBtn.addEventListener("click", () => wallFileInput.click());
    wallFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      wallFileInput.value = "";
      if (!file) return;
      const seq = ++loadSeq;
      if (
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > MAX_WALL_FILE_BYTES
      ) {
        wallErrorEl.hidden = false;
        return;
      }
      const url = URL.createObjectURL(file);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        if (seq !== loadSeq) {
          URL.revokeObjectURL(url);
          return;
        }
        if (localWallUrl) URL.revokeObjectURL(localWallUrl);
        localWallUrl = url;
        wallErrorEl.hidden = true;
        peeking = false;
        paintWallpaper(0, url, false);
      } catch {
        URL.revokeObjectURL(url);
        if (seq === loadSeq) wallErrorEl.hidden = false;
      }
    });
  }

  function nodeMarkup(node) {
    if (node.ids.length > 1) {
      return `<div class="dock-group">${node.ids
        .map((id) => `<div class="dock-slot"><div class="widget-shell">${renderWidget(id)}</div></div>`)
        .join("")}</div>`;
    }
    return `<div class="widget-shell">${renderWidget(node.ids[0])}</div>`;
  }

  function stageBounds() {
    const w = stageEl.clientWidth || 1000;
    const h = stageEl.clientHeight || 440;
    return { w, h, minX: 20, maxX: w - 20, minY: 64, maxY: h - 58 };
  }

  function deskZoom() {
    return (stageEl.clientWidth || 1000) <= 880 ? 0.8 : 1;
  }

  function applyNodeCoords() {
    const b = stageBounds();
    const z = deskZoom();
    for (const node of nodes) {
      const el = $(`.desk-node[data-node-id="${node.id}"]`, deskLayer);
      if (!el) continue;
      const nw = (el.offsetWidth || 240) * z;
      const nh = (el.offsetHeight || 130) * z;
      node.x = clamp(node.x, b.minX, Math.max(b.minX, b.maxX - nw));
      node.y = clamp(node.y, b.minY, Math.max(b.minY, b.maxY - nh));
      el.style.left = Math.round(node.x / z) + "px";
      el.style.top = Math.round(node.y / z) + "px";
    }
  }

  function renderDesk(animate = false) {
    const existing = new Map($$(".desk-node", deskLayer).map((el) => [el.dataset.nodeId, el]));
    const keepIds = new Set(nodes.map((n) => n.id));

    for (const [id, el] of existing) {
      if (!keepIds.has(id)) el.remove();
    }

    for (const node of nodes) {
      let el = existing.get(node.id);
      const signature = node.ids.join(",");
      if (!el) {
        el = document.createElement("div");
        el.className = "desk-node";
        el.dataset.nodeId = node.id;
        el.dataset.sig = signature;
        el.innerHTML = nodeMarkup(node);
        bindNodeDrag(el, node.id);
        deskLayer.append(el);
        if (animate) {
          el.animate(
            [
              { opacity: 0, transform: "scale(0.88)" },
              { opacity: 1, transform: "scale(1)" },
            ],
            { duration: 240, easing: "cubic-bezier(0.19, 1, 0.28, 1)" },
          );
        }
      } else if (el.dataset.sig !== signature) {
        el.dataset.sig = signature;
        el.innerHTML = nodeMarkup(node);
      }
      el.classList.toggle("selected", node.id === selectedNodeId);
    }

    refreshClock();
    applyNodeCoords();
    renderOrnament();
    notifyChange();
  }

  function autoArrange() {
    const b = stageBounds();
    const z = deskZoom();
    const usableW = b.maxX - b.minX;
    const usableH = b.maxY - b.minY;
    const count = nodes.length;
    if (!count) return;

    const items = nodes.map((node) => {
      const el = $(`.desk-node[data-node-id="${node.id}"]`, deskLayer);
      return {
        node,
        w: (el?.offsetWidth || 250) * z,
        h: (el?.offsetHeight || 140) * z,
      };
    });

    if (count === 3 && usableW >= 540) {
      const [a, c, d] = items;
      const leftW = Math.max(a.w, d.w);
      const pairGap = Math.max(24, Math.min(120, usableW - leftW - c.w - 80));
      const groupW = leftW + pairGap + c.w;
      const startX = Math.round(b.minX + Math.max(8, (usableW - groupW) / 2));
      const leftH = a.h + 16 + d.h;
      const leftTop = Math.round(b.minY + Math.max(8, (usableH - leftH) / 2));

      a.node.x = startX;
      a.node.y = leftTop;
      d.node.x = startX + 8;
      d.node.y = Math.round(leftTop + a.h + 16);
      c.node.x = Math.round(startX + leftW + pairGap);
      c.node.y = Math.round(b.minY + Math.max(12, (usableH - c.h) / 2));
      applyNodeCoords();
      renderOrnament();
      return;
    }

    const gapX = 24;
    const gapY = 18;
    const rows = [];
    let row = [];
    let rowW = 0;
    let rowH = 0;

    for (const item of items) {
      if (row.length && rowW + gapX + item.w > usableW) {
        rows.push({ items: row, w: rowW, h: rowH });
        row = [];
        rowW = 0;
        rowH = 0;
      }
      rowW += (row.length ? gapX : 0) + item.w;
      rowH = Math.max(rowH, item.h);
      row.push(item);
    }
    if (row.length) rows.push({ items: row, w: rowW, h: rowH });

    const totalH = rows.reduce((acc, r, i) => acc + r.h + (i ? gapY : 0), 0);
    let curY = b.minY + Math.max(4, (usableH - totalH) / 2);

    for (const r of rows) {
      let curX = b.minX + Math.max(0, (usableW - r.w) / 2);
      for (const item of r.items) {
        item.node.x = curX;
        item.node.y = curY + (r.h - item.h) / 2;
        curX += item.w + gapX;
      }
      curY += r.h + gapY;
    }
    applyNodeCoords();
    renderOrnament();
  }

  function findFreeSpot(w = 250, h = 140) {
    const b = stageBounds();
    const z = deskZoom();
    const rects = nodes.map((n) => {
      const el = $(`.desk-node[data-node-id="${n.id}"]`, deskLayer);
      return { x: n.x, y: n.y, w: (el?.offsetWidth || 250) * z, h: (el?.offsetHeight || 140) * z };
    });

    const stepX = 36;
    const stepY = 28;
    for (let y = b.minY + 8; y <= Math.max(b.minY + 8, b.maxY - h); y += stepY) {
      for (let x = b.minX + 24; x <= Math.max(b.minX + 24, b.maxX - w); x += stepX) {
        const hit = rects.some(
          (r) => x < r.x + r.w + 14 && x + w + 14 > r.x && y < r.y + r.h + 14 && y + h + 14 > r.y,
        );
        if (!hit) return { x, y };
      }
    }
    return {
      x: b.minX + 40 + ((nodes.length * 42) % Math.max(60, b.maxX - b.minX - w - 40)),
      y: b.minY + 20 + ((nodes.length * 32) % Math.max(40, b.maxY - b.minY - h - 20)),
    };
  }

  function renderOrnament() {
    const node = nodes.find((n) => n.id === selectedNodeId);
    if (!node) {
      ornamentEl.hidden = true;
      return;
    }
    const el = $(`.desk-node[data-node-id="${node.id}"]`, deskLayer);
    if (!el) {
      ornamentEl.hidden = true;
      return;
    }
    const isMerged = node.ids.length > 1;
    const entry = getEntry(node.ids[0]);

    ornamentEl.innerHTML = `
      <button type="button" class="orn-primary" data-orn="install">
        ${icon("Download", 13)}
        <span>${isMerged ? `安装这 ${node.ids.length} 个` : "装到 Aidle"}</span>
      </button>
      ${
        !isMerged && entry
          ? `<button type="button" data-orn="info" title="查看组件详情">${icon("Info", 13)}<span>详情</span></button>`
          : ""
      }
      ${
        isMerged
          ? `<button type="button" data-orn="split" title="拆分为独立组件">${icon("Unlink", 13)}<span>拆分</span></button>`
          : ""
      }
      <span class="orn-sep" aria-hidden="true"></span>
      <button type="button" class="orn-icon" data-orn="remove" title="从预览桌面移出" aria-label="从预览桌面移出">
        ${icon("X", 14)}
      </button>
    `;

    ornamentEl.hidden = false;
    const b = stageBounds();
    const z = deskZoom();
    const cx = clamp(node.x + (el.offsetWidth * z) / 2, 118, b.w - 118);
    let top = node.y + el.offsetHeight * z + 10;
    if (top + 40 > b.maxY + 4) {
      top = Math.max(b.minY + 4, node.y - 44);
    }
    ornamentEl.style.left = Math.round(cx) + "px";
    ornamentEl.style.top = Math.round(top) + "px";
  }

  ornamentEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-orn]");
    if (!btn) return;
    const node = nodes.find((n) => n.id === selectedNodeId);
    if (!node) return;
    const act = btn.dataset.orn;
    if (act === "install") callbacks.onRequestInstall?.(node.ids.slice());
    else if (act === "info") callbacks.onOpenDetails?.(node.ids[0]);
    else if (act === "split") splitNode(node.id);
    else if (act === "remove") removeNode(node.id);
  });

  function splitNode(nodeId) {
    const idx = nodes.findIndex((n) => n.id === nodeId);
    if (idx < 0) return;
    const target = nodes[idx];
    if (target.ids.length <= 1) return;
    nodes.splice(idx, 1);
    target.ids.forEach((pluginId, i) => {
      nodes.push({
        id: `n-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        ids: [pluginId],
        x: target.x + i * 190,
        y: target.y + (i % 2) * 28,
      });
    });
    selectedNodeId = null;
    renderDesk(true);
    callbacks.onToast?.("已拆分为独立桌面组件");
  }

  function removeNode(nodeId) {
    nodes = nodes.filter((n) => n.id !== nodeId);
    if (selectedNodeId === nodeId) selectedNodeId = null;
    renderDesk(false);
  }

  function removeId(pluginId) {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doomedIds = [];
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const n = nodes[i];
      if (!n.ids.includes(pluginId)) continue;
      n.ids = n.ids.filter((id) => id !== pluginId);
      if (n.ids.length === 0) {
        if (selectedNodeId === n.id) selectedNodeId = null;
        doomedIds.push(n.id);
        nodes.splice(i, 1);
      }
    }

    if (!reduced && doomedIds.length) {
      for (const nodeId of doomedIds) {
        const el = $(`.desk-node[data-node-id="${nodeId}"]`, deskLayer);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const ghost = el.cloneNode(true);
          ghost.className = "fly-ghost";
          ghost.style.left = rect.left + "px";
          ghost.style.top = rect.top + "px";
          document.body.append(ghost);
          const exitAnim = ghost.animate(
            [
              { opacity: 1, transform: "scale(1)" },
              { opacity: 0, transform: "scale(0.8) translateY(14px)" },
            ],
            { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          );
          exitAnim.onfinish = exitAnim.oncancel = () => ghost.remove();
        }
      }
    }
    renderDesk(false);
  }

  function addId(pluginId, sourceEl = null, dropPoint = null) {
    if (!getEntry(pluginId)) return;
    dismissOnboardingTip();
    if (hasId(pluginId)) {
      const node = nodes.find((n) => n.ids.includes(pluginId));
      if (node) {
        const existingEl = $(`.desk-node[data-node-id="${node.id}"]`, deskLayer);
        existingEl?.animate(
          [{ transform: "scale(1)" }, { transform: "scale(1.045)" }, { transform: "scale(1)" }],
          { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
      }
      return;
    }

    // 先捕获起点坐标，避免 renderDesk -> onDeskChange -> renderFeed 销毁原 DOM 导致动效丢失
    const fromTarget = sourceEl?.querySelector(".widget-shell") || sourceEl;
    const fromRect = fromTarget ? fromTarget.getBoundingClientRect() : null;

    const spot = dropPoint || findFreeSpot(250, 140);
    const nodeId = `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    nodes.push({ id: nodeId, ids: [pluginId], x: spot.x, y: spot.y });
    selectedNodeId = null;
    renderDesk(false);

    const pieceEl = $(`.desk-node[data-node-id="${nodeId}"]`, deskLayer);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!pieceEl || reduced) return;

    if (fromRect && fromRect.width > 0 && fromRect.height > 0) {
      const to = pieceEl.getBoundingClientRect();
      if (to.width > 0 && to.height > 0) {
        const ghost = pieceEl.cloneNode(true);
        ghost.className = "fly-ghost";
        ghost.style.left = to.left + "px";
        ghost.style.top = to.top + "px";
        const z = deskZoom();
        if (z !== 1) ghost.style.zoom = String(z);
        document.body.append(ghost);

        const dx = fromRect.left + fromRect.width / 2 - (to.left + to.width / 2);
        const dy = fromRect.top + fromRect.height / 2 - (to.top + to.height / 2);
        const startScale = clamp((fromRect.width * 0.78) / to.width, 0.52, 0.92);

        pieceEl.style.opacity = "0";
        const anim = ghost.animate(
          [
            { transform: `translate(${dx}px, ${dy}px) scale(${startScale})`, opacity: 0.72 },
            {
              transform: `translate(${dx * 0.42}px, ${dy * 0.42 - 42}px) scale(${Math.min(1.04, startScale + 0.22)})`,
              opacity: 1,
              offset: 0.55,
            },
            { transform: "translate(0, 0) scale(1.03)", opacity: 1, offset: 0.88 },
            { transform: "translate(0, 0) scale(1)", opacity: 1 },
          ],
          { duration: 460, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
        const settle = () => {
          ghost.remove();
          pieceEl.style.opacity = "";
        };
        anim.onfinish = settle;
        anim.oncancel = settle;
        return;
      }
    }

    pieceEl.animate(
      [
        { opacity: 0, transform: "scale(0.84) translateY(10px)" },
        { opacity: 1, transform: "scale(1.02) translateY(0)", offset: 0.76 },
        { opacity: 1, transform: "scale(1) translateY(0)" },
      ],
      { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }

  function toggleId(pluginId, sourceEl = null) {
    dismissOnboardingTip();
    if (hasId(pluginId)) {
      removeId(pluginId);
      return false;
    }
    addId(pluginId, sourceEl);
    return true;
  }

  function bindNodeDrag(el, nodeId) {
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return;
      dismissOnboardingTip();
      el.setPointerCapture(e.pointerId);

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const origX = node.x;
      const origY = node.y;
      let moved = false;
      let mergeTargetId = null;

      const onMove = (ev) => {
        const dx = ev.clientX - startClientX;
        const dy = ev.clientY - startClientY;
        if (!moved && Math.hypot(dx, dy) < 5) return;
        if (!moved) {
          moved = true;
          el.classList.add("dragging");
          ornamentEl.hidden = true;
        }

        const b = stageBounds();
        const z = deskZoom();
        const nw = el.offsetWidth * z;
        const nh = el.offsetHeight * z;
        let nx = clamp(origX + dx, b.minX, Math.max(b.minX, b.maxX - nw));
        let ny = clamp(origY + dy, b.minY, Math.max(b.minY, b.maxY - nh));

        let showSnapV = false;
        let showSnapH = false;
        let bestMerge = null;
        let bestOverlap = 0;

        for (const other of nodes) {
          if (other.id === nodeId) continue;
          const oEl = $(`.desk-node[data-node-id="${other.id}"]`, deskLayer);
          if (!oEl) continue;
          const ow = oEl.offsetWidth * z;
          const oh = oEl.offsetHeight * z;

          if (Math.abs(nx - other.x) < 10) {
            nx = other.x;
            snapV.style.left = Math.round(other.x) + "px";
            showSnapV = true;
          }
          if (Math.abs(ny - other.y) < 10) {
            ny = other.y;
            snapH.style.top = Math.round(other.y) + "px";
            showSnapH = true;
          }

          // 刻意深入重叠才触发磁吸合并（杜绝并排摆放或擦边误合并）
          if (node.ids.length + other.ids.length <= 3) {
            const overlapX = Math.min(nx + nw, other.x + ow) - Math.max(nx, other.x);
            const overlapY = Math.min(ny + nh, other.y + oh) - Math.max(ny, other.y);
            const reqX = Math.max(42, Math.min(nw, ow) * 0.28);
            const reqY = Math.max(32, Math.min(nh, oh) * 0.28);
            if (overlapX >= reqX && overlapY >= reqY) {
              const area = overlapX * overlapY;
              if (area > bestOverlap) {
                bestOverlap = area;
                bestMerge = other.id;
              }
            }
          }
        }

        snapV.classList.toggle("show", showSnapV);
        snapH.classList.toggle("show", showSnapH);

        if (mergeTargetId !== bestMerge) {
          if (mergeTargetId) {
            $(`.desk-node[data-node-id="${mergeTargetId}"]`, deskLayer)?.classList.remove("merge-target");
          }
          mergeTargetId = bestMerge;
          if (mergeTargetId) {
            $(`.desk-node[data-node-id="${mergeTargetId}"]`, deskLayer)?.classList.add("merge-target");
          }
          mergeHintEl.hidden = !mergeTargetId;
        }

        node.x = nx;
        node.y = ny;
        el.style.left = Math.round(nx / z) + "px";
        el.style.top = Math.round(ny / z) + "px";
      };

      const onUp = () => {
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onUp);
        snapV.classList.remove("show");
        snapH.classList.remove("show");
        mergeHintEl.hidden = true;
        el.classList.remove("dragging");

        if (mergeTargetId) {
          const target = nodes.find((n) => n.id === mergeTargetId);
          $(`.desk-node[data-node-id="${mergeTargetId}"]`, deskLayer)?.classList.remove("merge-target");
          if (target) {
            target.ids = [...target.ids, ...node.ids];
            nodes = nodes.filter((n) => n.id !== nodeId);
            selectedNodeId = target.id;
            renderDesk(true);
            callbacks.onToast?.("已自动合并为一条玻璃栏");
            return;
          }
        }

        if (!moved) {
          selectedNodeId = selectedNodeId === nodeId ? null : nodeId;
          renderDesk(false);
        } else {
          renderDesk(false);
        }
      };

      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
      el.addEventListener("pointercancel", onUp);
    });
  }

  stageEl.addEventListener("click", (e) => {
    if (e.target.closest(".desk-node, #ornament, .stage-bar, #stage-empty-cue")) return;
    if (selectedNodeId) {
      selectedNodeId = null;
      renderDesk(false);
    }
  });

  stageEl.addEventListener("dragover", (e) => {
    if (!e.dataTransfer?.types.includes("text/aidle-id")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    stageEl.classList.add("drop-accept");
  });
  stageEl.addEventListener("dragleave", (e) => {
    if (!stageEl.contains(e.relatedTarget)) stageEl.classList.remove("drop-accept");
  });
  stageEl.addEventListener("drop", (e) => {
    stageEl.classList.remove("drop-accept");
    const pluginId = e.dataTransfer?.getData("text/aidle-id");
    if (!pluginId || !getEntry(pluginId)) return;
    e.preventDefault();
    const rect = stageEl.getBoundingClientRect();
    const dropPoint = {
      x: e.clientX - rect.left - 120,
      y: e.clientY - rect.top - 64,
    };
    if (hasId(pluginId)) {
      const node = nodes.find((n) => n.ids.includes(pluginId));
      if (node) {
        node.x = dropPoint.x;
        node.y = dropPoint.y;
        renderDesk(false);
      }
    } else {
      addId(pluginId, null, dropPoint);
    }
  });

  function loadIds(ids, animate = false) {
    nodes = ids
      .filter((id) => getEntry(id))
      .map((id, idx) => ({
        id: `n-${Date.now()}-${idx}`,
        ids: [id],
        x: 60 + idx * 240,
        y: 84,
      }));
    selectedNodeId = null;
    renderDesk(animate);
    requestAnimationFrame(() => autoArrange());
  }

  tidyBtn.addEventListener("click", () => {
    autoArrange();
    tidyBtn.querySelector("svg")?.animate([{ transform: "rotate(-270deg)" }, { transform: "rotate(0deg)" }], {
      duration: 420,
      easing: "cubic-bezier(0.19, 1, 0.28, 1)",
    });
  });

  clearBtn.addEventListener("click", () => {
    nodes = [];
    selectedNodeId = null;
    renderDesk(false);
  });

  $("#restore-sample-btn").addEventListener("click", () => {
    loadIds(defaultIds(), true);
  });

  shareBtn.addEventListener("click", () => {
    const ids = allIdsOnDesk();
    if (!ids.length) return;
    const url = new URL(window.location.href);
    url.searchParams.set("desk", ids.join(","));
    if (activeWall >= 0) url.searchParams.set("wall", String(activeWall));
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    callbacks.onToast?.("已复制当前桌面组合链接");
  });

  batchInstallBtn.addEventListener("click", () => {
    const ids = allIdsOnDesk();
    if (ids.length) callbacks.onRequestInstall?.(ids);
  });

  function initWallpaper(opts = {}) {
    callbacks = opts;
    const params = new URLSearchParams(window.location.search);
    const rawWall = params.get("wall");
    if (rawWall !== null && rawWall !== "") {
      const paramWall = Number(rawWall);
      if (SCENES.some((s) => s.id === paramWall)) activeWall = paramWall;
    }
    initWallStrip();
    paintWallpaper(activeWall, null, false);

    window.addEventListener("resize", () => {
      if (!document.body.classList.contains("browsing")) {
        applyNodeCoords();
        renderOrnament();
      }
    });
  }

  function hydrateCatalog() {
    const params = new URLSearchParams(window.location.search);
    const paramDesk = params.get("desk");
    const requested = paramDesk
      ? paramDesk
          .split(",")
          .map((s) => s.trim())
          .filter((id) => getEntry(id))
      : [];
    const initialIds = requested.length ? requested.slice(0, 6) : defaultIds();
    loadIds(initialIds, false);
    showOnboardingTipIfNeeded();
  }

  return {
    initWallpaper,
    hydrateCatalog,
    hasId,
    allIdsOnDesk,
    addId,
    removeId,
    toggleId,
    autoArrange,
  };
})();
