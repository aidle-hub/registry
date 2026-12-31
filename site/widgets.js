// =========================================================================
// Aidle 组件市场官网数据规范化、安全转义与桌面活体组件渲染器
// =========================================================================

window.AidleRegistry = (function () {
  const PLUGIN_ID_RE = /^[a-z0-9][a-z0-9._-]{2,63}$/;
  const SEMVER_RE =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
  const VALID_TONES = new Set([
    "time",
    "finance",
    "system",
    "fun",
    "productivity",
    "info",
    "dev",
    "ai",
  ]);

  const CATEGORIES = {
    all: { label: "全部分类", icon: "LayoutGrid" },
    finance: { label: "金融", icon: "ChartNoAxesCombined" },
    time: { label: "时间", icon: "Clock3" },
    productivity: { label: "效率", icon: "ListChecks" },
    system: { label: "系统", icon: "Cpu" },
    ai: { label: "AI", icon: "Sparkles" },
    info: { label: "信息", icon: "Globe" },
    dev: { label: "开发者", icon: "CodeXml" },
    fun: { label: "娱乐", icon: "Gamepad2" },
  };

  // 精简保留的 5 款高清氛围壁纸（顺序严格固定：雪山、海岸、极光、晚霞、海滩）
  const SCENES = [
    { id: 0, name: "雪山" },
    { id: 7, name: "海岸" },
    { id: 6, name: "极光" },
    { id: 1, name: "晚霞" },
    { id: 3, name: "海滩" },
  ];

  const AIDLE_RELEASES_URL = "https://github.com/aidle-hub/aidle/releases/latest";

  function escapeHtml(raw) {
    return String(raw ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function icon(name, size = 16) {
    const body = (typeof icons !== "undefined" && icons[name]) || "";
    return `<svg viewBox="0 0 24 24" width="${Number(size) || 16}" height="${Number(size) || 16}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function isValidPluginId(id) {
    const s = String(id || "");
    return PLUGIN_ID_RE.test(s) && !s.includes("..");
  }

  function isValidSemver(ver) {
    return SEMVER_RE.test(String(ver || ""));
  }

  function safeHttpsUrl(raw) {
    if (!raw) return null;
    try {
      const u = new URL(String(raw));
      return u.protocol === "https:" ? u.toString() : null;
    } catch {
      return null;
    }
  }

  function safeRelativePath(raw, allowedPrefix) {
    if (typeof raw !== "string") return null;
    const cleaned = raw.trim().replace(/^\.\//, "");
    if (
      !cleaned ||
      cleaned.startsWith("/") ||
      cleaned.includes("..") ||
      cleaned.includes("\\") ||
      cleaned.includes("://") ||
      /[\u0000-\u001f?#]/.test(cleaned)
    ) {
      return null;
    }
    if (allowedPrefix && !cleaned.startsWith(allowedPrefix)) return null;
    return `./${cleaned}`;
  }

  // 将 index.json 里的结构化权限转成通俗中文清单
  function describePermissions(perms) {
    if (!perms || typeof perms !== "object") return [];
    const items = [];
    for (const topic of Array.isArray(perms.data) ? perms.data : []) {
      const t = String(topic || "").trim();
      if (!t) continue;
      if (t === "time") items.push({ label: "宿主校时数据", sensitive: false });
      else if (t === "quote") items.push({ label: "读取实时行情数据", sensitive: true });
      else if (t === "calendar") items.push({ label: "读取交易日历", sensitive: false });
      else if (t === "system") items.push({ label: "读取本机系统资源占用", sensitive: true });
      else items.push({ label: `读取数据 ${t}`, sensitive: true });
    }
    for (const origin of Array.isArray(perms.network) ? perms.network : []) {
      const o = String(origin || "").trim();
      if (o) items.push({ label: `联网访问 ${o}`, sensitive: true });
    }
    if (perms.storage) items.push({ label: "本地保存配置", sensitive: false });
    if (perms.notify) items.push({ label: "静默桌面提醒", sensitive: false });
    if (perms.hotkey) items.push({ label: "注册全局快捷键", sensitive: true });
    if (perms.clipboardWrite) items.push({ label: "写入剪贴板", sensitive: true });
    if (perms.loopbackInsecureTls) items.push({ label: "本机自签名安全连接", sensitive: true });
    for (const scope of Array.isArray(perms.fsRead) ? perms.fsRead : []) {
      if (!scope || typeof scope !== "object") continue;
      const key = String(scope.settingKey || "").trim();
      const files = Array.isArray(scope.files)
        ? scope.files.map((f) => String(f || "").trim()).filter(Boolean)
        : [];
      const suffix = files.length ? `（${files.join("、")}）` : "";
      items.push({ label: `只读指定目录 ${key}${suffix}`, sensitive: true });
    }
    return items;
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (!Number.isFinite(n) || n <= 0) return "未知";
    if (n < 1024) return `${Math.round(n)} B`;
    return `${Math.max(1, Math.round(n / 1024))} KB`;
  }

  // 将真实 index.json 条目规范化并严格消毒，过滤掉非法 ID 或异常数据
  function normalizePlugin(raw) {
    if (!raw || typeof raw !== "object" || !isValidPluginId(raw.id)) return null;
    const versions = Array.isArray(raw.versions) ? raw.versions : [];
    const latestVerObj =
      versions.find((v) => v && v.version === raw.latest) || versions[0] || null;
    const latestVersion = isValidSemver(raw.latest)
      ? raw.latest
      : latestVerObj && isValidSemver(latestVerObj.version)
        ? latestVerObj.version
        : "0.1.0";

    const tags = Array.isArray(raw.category)
      ? raw.category.map((c) => String(c || "").trim()).filter((c) => VALID_TONES.has(c))
      : [];
    const primaryTone = tags[0] || "info";
    const permissions = describePermissions(latestVerObj?.permissions);
    const screenshots = Array.isArray(raw.screenshots)
      ? raw.screenshots
          .map((s) => safeRelativePath(s, "assets/"))
          .filter(Boolean)
      : [];
    const funding = Array.isArray(raw.funding)
      ? raw.funding
          .map((f) => {
            const url = safeHttpsUrl(f?.url);
            if (!url) return null;
            return {
              type: String(f?.type || "url"),
              url,
            };
          })
          .filter(Boolean)
      : [];

    const authorName =
      String(raw.author?.name || raw.author?.github || "").trim() || "社区作者";

    return {
      id: String(raw.id),
      name: String(raw.name || raw.id).trim(),
      description: String(raw.description || "").trim(),
      author: authorName,
      authorGithub: String(raw.author?.github || "").trim(),
      official: Boolean(raw.official),
      tone: primaryTone,
      tags: tags.length ? tags : ["info"],
      keywords: Array.isArray(raw.keywords)
        ? raw.keywords.map((k) => String(k || "").trim()).filter(Boolean)
        : [],
      version: latestVersion,
      packageRel: safeRelativePath(latestVerObj?.package, "packages/"),
      sha256: String(latestVerObj?.sha256 || "").trim(),
      sourceCommit: String(latestVerObj?.sourceCommit || "").trim(),
      packageBytes: Number(latestVerObj?.size || 0),
      minAidleVersion: String(latestVerObj?.minAidleVersion || "0.1.0").trim(),
      license: String(raw.license || "").trim(),
      repo: safeHttpsUrl(raw.repo),
      screenshots,
      funding,
      permissions,
      hasSensitive: permissions.some((p) => p.sensitive),
      permissionNotes: String(raw.permissionNotes || "").trim(),
    };
  }

  let catalog = [];

  function setCatalog(list) {
    catalog = list.slice();
  }

  function getCatalog() {
    return catalog;
  }

  function getEntry(id) {
    return catalog.find((it) => it.id === id) || null;
  }

  function avatarHtml(entry, size = 40) {
    const cat = CATEGORIES[entry?.tone] || CATEGORIES.info;
    return `<span class="plugin-avatar tone-${escapeHtml(entry?.tone || "info")}" style="--size:${Number(size) || 40}px" aria-hidden="true">${icon(cat.icon, Math.round((Number(size) || 40) * 0.48))}</span>`;
  }

  function renderGenericWidget(entry) {
    const cat = CATEGORIES[entry.tone] || CATEGORIES.info;
    const desc = entry.description || "已通过官方安全审核的桌面组件";
    return `<div class="widget generic-card">
      <div class="gc-head">
        <span class="gc-icon">${icon(cat.icon, 15)}</span>
        <span class="gc-title">${escapeHtml(entry.name)}</span>
      </div>
      <div class="gc-desc">${escapeHtml(desc)}</div>
      <div class="gc-foot">
        <span class="gc-pill">${escapeHtml(cat.label)}</span>
        <span class="mono-num">v${escapeHtml(entry.version)}</span>
      </div>
    </div>`;
  }

  // 渲染单个真实组件的活体桌面形态：优先展示官方截图，其次匹配官方示范组件实时视图，最后回退统一液态玻璃卡
  function renderWidget(entryOrId) {
    const entry = typeof entryOrId === "string" ? getEntry(entryOrId) : entryOrId;
    if (!entry) return "";

    if (entry.screenshots.length > 0) {
      return `<div class="widget shot-frame"><img src="${escapeHtml(entry.screenshots[0])}" alt="${escapeHtml(entry.name)}" loading="lazy" decoding="async"></div>`;
    }

    switch (entry.id) {
      case "com.aidle.time-countdown":
        return `<div class="flip"><div><b data-hour>12</b><i></i><b data-minute>00</b></div><span data-date>12月31日 星期四</span></div>`;
      case "com.aidle.ashare":
        return `<div class="widget stock">
          <div>上证指数 <small>000001</small></div>
          <div class="stock-row"><strong>3,428.39</strong><b>▲ 1.26%</b></div>
          <svg width="100%" height="38" viewBox="0 0 200 40" preserveAspectRatio="none">
            <path d="M0 32L7 30 9 32 14 25 18 28 21 24 26 26 32 19 35 22 42 16 46 20 53 18 58 24 64 23 68 27 73 23 78 25 83 19 87 20 93 11 96 14 99 10 105 13 109 11 116 18 123 16 126 19 133 14 137 15 143 8 149 10 153 6 159 11 163 10 169 16 175 13 179 15 185 7 189 9 196 3 200 6V42H0" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
            <circle class="stock-live-dot" cx="200" cy="6" r="2.8" fill="currentColor"/>
          </svg>
        </div>`;
      case "com.aidle.rift-quickchat":
        return `<div class="widget chat">
          <strong>${icon("Gamepad2", 16)} ${escapeHtml(entry.name)}</strong>
          <span>准备接团 <b>Ctrl Alt 1</b></span>
          <span>小心埋伏 <b>Ctrl Alt 2</b></span>
        </div>`;
      default:
        return renderGenericWidget(entry);
    }
  }

  function refreshClock() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, "0");
    const m = String(now.getMinutes()).padStart(2, "0");
    const dateStr = now.toLocaleDateString("zh-CN", {
      month: "long",
      day: "numeric",
      weekday: "long",
    });
    document.querySelectorAll("[data-hour]").forEach((el) => {
      if (el.textContent !== h) el.textContent = h;
    });
    document.querySelectorAll("[data-minute]").forEach((el) => {
      if (el.textContent !== m) el.textContent = m;
    });
    document.querySelectorAll("[data-date]").forEach((el) => {
      if (el.textContent !== dateStr) el.textContent = dateStr;
    });
  }

  function buildSingleInstallUri(entry) {
    if (!entry || !isValidPluginId(entry.id) || !isValidSemver(entry.version)) return null;
    return `aidle://install?id=${encodeURIComponent(entry.id)}&version=${encodeURIComponent(entry.version)}`;
  }

  function buildBatchInstallUri(entries) {
    const validIds = [];
    for (const e of entries) {
      if (e && isValidPluginId(e.id) && !validIds.includes(e.id)) {
        validIds.push(e.id);
      }
    }
    if (!validIds.length) return null;
    if (validIds.length === 1) {
      const single = entries.find((e) => e && e.id === validIds[0]);
      return buildSingleInstallUri(single);
    }
    return `aidle://install?ids=${validIds.slice(0, 12).map(encodeURIComponent).join(",")}`;
  }

  function launchAidleProtocol(uri) {
    if (
      typeof uri !== "string" ||
      (!uri.startsWith("aidle://install?") && uri !== "aidle://navigate?tab=create")
    ) {
      return false;
    }
    try {
      const link = document.createElement("a");
      link.href = uri;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      return true;
    } catch {
      return false;
    }
  }

  return {
    CATEGORIES,
    SCENES,
    AIDLE_RELEASES_URL,
    escapeHtml,
    icon,
    isValidPluginId,
    isValidSemver,
    safeHttpsUrl,
    safeRelativePath,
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
  };
})();
