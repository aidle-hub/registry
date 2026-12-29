import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Command,
  EyeOff,
  GitCommitHorizontal,
  KeyRound,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { Alert } from "@/components/arc/alert/alert";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Badge } from "@/components/arc/badge/badge";
import { Button } from "@/components/arc/button/button";
import { ChipGroup } from "@/components/arc/chip-group/chip-group";
import { CommandPalette, type CommandItem } from "@/components/arc/command-palette/command-palette";
import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { SearchField } from "@/components/arc/search-field/search-field";
import SegmentedControl from "@/components/arc/segmented-control/segmented-control";
import { Switch } from "@/components/arc/switch/switch";
import { ThemeSwitch, type Theme } from "@/components/arc/theme-switch/theme-switch";
import { AidleMark } from "@/components/AidleMark";
import {
  InstallHandoffDialog,
  SecurityPreviewDrawer,
} from "@/components/InstallDrawerAndDialog";
import { LiveDesktopHero } from "@/components/LiveDesktopHero";
import { ProductDetailView } from "@/components/ProductDetailView";
import { WidgetAppIcon } from "@/components/WidgetIcons";
import { WidgetStage } from "@/components/WidgetStage";
import {
  CATEGORY_LABELS,
  REGISTRY_META,
  SAMPLE_DISCOVER_REPOS,
  SAMPLE_PLUGINS,
  formatKiB,
  getNetworkSummary,
  isZeroNetwork,
  type CategoryKey,
  type RegistryPlugin,
  type WallpaperPreset,
} from "@/data/mockRegistry";
import styles from "./App.module.css";

type MainTab = "explore" | "browse" | "discover";
type CapabilityFilter = "all" | "offline" | "official";
type BrowseLayout = "gallery" | "list";

const CATEGORY_OPTIONS = (Object.entries(CATEGORY_LABELS) as [CategoryKey, string][]).map(
  ([value, label]) => ({ value, label }),
);

export function App() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [stealth, setStealth] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>("explore");
  const [heroWallpaper, setHeroWallpaper] = useState<WallpaperPreset>("aurora");

  // Browse filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [capFilter, setCapFilter] = useState<CapabilityFilter>("all");
  const [browseLayout, setBrowseLayout] = useState<BrowseLayout>("gallery");

  // Community discover search
  const [discoverQuery, setDiscoverQuery] = useState("");

  // Navigation & overlays
  const [detailPluginId, setDetailPluginId] = useState<string | null>(null);
  const [drawerPlugin, setDrawerPlugin] = useState<RegistryPlugin | null>(null);
  const [installPlugin, setInstallPlugin] = useState<RegistryPlugin | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    function syncFromHash() {
      const match = window.location.hash.match(/^#\/plugin\/([^/?#]+)/);
      if (match) {
        const id = decodeURIComponent(match[1]);
        if (SAMPLE_PLUGINS.some((p) => p.id === id)) {
          setDetailPluginId(id);
          return;
        }
      }
      setDetailPluginId(null);
    }
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function openProductDetail(plugin: RegistryPlugin) {
    setDetailPluginId(plugin.id);
    window.location.hash = `#/plugin/${encodeURIComponent(plugin.id)}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openProductById(id: string) {
    const target = SAMPLE_PLUGINS.find((p) => p.id === id);
    if (target) openProductDetail(target);
  }

  function closeProductDetail() {
    setDetailPluginId(null);
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }

  function jumpToBrowseWithCategory(cat: CategoryKey) {
    closeProductDetail();
    setSelectedCategories([cat]);
    setCapFilter("all");
    setActiveTab("browse");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function jumpToOfflineBrowse() {
    closeProductDetail();
    setSelectedCategories([]);
    setCapFilter("offline");
    setActiveTab("browse");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const flagship = SAMPLE_PLUGINS[0];
  const aiSpotlight = SAMPLE_PLUGINS[2];
  const zeroNetPlugins = useMemo(() => SAMPLE_PLUGINS.filter(isZeroNetwork), []);
  const activeDetailPlugin = useMemo(
    () => SAMPLE_PLUGINS.find((p) => p.id === detailPluginId) ?? null,
    [detailPluginId],
  );

  const filteredPlugins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SAMPLE_PLUGINS.filter((plugin) => {
      if (selectedCategories.length > 0 && !plugin.category.some((c) => selectedCategories.includes(c))) {
        return false;
      }
      if (capFilter === "offline" && !isZeroNetwork(plugin)) return false;
      if (capFilter === "official" && !plugin.official) return false;
      if (!q) return true;
      const haystack = [
        plugin.id,
        plugin.name,
        plugin.subtitle,
        plugin.description,
        plugin.author.name,
        plugin.author.github,
        ...plugin.keywords,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery, selectedCategories, capFilter]);

  const filteredDiscover = useMemo(() => {
    const q = discoverQuery.trim().toLowerCase();
    return SAMPLE_DISCOVER_REPOS.filter((repo) => {
      if (!q) return true;
      return [repo.name, repo.fullName, repo.owner, repo.description]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [discoverQuery]);

  const commandItems: CommandItem[] = useMemo(
    () => [
      ...SAMPLE_PLUGINS.map((plugin) => ({
        id: `plugin:${plugin.id}`,
        label: plugin.name,
        description: `${plugin.subtitle} (${getNetworkSummary(plugin)})`,
        group: "已审核上架组件",
        keywords: [plugin.id, ...plugin.keywords, plugin.author.name],
        icon: <Layers size={16} strokeWidth={1.75} aria-hidden="true" />,
      })),
      {
        id: "action:offline",
        label: "仅查看零联网纯本地组件",
        description: "按最小权限原则过滤零外网请求的组件",
        group: "快捷操作",
        icon: <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />,
      },
      {
        id: "action:stealth",
        label: stealth ? "关闭隐蔽中性色预览" : "开启隐蔽中性色预览",
        description: "实时检验所有小组件在工位中性色下的可读性",
        group: "快捷操作",
        icon: <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />,
      },
      {
        id: "action:discover",
        label: "切换到社区发现仓库",
        description: "查看带 #aidle-widget 标签的 GitHub 社区仓库",
        group: "导航",
        icon: <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />,
      },
    ],
    [stealth],
  );

  function handleCommandSelect(item: CommandItem) {
    setPaletteOpen(false);
    if (item.id.startsWith("plugin:")) {
      openProductById(item.id.slice(7));
      return;
    }
    if (item.id === "action:offline") {
      jumpToOfflineBrowse();
      return;
    }
    if (item.id === "action:stealth") {
      setStealth((prev) => !prev);
      return;
    }
    if (item.id === "action:discover") {
      closeProductDetail();
      setActiveTab("discover");
    }
  }

  return (
    <div className={styles.shell}>
      {/* macOS Tahoe 风格悬浮液态玻璃顶栏 */}
      <header className={styles.headerWrap}>
        <div className={styles.floatingBar}>
          <button
            type="button"
            className={styles.brandButton}
            onClick={() => {
              closeProductDetail();
              setActiveTab("explore");
            }}
          >
            <AidleMark size={30} />
            <span className={styles.brandText}>Aidle 组件中心</span>
          </button>

          <nav className={styles.centerNav} aria-label="组件中心主导航">
            <SegmentedControl
              label="主视图切换"
              value={detailPluginId ? "" : activeTab}
              onValueChange={(next) => {
                closeProductDetail();
                setActiveTab(next as MainTab);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              options={[
                { value: "explore", label: "今日精选" },
                { value: "browse", label: "全部组件" },
                { value: "discover", label: "社区发现" },
              ]}
            />
          </nav>

          <div className={styles.navActions}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setPaletteOpen(true)}
              aria-label="打开快捷搜索命令面板"
            >
              <Command size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>搜索</span>
              <span className={styles.kbd}>Ctrl K</span>
            </Button>

            <div className={styles.stealthToggle}>
              <Switch checked={stealth} onCheckedChange={setStealth} label="隐蔽" />
            </div>

            <ThemeSwitch
              theme={theme}
              variant="reveal"
              iconOnly
              label="切换浅色或深色主题"
              onThemeChange={(next) => setTheme(next)}
            />
          </div>
        </div>
      </header>

      <main className={styles.page}>
        {activeDetailPlugin ? (
          <ProductDetailView
            plugin={activeDetailPlugin}
            stealth={stealth}
            onStealthChange={setStealth}
            onBack={closeProductDetail}
            onSelectCategory={jumpToBrowseWithCategory}
            onInstall={(plugin) => setInstallPlugin(plugin)}
          />
        ) : activeTab === "explore" ? (
          /* ===================== Tab 1: 今日精选 (Apple.com Hero + App Store Today + Bento) ===================== */
          <div className={styles.exploreFlow}>
            {/* 1. Apple.com Monumental Editorial Hero + 实景可交互桌面 */}
            <section className={styles.heroSection} aria-labelledby="hero-heading">
              <div className={styles.heroHeader}>
                <div className={styles.heroTrustBadge}>
                  <Badge tone="success" dot pill>
                    Ed25519 平台已验签 #{REGISTRY_META.serial}
                  </Badge>
                  <span className={styles.sampleNote}>原型示例数据</span>
                </div>

                <h1 id="hero-heading" className={styles.heroTitle}>
                  桌面小组件，如液态玻璃般澄澈
                </h1>

                <p className={styles.heroSubtitle}>
                  专为追求低存在感与极致通透的桌面打造。每款上架组件均经人工阅读源码并锁定 Commit 确定性打包，现在即可在下方切换真实工位与壁纸体验。
                </p>

                <div className={styles.heroCtas}>
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => setActiveTab("browse")}
                  >
                    探索全部组件
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    onClick={() => setPaletteOpen(true)}
                  >
                    <Search size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>快捷检索组件</span>
                  </Button>
                </div>
              </div>

              <LiveDesktopHero
                wallpaper={heroWallpaper}
                onWallpaperChange={setHeroWallpaper}
                stealth={stealth}
                onStealthChange={setStealth}
                onSelectWidget={openProductById}
                plugins={SAMPLE_PLUGINS}
              />
            </section>

            {/* 2. Apple App Store "Today" 全出血视觉编辑卡片 + 底部磨砂玻璃 Lockup 托盘 */}
            <section className={styles.section} aria-labelledby="today-heading">
              <div className={styles.sectionHead}>
                <div>
                  <h2 id="today-heading" className={styles.sectionTitle}>
                    今日编辑精选
                  </h2>
                  <p className={styles.sectionSub}>
                    点击任意精选卡片浏览完整产品页，或点击底部获取在右侧抽屉快速审查权限
                  </p>
                </div>
              </div>

              <div className={styles.todayGrid}>
                {/* 左侧 7 列主视觉精选卡 */}
                <article className={`${styles.todayCard} ${styles.todayLead}`}>
                  <button
                    type="button"
                    className={styles.todayStageClick}
                    onClick={() => openProductDetail(flagship)}
                  >
                    <div className={styles.todayArtAurora}>
                      <div className={styles.todayEditorialCopy}>
                        <Badge tone="success" pill>
                          编辑精选
                        </Badge>
                        <h3 className={styles.todayHeadline}>
                          低调停驻在屏幕一角的行情视线
                        </h3>
                        <p className={styles.todayLeadDesc}>
                          支持分时迷你面积图、隐蔽中性色与老板键零毫秒瞬隐，仅走宿主安全数据通道。
                        </p>
                      </div>
                      <div className={styles.todayWidgetPreview}>
                        <WidgetStage
                          kind={flagship.previewKind}
                          wallpaper="aurora"
                          stealth={stealth}
                          size="today"
                        />
                      </div>
                    </div>
                  </button>

                  <div className={styles.todayGlassTray}>
                    <div className={styles.trayLeft}>
                      <WidgetAppIcon kind={flagship.previewKind} size={46} />
                      <div className={styles.trayText}>
                        <div className={styles.trayTitle}>{flagship.name}</div>
                        <div className={styles.traySub}>{flagship.subtitle}</div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setDrawerPlugin(flagship)}
                    >
                      获取
                    </Button>
                  </div>
                </article>

                {/* 右侧 5 列 AI 协同精选卡 */}
                <article className={`${styles.todayCard} ${styles.todaySide}`}>
                  <button
                    type="button"
                    className={styles.todayStageClick}
                    onClick={() => openProductDetail(aiSpotlight)}
                  >
                    <div className={styles.todayArtPrism}>
                      <div className={styles.todayEditorialCopy}>
                        <Badge tone="info" pill>
                          开发者效率
                        </Badge>
                        <h3 className={styles.todayHeadline}>
                          随唤随隐的本地 AI 副驾驶
                        </h3>
                        <p className={styles.todayLeadDesc}>
                          直连本机 Magpie 或 Ollama 网关，代码上下文留在本地回环端口。
                        </p>
                      </div>
                      <div className={styles.todayWidgetPreview}>
                        <WidgetStage
                          kind={aiSpotlight.previewKind}
                          wallpaper="ide"
                          stealth={stealth}
                          size="today"
                        />
                      </div>
                    </div>
                  </button>

                  <div className={styles.todayGlassTray}>
                    <div className={styles.trayLeft}>
                      <WidgetAppIcon kind={aiSpotlight.previewKind} size={46} />
                      <div className={styles.trayText}>
                        <div className={styles.trayTitle}>{aiSpotlight.name}</div>
                        <div className={styles.traySub}>{aiSpotlight.subtitle}</div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setDrawerPlugin(aiSpotlight)}
                    >
                      获取
                    </Button>
                  </div>
                </article>
              </div>
            </section>

            {/* 3. Apple.com Bento 特性与安全信任网格 */}
            <section className={styles.section} aria-labelledby="bento-heading">
              <div className={styles.sectionHead}>
                <div>
                  <h2 id="bento-heading" className={styles.sectionTitle}>
                    为信任与克制而设计
                  </h2>
                  <p className={styles.sectionSub}>
                    融合 Apple 级桌面美学与 Rust 生态能力安全模型，把每一项权限与构建摘要摊开在阳光下
                  </p>
                </div>
              </div>

              <div className={styles.bentoGrid}>
                {/* Bento 1: 零联网纯本地 */}
                <article className={styles.bentoCard}>
                  <div className={styles.bentoTop}>
                    <div className={styles.bentoBigStat}>
                      <span className={styles.bentoNumber}>0</span>
                      <span className={styles.bentoUnit}>外部域名请求</span>
                    </div>
                    <h3 className={styles.bentoTitle}>零联网纯本地精选</h3>
                    <p className={styles.bentoDesc}>
                      不申请任何外网白名单，仅消费宿主内置安全通道，彻底杜绝静默上报与后台偷跑。
                    </p>
                  </div>
                  <div className={styles.bentoChipList}>
                    {zeroNetPlugins.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={styles.bentoMiniRow}
                        onClick={() => openProductDetail(item)}
                      >
                        <WidgetAppIcon kind={item.previewKind} size={28} />
                        <span>{item.name}</span>
                        <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={jumpToOfflineBrowse}>
                    筛选全部零联网组件
                  </Button>
                </article>

                {/* Bento 2: 三级密钥与确定性打包 */}
                <article className={styles.bentoCard}>
                  <div className={styles.bentoTop}>
                    <h3 className={styles.bentoTitle}>三级密钥与确定性签名链</h3>
                    <p className={styles.bentoDesc}>
                      从源码提交锁定到客户端本地验签，每个环节均可独立复现与校验。
                    </p>
                  </div>

                  <div className={styles.trustChain}>
                    <div className={styles.chainStep}>
                      <GitCommitHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
                      <div>
                        <div className={styles.chainTitle}>40 位 Git Commit 源码锁定</div>
                        <div className={styles.chainSub}>人工逐行审计可读源码，拒绝混淆产物</div>
                      </div>
                    </div>
                    <div className={styles.chainStep}>
                      <KeyRound size={16} strokeWidth={1.75} aria-hidden="true" />
                      <div>
                        <div className={styles.chainTitle}>离线根密钥签发 Release Key</div>
                        <div className={styles.chainSub}>受保护环境确定性打包并签发 index.json</div>
                      </div>
                    </div>
                    <div className={styles.chainStep}>
                      <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                      <div>
                        <div className={styles.chainTitle}>客户端本地 Ed25519 校验</div>
                        <div className={styles.chainSub}>解压前核对逐文件 SHA-256 与吊销清单</div>
                      </div>
                    </div>
                  </div>
                </article>

                {/* Bento 3: Magpie 风格去中心化社区发现 */}
                <article className={styles.bentoCard}>
                  <div className={styles.bentoTop}>
                    <h3 className={styles.bentoTitle}>去中心化社区发现</h3>
                    <p className={styles.bentoDesc}>
                      给公开 GitHub 仓库打上 aidle-widget 标签即可自动收录展示，发现层与审核上架层清晰隔离。
                    </p>
                  </div>

                  <div className={styles.discoverMiniStack}>
                    {SAMPLE_DISCOVER_REPOS.slice(0, 3).map((repo) => (
                      <div key={repo.fullName} className={styles.discoverMiniItem}>
                        <span className={styles.mono}>{repo.name}</span>
                        <span className={styles.starStat}>
                          <Star size={12} strokeWidth={1.75} aria-hidden="true" />
                          <span className={styles.mono}>{repo.stars}</span>
                        </span>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setActiveTab("discover");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    进入社区发现页
                  </Button>
                </article>
              </div>
            </section>

            {/* 4. Apple App Store 热门组件榜单（带 macOS 超椭圆图标） */}
            <section className={styles.section} aria-labelledby="charts-heading">
              <div className={styles.sectionHead}>
                <div>
                  <h2 id="charts-heading" className={styles.sectionTitle}>
                    热门组件榜单
                  </h2>
                  <p className={styles.sectionSub}>
                    按桌面使用热度排列的已审核签名组件
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setActiveTab("browse");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  查看全部
                </Button>
              </div>

              <div className={styles.chartGlassPanel}>
                {SAMPLE_PLUGINS.map((plugin, index) => (
                  <div key={plugin.id} className={styles.chartRow}>
                    <span className={styles.chartRank}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <button
                      type="button"
                      className={styles.chartMain}
                      onClick={() => openProductDetail(plugin)}
                    >
                      <WidgetAppIcon kind={plugin.previewKind} size={46} />
                      <div className={styles.chartText}>
                        <span className={styles.chartNameRow}>
                          <span className={styles.chartName}>{plugin.name}</span>
                          <Badge
                            tone={isZeroNetwork(plugin) ? "success" : "neutral"}
                            size="sm"
                            pill
                          >
                            {getNetworkSummary(plugin)}
                          </Badge>
                        </span>
                        <span className={styles.chartSub}>{plugin.subtitle}</span>
                      </div>
                    </button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setDrawerPlugin(plugin)}
                    >
                      获取
                    </Button>
                  </div>
                ))}
              </div>
            </section>

            {/* 5. 桌面实景画廊（全幅壁纸预览 + 玻璃底栏） */}
            <section className={styles.section} aria-labelledby="gallery-heading">
              <div className={styles.sectionHead}>
                <div>
                  <h2 id="gallery-heading" className={styles.sectionTitle}>
                    桌面实景画廊
                  </h2>
                  <p className={styles.sectionSub}>
                    所有卡片均实时响应顶部「隐蔽」开关，预览不同桌面壁纸下的通透表现
                  </p>
                </div>
              </div>

              <div className={styles.galleryGrid}>
                {SAMPLE_PLUGINS.map((plugin) => (
                  <article key={plugin.id} className={styles.widgetCard}>
                    <button
                      type="button"
                      className={styles.cardClickArea}
                      onClick={() => openProductDetail(plugin)}
                    >
                      <WidgetStage
                        kind={plugin.previewKind}
                        wallpaper={plugin.defaultWallpaper}
                        stealth={stealth}
                        size="card"
                        formFactor={plugin.formFactor}
                        dimensions={plugin.dimensions}
                      />
                    </button>

                    <div className={styles.cardBottom}>
                      <button
                        type="button"
                        className={styles.cardInfoClick}
                        onClick={() => openProductDetail(plugin)}
                      >
                        <WidgetAppIcon kind={plugin.previewKind} size={40} />
                        <div className={styles.cardTextCol}>
                          <div className={styles.cardTitleRow}>
                            <h3 className={styles.cardTitle}>{plugin.name}</h3>
                            <Badge
                              tone={
                                plugin.official ? "success" : plugin.verified ? "info" : "neutral"
                              }
                              size="sm"
                              pill
                            >
                              {plugin.official ? "官方" : plugin.verified ? "认证" : "社区"}
                            </Badge>
                          </div>
                          <p className={styles.cardDesc}>{plugin.subtitle}</p>
                        </div>
                      </button>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setDrawerPlugin(plugin)}
                      >
                        获取
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        ) : activeTab === "browse" ? (
          /* ===================== Tab 2: 全部组件 (极速检索目录) ===================== */
          <div className={styles.browseFlow}>
            <div className={styles.browseHeader}>
              <h1 className={styles.pageTitle}>全部已审核组件</h1>
              <p className={styles.pageSubtitle}>
                按分类、网络能力或审核来源快速筛选，支持实景画廊与紧凑安全目录切换
              </p>
            </div>

            <div className={styles.filterGlassBar}>
              <div className={styles.filterToolbar}>
                <div className={styles.searchColumn}>
                  <SearchField
                    label="搜索组件"
                    placeholder="按名称、ID、作者或关键词筛选"
                    value={searchQuery}
                    onValueChange={setSearchQuery}
                  />
                </div>
                <div className={styles.filterControls}>
                  <SegmentedControl
                    label="按权限与来源过滤"
                    value={capFilter}
                    onValueChange={(next) => setCapFilter(next as CapabilityFilter)}
                    options={[
                      { value: "all", label: "全部" },
                      { value: "offline", label: "零联网纯本地" },
                      { value: "official", label: "仅官方" },
                    ]}
                  />
                  <SegmentedControl
                    label="切换展示形态"
                    value={browseLayout}
                    onValueChange={(next) => setBrowseLayout(next as BrowseLayout)}
                    options={[
                      { value: "gallery", label: "画廊视图" },
                      { value: "list", label: "紧凑目录" },
                    ]}
                  />
                </div>
              </div>

              <ChipGroup
                label="按组件分类筛选"
                options={CATEGORY_OPTIONS}
                value={selectedCategories}
                onValueChange={setSelectedCategories}
              />
            </div>

            {filteredPlugins.length === 0 ? (
              <EmptyState
                icon={<Search size={22} strokeWidth={1.75} aria-hidden="true" />}
                title="没有找到匹配的组件"
                description="当前搜索关键词与筛选条件没有命中已审核上架的组件，可以清空条件查看全部列表。"
                action={
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategories([]);
                      setCapFilter("all");
                    }}
                  >
                    重置筛选条件
                  </Button>
                }
              />
            ) : browseLayout === "gallery" ? (
              <div className={styles.galleryGrid}>
                {filteredPlugins.map((plugin) => (
                  <article key={plugin.id} className={styles.widgetCard}>
                    <button
                      type="button"
                      className={styles.cardClickArea}
                      onClick={() => openProductDetail(plugin)}
                    >
                      <WidgetStage
                        kind={plugin.previewKind}
                        wallpaper={plugin.defaultWallpaper}
                        stealth={stealth}
                        size="card"
                        formFactor={plugin.formFactor}
                        dimensions={plugin.dimensions}
                      />
                    </button>
                    <div className={styles.cardBottom}>
                      <button
                        type="button"
                        className={styles.cardInfoClick}
                        onClick={() => openProductDetail(plugin)}
                      >
                        <WidgetAppIcon kind={plugin.previewKind} size={40} />
                        <div className={styles.cardTextCol}>
                          <div className={styles.cardTitleRow}>
                            <h3 className={styles.cardTitle}>{plugin.name}</h3>
                            <Badge
                              tone={isZeroNetwork(plugin) ? "success" : "warning"}
                              size="sm"
                              pill
                            >
                              {getNetworkSummary(plugin)}
                            </Badge>
                          </div>
                          <p className={styles.cardDesc}>{plugin.subtitle}</p>
                        </div>
                      </button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setDrawerPlugin(plugin)}
                      >
                        获取
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className={styles.compactGlassTable}>
                {filteredPlugins.map((plugin) => {
                  const latest = plugin.versions[0];
                  return (
                    <div key={plugin.id} className={styles.compactRow}>
                      <button
                        type="button"
                        className={styles.compactMain}
                        onClick={() => openProductDetail(plugin)}
                      >
                        <WidgetAppIcon kind={plugin.previewKind} size={42} />
                        <div className={styles.compactText}>
                          <div className={styles.compactTitleLine}>
                            <span className={styles.chartName}>{plugin.name}</span>
                            <span className={styles.monoMuted}>{plugin.id}</span>
                            <Badge tone="neutral" size="sm" pill className={styles.mono}>
                              v{plugin.latest}
                            </Badge>
                          </div>
                          <span className={styles.chartSub}>{plugin.subtitle}</span>
                        </div>
                      </button>

                      <div className={styles.compactMeta}>
                        <Badge tone={isZeroNetwork(plugin) ? "success" : "warning"} size="sm" pill>
                          {getNetworkSummary(plugin)}
                        </Badge>
                        <span className={styles.monoMuted}>{formatKiB(latest.sizeBytes)}</span>
                        <Avatar name={plugin.author.name} size="sm" />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setDrawerPlugin(plugin)}
                        >
                          安全预览
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* ===================== Tab 3: 社区发现 (#aidle-widget) ===================== */
          <div className={styles.browseFlow}>
            <div className={styles.browseHeader}>
              <h1 className={styles.pageTitle}>社区发现仓库</h1>
              <p className={styles.pageSubtitle}>
                借鉴 Magpie 去中心化发现机制，给公开 GitHub 仓库添加 aidle-widget 标签即可自动出现在此页
              </p>
            </div>

            <Alert tone="warning" title="社区发现仅作开源项目展示，客户端无法直接安装">
              以下仓库尚未经过人工源码审核与平台 Ed25519 签名。作者可随时向 aidle-hub/registry 提交 PR，通过审核后进入组件市场并支持客户端一键安全安装。
            </Alert>

            <div className={styles.discoverSearchWrap}>
              <SearchField
                label="搜索社区仓库"
                placeholder="按仓库名、作者或简介搜索"
                value={discoverQuery}
                onValueChange={setDiscoverQuery}
              />
            </div>

            {filteredDiscover.length === 0 ? (
              <EmptyState
                title="未匹配到社区仓库"
                description="试试更换其他搜索关键词，或者查看已通过审核的组件市场。"
                action={
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setDiscoverQuery("")}
                  >
                    清空搜索
                  </Button>
                }
              />
            ) : (
              <div className={styles.discoverGrid}>
                {filteredDiscover.map((repo) => {
                  const registered = repo.registeredId
                    ? SAMPLE_PLUGINS.find((p) => p.id === repo.registeredId)
                    : null;
                  return (
                    <article key={repo.fullName} className={styles.discoverCard}>
                      <div className={styles.discoverHead}>
                        <div>
                          <h2 className={styles.discoverName}>{repo.name}</h2>
                          <span className={styles.monoMuted}>{repo.fullName}</span>
                        </div>
                        <Badge tone={registered ? "success" : "neutral"} size="sm" pill>
                          {registered ? "已上架市场" : "未审核仅展示"}
                        </Badge>
                      </div>

                      <p className={styles.cardDesc}>{repo.description}</p>

                      <div className={styles.discoverFoot}>
                        <div className={styles.discoverStats}>
                          <span className={styles.starStat}>
                            <Star size={14} strokeWidth={1.75} aria-hidden="true" />
                            <span className={styles.mono}>{repo.stars}</span>
                          </span>
                          <span className={styles.monoMuted}>{repo.license}</span>
                          <span className={styles.monoMuted}>{repo.updatedAt}</span>
                        </div>

                        {registered ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => openProductDetail(registered)}
                          >
                            查看已上架产品页
                          </Button>
                        ) : (
                          <a
                            href={repo.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.inlineLink}
                          >
                            <span>前往 GitHub</span>
                            <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>
            Aidle Registry 所有上架包均在客户端本地校验 Ed25519 签名与逐文件 SHA-256
          </span>
          <div className={styles.footerLinks}>
            <a href="./index.json">index.json</a>
            <a href="./keyring.json">keyring.json</a>
            <a href="./revoked.json">revoked.json</a>
            <a
              href="https://github.com/aidle-hub/registry"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>

      <SecurityPreviewDrawer
        plugin={drawerPlugin}
        stealth={stealth}
        onClose={() => setDrawerPlugin(null)}
        onOpenFullDetail={(plugin) => openProductDetail(plugin)}
        onProceedInstall={(plugin) => {
          setDrawerPlugin(null);
          setInstallPlugin(plugin);
        }}
      />

      <InstallHandoffDialog
        plugin={installPlugin}
        onClose={() => setInstallPlugin(null)}
      />

      <Dialog open={paletteOpen} onOpenChange={setPaletteOpen}>
        <DialogContent
          title="快捷搜索组件与操作"
          description="输入组件名称、关键词或权限标签快速直达"
          className={styles.paletteDialog}
        >
          <CommandPalette
            items={commandItems}
            placeholder="搜索已审核组件、零联网过滤或主题切换"
            autoFocus
            onSelect={handleCommandSelect}
            onClose={() => setPaletteOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
