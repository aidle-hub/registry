(() => {
  const CATEGORY_LABELS = {
    all: "全部",
    finance: "金融",
    time: "时间",
    productivity: "效率",
    system: "系统",
    ai: "AI",
    info: "信息",
    dev: "开发者",
    fun: "娱乐",
  };

  const DISCOVER_REMOTE_URL =
    "https://raw.githubusercontent.com/aidle-hub/registry/discover-data/discover.json";

  const state = {
    tab: "registry",
    category: "all",
    query: "",
    discoverQuery: "",
    indexDoc: null,
    discoverDoc: null,
  };

  const $ = (id) => document.getElementById(id);

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null) continue;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else node.setAttribute(k, String(v));
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child === null || child === undefined) continue;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }

  function safeHttpsUrl(url) {
    try {
      const u = new URL(String(url));
      return u.protocol === "https:" ? u.toString() : null;
    } catch {
      return null;
    }
  }

  function trustBadge(plugin) {
    if (plugin.official) return { text: "官方 ✅", cls: "badge badge-official" };
    if (plugin.verified) return { text: "认证作者 🔵", cls: "badge badge-verified" };
    return { text: "社区 ⚪", cls: "badge badge-community" };
  }

  function describePermissions(perms = {}) {
    const items = [];
    for (const topic of perms.data || []) items.push({ label: `数据：${topic}`, sensitive: topic === "quote" || topic === "system" });
    for (const origin of perms.network || []) items.push({ label: `联网：${origin}`, sensitive: true });
    if (perms.storage) items.push({ label: "本地存储", sensitive: false });
    if (perms.notify) items.push({ label: "提醒通知", sensitive: false });
    if (perms.hotkey) items.push({ label: "全局快捷键", sensitive: true });
    if (perms.clipboardWrite) items.push({ label: "写入剪贴板", sensitive: true });
    if (perms.loopbackInsecureTls) items.push({ label: "本机自签名 TLS", sensitive: true });
    for (const scope of perms.fsRead || []) {
      items.push({ label: `目录只读：${scope.settingKey} (${(scope.files || []).join(", ")})`, sensitive: true });
    }
    return items;
  }

  function renderCategories() {
    const bar = $("category-bar");
    bar.replaceChildren();
    for (const [key, label] of Object.entries(CATEGORY_LABELS)) {
      bar.appendChild(
        el("button", {
          type: "button",
          class: `chip${state.category === key ? " active" : ""}`,
          text: label,
          onClick: () => {
            state.category = key;
            renderCategories();
            renderRegistry();
          },
        }),
      );
    }
  }

  function renderRegistry() {
    const grid = $("registry-grid");
    const empty = $("registry-empty");
    const meta = $("registry-meta");
    const plugins = state.indexDoc?.plugins || [];
    $("badge-registry").textContent = String(plugins.length);

    const q = state.query.trim().toLowerCase();
    const filtered = plugins.filter((p) => {
      if (state.category !== "all" && !(p.category || []).includes(state.category)) return false;
      if (!q) return true;
      const hay = [
        p.id,
        p.name,
        p.description,
        p.author?.name,
        p.author?.github,
        ...(p.keywords || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    meta.textContent = state.indexDoc
      ? `共 ${plugins.length} 个已审核签名组件（当前显示 ${filtered.length} 个）· 索引序号 #${state.indexDoc.serial} · 更新于 ${state.indexDoc.generatedAt || "-"}`
      : "正在加载组件索引…";

    grid.replaceChildren();
    if (filtered.length === 0) {
      empty.classList.remove("hidden");
      empty.textContent =
        plugins.length === 0
          ? "组件市场暂未收录组件。欢迎按 CONTRIBUTING.md 提交第一个审核组件，或切换到「社区发现」浏览 #aidle-widget 仓库。"
          : "没有匹配当前筛选条件的组件。";
      return;
    }
    empty.classList.add("hidden");

    for (const p of filtered) {
      const badge = trustBadge(p);
      const latestVer = (p.versions || [])[0];
      const perms = describePermissions(latestVer?.permissions);
      const tagNodes = [
        ...(p.category || []).map((c) => el("span", { class: "tag", text: CATEGORY_LABELS[c] || c })),
        ...perms.slice(0, 2).map((perm) =>
          el("span", { class: `tag${perm.sensitive ? " warn" : ""}`, text: perm.label }),
        ),
      ];

      const card = el("article", { class: "card" }, [
        el("div", { class: "card-head" }, [
          el("div", {}, [
            el("h3", { class: "card-title", text: p.name }),
            el("div", { class: "card-id", text: `${p.id} · v${p.latest}` }),
          ]),
          el("span", { class: badge.cls, text: badge.text }),
        ]),
        el("p", { class: "card-desc", text: p.description || "暂无简介" }),
        el("div", { class: "tags" }, tagNodes),
        el("div", { class: "card-foot" }, [
          el("span", { text: `作者：${p.author?.name || p.author?.github || "匿名"}` }),
          el("div", { class: "tags" }, [
            el("button", {
              type: "button",
              class: "btn btn-outline btn-sm",
              text: "详情",
              onClick: () => openDetail(p),
            }),
            el("a", {
              class: "btn btn-primary btn-sm",
              href: `aidle://install?id=${encodeURIComponent(p.id)}&version=${encodeURIComponent(p.latest)}`,
              text: "安装",
            }),
          ]),
        ]),
      ]);
      grid.appendChild(card);
    }
  }

  function openDetail(plugin) {
    const dlg = $("detail-dialog");
    const badge = trustBadge(plugin);
    const latest = (plugin.versions || [])[0];
    const perms = describePermissions(latest?.permissions);
    const installUri = `aidle://install?id=${encodeURIComponent(plugin.id)}&version=${encodeURIComponent(plugin.latest)}`;

    $("dlg-name").textContent = plugin.name;
    $("dlg-badge").className = badge.cls;
    $("dlg-badge").textContent = badge.text;
    $("dlg-sub").textContent = `${plugin.id} · v${plugin.latest} · ${plugin.license || "未标注协议"}`;

    const body = $("dlg-body");
    body.replaceChildren();

    body.appendChild(el("p", { text: plugin.description || "暂无简介" }));

    const permSection = el("div", {}, [
      el("h4", { class: "section-title", text: "权限清单（安装时仍需在客户端显式确认）" }),
      perms.length > 0
        ? el(
            "ul",
            { class: "perm-list" },
            perms.map((p) => el("li", { text: p.label })),
          )
        : el("div", { class: "card-id", text: "无额外权限（纯本地静态组件）" }),
    ]);
    body.appendChild(permSection);

    if (plugin.permissionNotes) {
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "section-title", text: "作者权限用途说明" }),
          el("p", { class: "card-desc", text: plugin.permissionNotes }),
        ]),
      );
    }

    if (latest) {
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "section-title", text: "可验证构建信息" }),
          el("div", {
            class: "code-box",
            text: `sourceCommit: ${latest.sourceCommit || "-"}\nsha256: ${latest.sha256 || "-"}\nsize: ${latest.size || 0} bytes\nminAidleVersion: >= ${latest.minAidleVersion || "0.1.0"}`,
          }),
        ]),
      );
    }

    const fundingLinks = (plugin.funding || []).filter((f) => safeHttpsUrl(f.url));
    if (fundingLinks.length > 0) {
      body.appendChild(
        el("div", {}, [
          el("h4", { class: "section-title", text: "赞赏支持作者" }),
          el(
            "div",
            { class: "tags" },
            fundingLinks.map((f) =>
              el("a", {
                class: "btn btn-outline btn-sm",
                href: safeHttpsUrl(f.url),
                target: "_blank",
                rel: "noopener noreferrer",
                text: f.type === "afdian" ? "爱发电" : f.type === "github-sponsors" ? "GitHub Sponsors" : "赞助链接",
              }),
            ),
          ),
        ]),
      );
    }

    const footer = $("dlg-footer");
    footer.replaceChildren();
    const repoUrl = safeHttpsUrl(plugin.repo);
    if (repoUrl) {
      footer.appendChild(
        el("a", {
          class: "btn btn-outline",
          href: repoUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "查看源码",
        }),
      );
    }
    if (latest?.package) {
      footer.appendChild(
        el("a", {
          class: "btn btn-outline",
          href: `./${latest.package}`,
          download: "",
          text: "下载 .aidlepkg",
        }),
      );
    }
    footer.appendChild(
      el("a", {
        class: "btn btn-primary",
        href: installUri,
        text: "在 Aidle 中一键安装",
      }),
    );

    dlg.showModal();
  }

  function renderDiscover() {
    const grid = $("discover-grid");
    const empty = $("discover-empty");
    const meta = $("discover-meta");
    const items = state.discoverDoc?.items || [];
    $("badge-discover").textContent = String(items.length);

    const q = state.discoverQuery.trim().toLowerCase();
    const filtered = items.filter((repo) => {
      if (!q) return true;
      return [repo.fullName, repo.owner, repo.description, ...(repo.topics || [])]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    meta.textContent = state.discoverDoc
      ? `共发现 ${items.length} 个 #aidle-widget 仓库（当前显示 ${filtered.length} 个）· 抓取于 ${state.discoverDoc.generatedAt || "-"}`
      : "正在加载社区发现列表…";

    grid.replaceChildren();
    if (filtered.length === 0) {
      empty.classList.remove("hidden");
      empty.textContent =
        items.length === 0
          ? "暂无带 #aidle-widget 标签的公开仓库。给你的 GitHub 组件仓库加上 aidle-widget topic，稍后即会自动出现在此页面。"
          : "没有匹配当前搜索关键词的仓库。";
      return;
    }
    empty.classList.add("hidden");

    for (const repo of filtered) {
      const repoUrl = safeHttpsUrl(repo.htmlUrl) || "#";
      const badge = repo.registeredId
        ? { text: "已上架 ✅", cls: "badge badge-official" }
        : { text: "未审核 · 仅展示", cls: "badge badge-community" };

      const card = el("article", { class: "card" }, [
        el("div", { class: "card-head" }, [
          el("div", {}, [
            el("h3", { class: "card-title", text: repo.name }),
            el("div", { class: "card-id", text: repo.fullName }),
          ]),
          el("span", { class: badge.cls, text: badge.text }),
        ]),
        el("p", { class: "card-desc", text: repo.description || "作者暂未填写仓库简介" }),
        el("div", { class: "tags" }, [
          el("span", { class: "tag", text: `★ ${repo.stars || 0}` }),
          repo.license ? el("span", { class: "tag", text: repo.license }) : null,
        ]),
        el("div", { class: "card-foot" }, [
          el("span", { text: repo.updatedAt ? `更新：${repo.updatedAt.slice(0, 10)}` : "" }),
          el("a", {
            class: "btn btn-outline btn-sm",
            href: repoUrl,
            target: "_blank",
            rel: "noopener noreferrer",
            text: "前往 GitHub",
          }),
        ]),
      ]);
      grid.appendChild(card);
    }
  }

  function switchTab(next) {
    state.tab = next;
    const isReg = next === "registry";
    $("tab-registry").classList.toggle("active", isReg);
    $("tab-registry").setAttribute("aria-selected", String(isReg));
    $("tab-discover").classList.toggle("active", !isReg);
    $("tab-discover").setAttribute("aria-selected", String(!isReg));
    $("view-registry").classList.toggle("hidden", !isReg);
    $("view-discover").classList.toggle("hidden", isReg);
  }

  async function loadJson(url) {
    const resp = await fetch(url, { cache: "no-cache" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  async function bootstrap() {
    renderCategories();

    $("tab-registry").addEventListener("click", () => switchTab("registry"));
    $("tab-discover").addEventListener("click", () => switchTab("discover"));
    $("search-input").addEventListener("input", (e) => {
      state.query = e.target.value;
      renderRegistry();
    });
    $("discover-search").addEventListener("input", (e) => {
      state.discoverQuery = e.target.value;
      renderDiscover();
    });
    $("dlg-close").addEventListener("click", () => $("detail-dialog").close());
    $("detail-dialog").addEventListener("click", (e) => {
      if (e.target === $("detail-dialog")) $("detail-dialog").close();
    });

    try {
      state.indexDoc = await loadJson("./index.json");
    } catch {
      state.indexDoc = { version: 1, serial: 0, generatedAt: "-", plugins: [] };
    }
    renderRegistry();

    // 优先拉取 discover-data 分支最新抓取结果，离线或本地预览时回退 ./discover.json
    try {
      state.discoverDoc = await loadJson(DISCOVER_REMOTE_URL);
    } catch {
      try {
        state.discoverDoc = await loadJson("./discover.json");
      } catch {
        state.discoverDoc = { version: 1, generatedAt: "-", topic: "aidle-widget", items: [] };
      }
    }
    renderDiscover();
  }

  void bootstrap();
})();
