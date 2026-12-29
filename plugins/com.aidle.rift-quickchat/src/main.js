// 峡谷快捷喊话组件：完全基于 Aidle 通用宿主能力（hotkey / clipboard / fs / loopback net.fetch）实现
// 选人阶段按需读取本机 LCU 直接发送频道消息；对局中或离线自动写入剪贴板（零模拟键盘注入）
(() => {
  const MAX_SLOTS = 5;
  const DEFAULT_HOTKEYS = {
    1: "Ctrl+Alt+1",
    2: "Ctrl+Alt+2",
    3: "Ctrl+Alt+3",
    4: "Ctrl+Alt+4",
    5: "Ctrl+Alt+5",
  };

  const statusBadgeEl = document.getElementById("status-badge");
  const emptyGuideEl = document.getElementById("empty-guide");
  const phraseListEl = document.getElementById("phrase-list");
  const feedbackBarEl = document.getElementById("feedback-bar");

  let currentSettings = {};
  let activeSlots = [];
  let registeredHandles = [];
  let hotkeyStates = new Map();
  let cachedLcu = null;
  let suspended = false;
  let feedbackTimer = null;
  let syncSeq = 0;

  function parseHotkeysJson(raw) {
    const map = Object.assign({}, DEFAULT_HOTKEYS);
    if (typeof raw !== "string" || !raw.trim()) {
      return map;
    }
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        for (let i = 1; i <= MAX_SLOTS; i += 1) {
          const val = parsed[String(i)];
          if (typeof val === "string" && val.trim()) {
            map[i] = val.trim();
          }
        }
      }
    } catch (_err) {
      // 忽略无效自定义 JSON，回退默认组合键
    }
    return map;
  }

  function resolveSlots(settings) {
    const cfg = settings && typeof settings === "object" ? settings : {};
    const hotkeyMap = parseHotkeysJson(cfg.hotkeysJson);
    const out = [];
    for (let i = 1; i <= MAX_SLOTS; i += 1) {
      const rawText = cfg[`phrase${i}`];
      const text = typeof rawText === "string" ? rawText.trim() : "";
      if (!text) continue;
      out.push({
        slot: i,
        text: text,
        accelerator: hotkeyMap[i] || DEFAULT_HOTKEYS[i],
      });
    }
    return out;
  }

  function parseLockfile(rawText) {
    if (typeof rawText !== "string") return null;
    const trimmed = rawText.trim();
    if (!trimmed) return null;
    const parts = trimmed.split(":");
    if (parts.length < 5) return null;
    const port = Number(parts[2]);
    const password = parts[3];
    const protocol = (parts[4] || "https").trim().toLowerCase();
    if (!Number.isInteger(port) || port <= 0 || port > 65535 || !password) {
      return null;
    }
    return {
      port: port,
      password: password,
      protocol: protocol === "http" ? "http" : "https",
    };
  }

  function encodeBasicAuth(password) {
    const raw = `riot:${password}`;
    if (typeof btoa === "function") {
      return `Basic ${btoa(raw)}`;
    }
    return `Basic ${raw}`;
  }

  function setStatus(label, tone) {
    if (!statusBadgeEl) return;
    statusBadgeEl.textContent = label;
    statusBadgeEl.className = `status-badge${tone ? ` is-${tone}` : ""}`;
  }

  function setFeedback(message, tone) {
    if (!feedbackBarEl) return;
    feedbackBarEl.textContent = message;
    feedbackBarEl.className = `feedback-bar${tone ? ` is-${tone}` : ""}`;
    if (feedbackTimer) {
      clearTimeout(feedbackTimer);
      feedbackTimer = null;
    }
    if (!suspended && tone) {
      feedbackTimer = setTimeout(() => {
        if (feedbackBarEl) {
          feedbackBarEl.className = "feedback-bar";
        }
      }, 4500);
    }
  }

  function flashRow(slot) {
    if (suspended || !phraseListEl) return;
    const el = phraseListEl.querySelector(`[data-slot="${slot}"]`);
    if (!el) return;
    el.classList.add("is-flash");
    setTimeout(() => {
      el.classList.remove("is-flash");
    }, 260);
  }

  function isDirConfigured() {
    const dir =
      currentSettings && typeof currentSettings.lolDir === "string"
        ? currentSettings.lolDir.trim()
        : "";
    return dir.length > 0;
  }

  function render() {
    const hasDir = isDirConfigured();
    if (!hasDir) {
      setStatus("待配置目录", "warn");
      if (emptyGuideEl) emptyGuideEl.classList.remove("hidden");
      if (phraseListEl) phraseListEl.classList.add("hidden");
      if (feedbackBarEl) feedbackBarEl.classList.add("hidden");
      return;
    }

    if (emptyGuideEl) emptyGuideEl.classList.add("hidden");
    if (phraseListEl) phraseListEl.classList.remove("hidden");
    if (feedbackBarEl) feedbackBarEl.classList.remove("hidden");

    if (!phraseListEl) return;
    phraseListEl.innerHTML = "";

    if (activeSlots.length === 0) {
      setStatus("未设置话术", "warn");
      const emptyEl = document.createElement("div");
      emptyEl.className = "empty-guide";
      emptyEl.textContent = "请在组件设置中填写至少一条一键喊话内容。";
      phraseListEl.appendChild(emptyEl);
      return;
    }

    activeSlots.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "phrase-item";
      btn.dataset.slot = String(item.slot);
      btn.dataset.noDrag = "true";

      const textSpan = document.createElement("span");
      textSpan.className = "phrase-text";
      textSpan.textContent = item.text;

      const kbdSpan = document.createElement("span");
      const hkState = hotkeyStates.get(item.slot);
      const isRevoked = hkState && hkState.status !== "active";
      kbdSpan.className = `phrase-kbd${isRevoked ? " is-revoked" : ""}`;
      kbdSpan.textContent = isRevoked
        ? hkState.label || "未生效"
        : hkState?.accelerator || item.accelerator;

      btn.appendChild(textSpan);
      btn.appendChild(kbdSpan);
      btn.addEventListener("click", () => {
        void triggerSlot(item.slot);
      });
      phraseListEl.appendChild(btn);
    });
  }

  async function releaseAllHotkeys() {
    const handles = registeredHandles;
    registeredHandles = [];
    for (let i = 0; i < handles.length; i += 1) {
      try {
        await handles[i].unregister();
      } catch (_err) {
        // 忽略已失效句柄
      }
    }
  }

  async function syncHotkeys() {
    const mySeq = ++syncSeq;
    await releaseAllHotkeys();
    if (mySeq !== syncSeq) return;

    hotkeyStates = new Map();
    const aidle = window.aidle;
    if (!aidle?.hotkey || !isDirConfigured()) {
      render();
      return;
    }

    for (let i = 0; i < activeSlots.length; i += 1) {
      const item = activeSlots[i];
      try {
        const handle = await aidle.hotkey.register(
          item.accelerator,
          () => {
            void triggerSlot(item.slot);
          },
          {
            description: `一键喊话 ${item.slot}：${item.text.slice(0, 20)}`,
            onRevoked: () => {
              hotkeyStates.set(item.slot, { status: "revoked", label: "已撤销" });
              setFeedback(`快捷键 ${item.accelerator} 已被撤销`, "warn");
              render();
            },
          },
        );
        if (mySeq !== syncSeq) {
          await handle.unregister().catch(() => {});
          return;
        }
        registeredHandles.push(handle);
        hotkeyStates.set(item.slot, { status: "active", accelerator: handle.accelerator });
      } catch (err) {
        const code = err?.code ? err.code : "";
        const label = code === "HOTKEY_CONFLICT_BOSS_KEY" ? "与老板键冲突" : "热键冲突";
        hotkeyStates.set(item.slot, { status: "error", label: label });
      }
    }

    setStatus("已就绪", "ok");
    render();
  }

  async function readLcuCredentials(forceReload) {
    if (!forceReload && cachedLcu) {
      return cachedLcu;
    }
    const aidle = window.aidle;
    if (!aidle?.fs) return null;
    const raw = await aidle.fs.readText("lolDir", "lockfile");
    const parsed = parseLockfile(raw);
    cachedLcu = parsed;
    return parsed;
  }

  async function lcuFetch(creds, path, options) {
    const aidle = window.aidle;
    const url = `${creds.protocol}://127.0.0.1:${creds.port}${path}`;
    const opts = Object.assign(
      {
        method: "GET",
        timeoutMs: 2500,
        insecureTls: creds.protocol === "https",
      },
      options || {},
    );
    opts.headers = Object.assign(
      {
        Authorization: encodeBasicAuth(creds.password),
        Accept: "application/json",
      },
      opts.headers || {},
    );
    return aidle.net.fetch(url, opts);
  }

  async function queryGameflowPhase() {
    let creds = await readLcuCredentials(false);
    if (!creds) return null;
    try {
      const resp = await lcuFetch(creds, "/lol-gameflow/v1/gameflow-phase", { method: "GET" });
      if (resp.status === 401 || resp.status === 403) {
        cachedLcu = null;
        creds = await readLcuCredentials(true);
        if (!creds) return null;
        const retry = await lcuFetch(creds, "/lol-gameflow/v1/gameflow-phase", { method: "GET" });
        if (retry.status >= 200 && retry.status < 300) {
          return { phase: String(retry.json()), creds: creds };
        }
        return null;
      }
      if (resp.status >= 200 && resp.status < 300) {
        return { phase: String(resp.json()), creds: creds };
      }
      return null;
    } catch (err) {
      // 若为本机 SSRF 拦截则向上抛以便精确提示，其余网络失败清缓存重读一次 lockfile
      if (err && (err.code === "SSRF_PRIVATE_IP_BLOCKED" || err.code === "SSRF_LOCAL_BLOCKED")) {
        throw err;
      }
      cachedLcu = null;
      try {
        creds = await readLcuCredentials(true);
        if (!creds) return null;
        const retry = await lcuFetch(creds, "/lol-gameflow/v1/gameflow-phase", { method: "GET" });
        if (retry.status >= 200 && retry.status < 300) {
          return { phase: String(retry.json()), creds: creds };
        }
      } catch (_retryErr) {
        // 客户端已关闭或端口失效
      }
      return null;
    }
  }

  async function sendChampSelectChat(creds, text) {
    const convResp = await lcuFetch(creds, "/lol-chat/v1/conversations", { method: "GET" });
    if (convResp.status < 200 || convResp.status >= 300) {
      return false;
    }
    const list = convResp.json();
    if (!Array.isArray(list)) return false;
    const room = list.find((c) => c && c.type === "championSelect" && typeof c.id === "string");
    if (!room) return false;

    const postResp = await lcuFetch(
      creds,
      `/lol-chat/v1/conversations/${encodeURIComponent(room.id)}/messages`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text, type: "chat" }),
      },
    );
    return postResp.status >= 200 && postResp.status < 300;
  }

  async function copyFallback(text, hintMessage, tone) {
    const aidle = window.aidle;
    if (!aidle?.clipboard) return;
    try {
      await aidle.clipboard.writeText(text);
      setFeedback(hintMessage, tone || "ok");
    } catch (err) {
      setFeedback(err?.message ? err.message : "写入剪贴板失败", "warn");
    }
  }

  async function triggerSlot(slotNum) {
    const item = activeSlots.find((s) => s.slot === slotNum);
    if (!item) return;

    flashRow(slotNum);

    if (!isDirConfigured()) {
      setStatus("待配置目录", "warn");
      render();
      return;
    }

    try {
      const state = await queryGameflowPhase();
      if (!state) {
        setStatus("剪贴板模式", "warn");
        await copyFallback(item.text, "客户端未启动，已将话术写入剪贴板备用", "warn");
        return;
      }

      if (state.phase === "ChampSelect") {
        setStatus("选人阶段", "ok");
        const sent = await sendChampSelectChat(state.creds, item.text);
        if (sent) {
          setFeedback(`已发送至选人频道：${item.text}`, "ok");
          return;
        }
        await copyFallback(item.text, "选人频道未就绪，已写入剪贴板备用", "warn");
        return;
      }

      if (state.phase === "InProgress") {
        setStatus("对局中", "");
        await copyFallback(item.text, "已写入剪贴板，按 Enter 后 Ctrl+V 即可发送", "ok");
        return;
      }

      setStatus("已就绪", "ok");
      await copyFallback(item.text, "当前非选人阶段，已写入剪贴板备用", "ok");
    } catch (err) {
      const code = err?.code ? err.code : "";
      if (code === "FS_DIR_NOT_CONFIGURED") {
        setStatus("待配置目录", "warn");
        render();
        return;
      }
      if (code === "FS_FILE_NOT_FOUND" || code === "FS_DIR_NOT_FOUND") {
        setStatus("剪贴板模式", "warn");
        await copyFallback(item.text, "客户端未运行，已将话术写入剪贴板备用", "warn");
        return;
      }
      if (code === "SSRF_PRIVATE_IP_BLOCKED" || code === "SSRF_LOCAL_BLOCKED") {
        setStatus("本机未放行", "warn");
        await copyFallback(item.text, "本机访问未放行，已自动写入剪贴板", "warn");
        return;
      }
      await copyFallback(item.text, "已写入剪贴板，按 Enter 后 Ctrl+V 即可发送", "ok");
    }
  }

  function applySettings(nextSettings) {
    currentSettings = nextSettings && typeof nextSettings === "object" ? nextSettings : {};
    cachedLcu = null;
    activeSlots = resolveSlots(currentSettings);
    render();
    void syncHotkeys();
  }

  async function bootstrap() {
    const aidle = window.aidle;
    if (!aidle) {
      render();
      return;
    }

    aidle.settings.onChange((next) => {
      applySettings(next);
    });
    aidle.lifecycle.onSuspend(() => {
      suspended = true;
      if (feedbackTimer) {
        clearTimeout(feedbackTimer);
        feedbackTimer = null;
      }
    });
    aidle.lifecycle.onResume(() => {
      suspended = false;
    });

    try {
      const settings = await aidle.settings.getAll();
      applySettings(settings);
    } catch (_err) {
      applySettings({});
    }
  }

  window.addEventListener("beforeunload", () => {
    void releaseAllHotkeys();
  });

  if (typeof globalThis !== "undefined" && globalThis.__AIDLE_TEST__) {
    globalThis.__AIDLE_TEST__.riftQuickchat = {
      parseLockfile: parseLockfile,
      resolveSlots: resolveSlots,
      applySettings: applySettings,
      triggerSlot: triggerSlot,
    };
  }

  void bootstrap();
})();
