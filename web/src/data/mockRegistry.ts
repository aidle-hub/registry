export type CategoryKey =
  | "finance"
  | "time"
  | "productivity"
  | "system"
  | "ai"
  | "info"
  | "dev";

export type WallpaperPreset = "aurora" | "dawn" | "ide" | "sheet";

export interface PluginPermissions {
  data?: string[];
  network?: string[];
  storage?: boolean;
  notify?: boolean;
  hotkey?: boolean;
  clipboardWrite?: boolean;
}

export interface PluginVersionItem {
  version: string;
  publishedAt: string;
  sizeBytes: number;
  minAidleVersion: string;
  sourceCommit: string;
  sha256: string;
  changelog: string;
}

export interface RegistryPlugin {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  readme: string[];
  author: {
    name: string;
    github: string;
  };
  official: boolean;
  verified: boolean;
  license: string;
  repo: string;
  category: CategoryKey[];
  keywords: string[];
  formFactor: "紧凑卡片" | "极简胶囊" | "吸附面板";
  dimensions: string;
  defaultWallpaper: WallpaperPreset;
  installCount: number;
  latest: string;
  permissions: PluginPermissions;
  permissionNotes: string;
  versions: PluginVersionItem[];
  previewKind: "ashare" | "countdown" | "quickchat" | "syspulse" | "token" | "weather";
  featuredStory?: {
    headline: string;
    summary: string;
  };
}

export interface DiscoverRepo {
  fullName: string;
  name: string;
  owner: string;
  description: string;
  htmlUrl: string;
  stars: number;
  license: string;
  updatedAt: string;
  registeredId: string | null;
}

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  finance: "金融行情",
  time: "时间专注",
  productivity: "桌面效率",
  system: "系统监控",
  ai: "AI 协同",
  info: "资讯气象",
  dev: "开发者",
};

export const WALLPAPER_OPTIONS: { value: WallpaperPreset; label: string }[] = [
  { value: "aurora", label: "极光暗夜" },
  { value: "dawn", label: "晨曦暖阳" },
  { value: "ide", label: "代码工位" },
  { value: "sheet", label: "表格办公" },
];

export const REGISTRY_META = {
  serial: 42,
  keyId: "release-2026a",
  updatedAt: "2026-12-28",
  isSampleData: true,
};

export const SAMPLE_PLUGINS: RegistryPlugin[] = [
  {
    id: "com.aidle.ashare",
    name: "A 股自选行情",
    subtitle: "低存在感桌面自选看板与静默阈值提醒",
    description:
      "专为工位桌面打造的液态玻璃 A 股自选小组件，支持红绿切换、隐蔽中性色模式与分时迷你走势，老板键零毫秒瞬间隐藏。",
    readme: [
      "自动继承 Aidle 宿主的全局透明度、失焦淡化与深浅色主题，在浅色办公壁纸或深色暗夜桌面均保持清晰对比度。",
      "开启隐蔽中性色模式后，所有高饱和红绿涨跌色将自动降级为中性灰阶，仅保留向上与向下三角符号及字重层次，降低侧视识别度。",
      "支持为单只标的设置涨跌幅静默提醒，触达阈值时仅通过边框微闪提示，不弹出系统通知打断专注。",
    ],
    author: { name: "Aidle Official", github: "aidle-hub" },
    official: true,
    verified: true,
    license: "MIT",
    repo: "https://github.com/aidle-hub/widget-ashare",
    category: ["finance"],
    keywords: ["股票", "行情", "隐蔽模式", "自选"],
    formFactor: "紧凑卡片",
    dimensions: "240 × 128",
    defaultWallpaper: "aurora",
    installCount: 12840,
    latest: "1.4.2",
    permissions: {
      data: ["quote"],
      network: [],
      storage: true,
      notify: true,
    },
    permissionNotes:
      "仅通过宿主内置 quote 数据通道读取公开行情快照，组件本身不申请任何外网域名白名单，自选列表仅存于本地。",
    versions: [
      {
        version: "1.4.2",
        publishedAt: "2026-12-26",
        sizeBytes: 43008,
        minAidleVersion: "0.1.0",
        sourceCommit: "9f84b2c71e0a4c8d12b5e6f7a8b9c0d1e2f3a4b5",
        sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        changelog: "优化隐蔽中性色模式下的等宽数字对齐，降低盘中刷新重绘开销。",
      },
      {
        version: "1.4.0",
        publishedAt: "2026-12-10",
        sizeBytes: 40960,
        minAidleVersion: "0.1.0",
        sourceCommit: "3a11d9f0e2c845b190ab72c6d4e5f6a7b8c9d0e1",
        sha256: "8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92",
        changelog: "新增极简胶囊轮播档位与阈值静默边框提醒。",
      },
    ],
    previewKind: "ashare",
    featuredStory: {
      headline: "低调停驻在屏幕一角的行情视线",
      summary: "不抢占注意力，也无需切换窗口。支持一键切换隐蔽中性色与零联网宿主行情通道。",
    },
  },
  {
    id: "com.aidle.time-countdown",
    name: "专注倒计时与下班钟",
    subtitle: "零联网纯本地毫秒校准与番茄专注胶囊",
    description:
      "纯本地静态运行的桌面时间胶囊，提供抢购毫秒倒计时、番茄专注节奏与自定义发薪下班倒计时，无任何外部网络请求。",
    readme: [
      "完全离线运行，不申请任何网络权限，也不启动后台轮询守护进程。",
      "全数字严格启用等宽排版（tabular-nums），高频跳秒时宽度完全锁定不晃动，适合贴边悬浮为 32px 极简胶囊。",
    ],
    author: { name: "Aidle Official", github: "aidle-hub" },
    official: true,
    verified: true,
    license: "MIT",
    repo: "https://github.com/aidle-hub/widget-time-countdown",
    category: ["time", "productivity"],
    keywords: ["倒计时", "番茄钟", "零联网", "胶囊"],
    formFactor: "极简胶囊",
    dimensions: "224 × 36",
    defaultWallpaper: "dawn",
    installCount: 9420,
    latest: "1.2.0",
    permissions: {
      data: ["time"],
      network: [],
      storage: true,
      notify: true,
    },
    permissionNotes: "仅读取宿主 time 数据通道与本地偏好存储，零外网访问。",
    versions: [
      {
        version: "1.2.0",
        publishedAt: "2026-12-24",
        sizeBytes: 26624,
        minAidleVersion: "0.1.0",
        sourceCommit: "5c22e8a1b4d790f1234567890abcdef123456789",
        sha256: "6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b",
        changelog: "支持多段倒计时日程切换与 Windows 200% DPI 精细描边适配。",
      },
    ],
    previewKind: "countdown",
  },
  {
    id: "com.aidle.rift-quickchat",
    name: "Rift 悬浮快问",
    subtitle: "全局热键唤起的本地 AI 对话玻璃浮窗",
    description:
      "面向开发者的轻量桌面 AI 快问浮窗，支持直连本机 Magpie 或 Ollama 网关，随问随隐并一键写入剪贴板。",
    readme: [
      "按全局快捷键立刻呼出悬浮输入框，Esc 一键收起，不打断当前 IDE 或文档焦点。",
      "网络白名单默认仅放行本机回环端点 127.0.0.1:8787，确保代码片段与提示词留在本地环境。",
    ],
    author: { name: "Aidle Official", github: "aidle-hub" },
    official: true,
    verified: true,
    license: "Apache-2.0",
    repo: "https://github.com/aidle-hub/widget-rift-quickchat",
    category: ["ai", "productivity"],
    keywords: ["AI", "快问", "本地网关", "快捷键"],
    formFactor: "紧凑卡片",
    dimensions: "260 × 136",
    defaultWallpaper: "ide",
    installCount: 7180,
    latest: "0.9.5",
    permissions: {
      data: [],
      network: ["http://127.0.0.1:8787"],
      storage: true,
      hotkey: true,
      clipboardWrite: true,
    },
    permissionNotes:
      "请求本机回环端口 127.0.0.1:8787 用于调用本地 AI 网关，申请全局快捷键与剪贴板写入以实现一键复制回答。",
    versions: [
      {
        version: "0.9.5",
        publishedAt: "2026-12-28",
        sizeBytes: 59392,
        minAidleVersion: "0.1.0",
        sourceCommit: "7d33f1b9c6e204a567890123456789abcdef0123",
        sha256: "4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce",
        changelog: "新增多模型路由切换与流式输出防抖渲染。",
      },
    ],
    previewKind: "quickchat",
  },
  {
    id: "linus.syspulse",
    name: "SysPulse 系统脉搏",
    subtitle: "零联网本机 CPU 与内存占用微监控",
    description:
      "利用 Aidle 宿主系统通道低开销展示 CPU 负载、内存占用与网络吞吐，静止时几乎零资源消耗。",
    readme: [
      "不依赖任何外部二进制或后台服务，直接消费宿主 system 指标流。",
      "支持紧凑卡片与吸附合并面板两种布局，自动响应系统浅色与深色主题切换。",
    ],
    author: { name: "Linus Chen", github: "linuschen" },
    official: false,
    verified: true,
    license: "MIT",
    repo: "https://github.com/linuschen/aidle-syspulse",
    category: ["system", "dev"],
    keywords: ["CPU", "内存", "监控", "零联网"],
    formFactor: "紧凑卡片",
    dimensions: "232 × 112",
    defaultWallpaper: "aurora",
    installCount: 5390,
    latest: "1.1.3",
    permissions: {
      data: ["system"],
      network: [],
      storage: false,
    },
    permissionNotes: "仅读取宿主 system 聚合性能通道，无任何网络请求与本地文件读取。",
    versions: [
      {
        version: "1.1.3",
        publishedAt: "2026-12-22",
        sizeBytes: 19456,
        minAidleVersion: "0.1.0",
        sourceCommit: "1b99a4c6d8e023f4567890abcdef1234567890ab",
        sha256: "d4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35",
        changelog: "降低采样重绘频率至 1Hz，适配窄宽吸附面板。",
      },
    ],
    previewKind: "syspulse",
  },
  {
    id: "mika.token-meter",
    name: "AI 额度与 Token 仪表",
    subtitle: "对接 Magpie 本地网关的实时花费与缓存监控",
    description:
      "在桌面角落直观掌握当日 Token 消耗、估算成本、缓存命中率与订阅重置倒计时，适合多 Agent 开发者。",
    readme: [
      "原生对接 Magpie 本地网关统计接口，按小时聚合 Claude、Codex 与 Gemini 的调用成本。",
      "全部统计数据仅在本地回环地址交换，不上传提示词或 API 密钥。",
    ],
    author: { name: "Mika", github: "mikadev" },
    official: false,
    verified: true,
    license: "MIT",
    repo: "https://github.com/mikadev/aidle-token-meter",
    category: ["ai", "dev"],
    keywords: ["Magpie", "Token", "成本", "网关"],
    formFactor: "紧凑卡片",
    dimensions: "248 × 120",
    defaultWallpaper: "ide",
    installCount: 4610,
    latest: "0.8.1",
    permissions: {
      data: [],
      network: ["http://127.0.0.1:4141"],
      storage: true,
    },
    permissionNotes: "仅访问本机 127.0.0.1:4141 Magpie 统计端点，用于读取用量与缓存命中率。",
    versions: [
      {
        version: "0.8.1",
        publishedAt: "2026-12-27",
        sizeBytes: 31744,
        minAidleVersion: "0.1.0",
        sourceCommit: "a2c4e68013579bdf2468ace013579bdf2468ace0",
        sha256: "4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a",
        changelog: "新增缓存命中率进度条与每日预算提醒。",
      },
    ],
    previewKind: "token",
  },
  {
    id: "sora.weather-glass",
    name: "晴雨微窗",
    subtitle: "免密钥开源气象与两小时短临降雨胶囊",
    description:
      "克制优雅的桌面实时气温胶囊，采用免密钥 Open-Meteo 公开气象接口，不申请系统定位权限。",
    readme: [
      "由用户手动填写城市名称即可刷新气温与降雨概率，避免任何位置隐私采集。",
      "未来两小时内有降雨时，胶囊以温和状态标签提示携带雨具。",
    ],
    author: { name: "Sora", github: "sora-ui" },
    official: false,
    verified: false,
    license: "MIT",
    repo: "https://github.com/sora-ui/aidle-weather-glass",
    category: ["info"],
    keywords: ["天气", "降雨", "胶囊", "开源接口"],
    formFactor: "极简胶囊",
    dimensions: "212 × 40",
    defaultWallpaper: "dawn",
    installCount: 2940,
    latest: "1.0.4",
    permissions: {
      data: [],
      network: ["https://api.open-meteo.com"],
      storage: true,
    },
    permissionNotes: "仅按手动配置的城市坐标请求 https://api.open-meteo.com 公开天气数据。",
    versions: [
      {
        version: "1.0.4",
        publishedAt: "2026-12-19",
        sizeBytes: 22528,
        minAidleVersion: "0.1.0",
        sourceCommit: "f0e1d2c3b4a5968778695a4b3c2d1e0f9a8b7c6d",
        sha256: "ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d",
        changelog: "优化低温负号等宽对齐与弱网缓存回退。",
      },
    ],
    previewKind: "weather",
  },
];

export const SAMPLE_DISCOVER_REPOS: DiscoverRepo[] = [
  {
    fullName: "kaito/aidle-crypto-ticker",
    name: "aidle-crypto-ticker",
    owner: "kaito",
    description: "极简 BTC 与 ETH 24 小时涨跌胶囊组件，支持公开行情流订阅。",
    htmlUrl: "https://github.com/kaito/aidle-crypto-ticker",
    stars: 148,
    license: "MIT",
    updatedAt: "2026-12-27",
    registeredId: null,
  },
  {
    fullName: "linuschen/aidle-syspulse",
    name: "aidle-syspulse",
    owner: "linuschen",
    description: "SysPulse 系统脉搏官方源码仓库，已通过人工源码审核并上架组件市场。",
    htmlUrl: "https://github.com/linuschen/aidle-syspulse",
    stars: 215,
    license: "MIT",
    updatedAt: "2026-12-22",
    registeredId: "linus.syspulse",
  },
  {
    fullName: "yuna/aidle-obsidian-daily",
    name: "aidle-obsidian-daily",
    owner: "yuna",
    description: "只读展示本地 Obsidian 今日待办清单，支持目录变更自动刷新。",
    htmlUrl: "https://github.com/yuna/aidle-obsidian-daily",
    stars: 96,
    license: "MIT",
    updatedAt: "2026-12-25",
    registeredId: null,
  },
  {
    fullName: "devbox/aidle-github-pr-radar",
    name: "aidle-github-pr-radar",
    owner: "devbox",
    description: "在桌面安静跟踪分配给你的 GitHub PR 与 CI 构建状态。",
    htmlUrl: "https://github.com/devbox/aidle-github-pr-radar",
    stars: 74,
    license: "Apache-2.0",
    updatedAt: "2026-12-21",
    registeredId: null,
  },
];

export function isZeroNetwork(plugin: RegistryPlugin): boolean {
  return (plugin.permissions.network?.length ?? 0) === 0;
}

export function isLoopbackOnly(plugin: RegistryPlugin): boolean {
  const net = plugin.permissions.network ?? [];
  return net.length > 0 && net.every((origin) => /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(origin));
}

export function hasSensitivePermissions(plugin: RegistryPlugin): boolean {
  const p = plugin.permissions;
  return Boolean(
    (p.network && p.network.length > 0) ||
      p.hotkey ||
      p.clipboardWrite
  );
}

export function formatKiB(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KiB`;
}

export function getNetworkSummary(plugin: RegistryPlugin): string {
  if (isZeroNetwork(plugin)) return "零联网";
  if (isLoopbackOnly(plugin)) return "仅本机回环";
  return `${plugin.permissions.network?.length ?? 0} 个外部域名`;
}
