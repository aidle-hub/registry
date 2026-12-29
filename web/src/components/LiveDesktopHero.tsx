import { useEffect, useState } from "react";
import { EyeOff, Sparkles, Terminal } from "lucide-react";
import SegmentedControl from "@/components/arc/segmented-control/segmented-control";
import { Switch } from "@/components/arc/switch/switch";
import {
  WALLPAPER_OPTIONS,
  type RegistryPlugin,
  type WallpaperPreset,
} from "@/data/mockRegistry";
import styles from "./LiveDesktopHero.module.css";

interface LiveDesktopHeroProps {
  wallpaper: WallpaperPreset;
  onWallpaperChange: (next: WallpaperPreset) => void;
  stealth: boolean;
  onStealthChange: (next: boolean) => void;
  onSelectWidget: (pluginId: string) => void;
  plugins: RegistryPlugin[];
}

function formatClock(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function LiveDesktopHero({
  wallpaper,
  onWallpaperChange,
  stealth,
  onStealthChange,
  onSelectWidget,
}: LiveDesktopHeroProps) {
  const [dimmed, setDimmed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(5538); // 01:32:18

  useEffect(() => {
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 5538));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const isLightBackdrop = wallpaper === "dawn" || wallpaper === "sheet";
  const glassClass = [
    styles.glassWidget,
    isLightBackdrop ? styles.glassOnLight : styles.glassOnDark,
    stealth ? styles.glassStealth : "",
    dimmed ? styles.glassDimmed : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={styles.frame}>
      <div className={styles.viewport} data-scene={wallpaper}>
        {/* 模拟 macOS Tahoe 透明菜单栏 */}
        <div className={`${styles.menuBar} ${isLightBackdrop ? styles.menuBarLight : ""}`}>
          <div className={styles.menuLeft}>
            <span className={styles.menuDot} />
            <span>Aidle Desktop</span>
            <span className={styles.menuMuted}>窗口</span>
            <span className={styles.menuMuted}>隐蔽模式</span>
          </div>
          <div className={styles.menuRight}>
            <span className={styles.menuPill}>
              {stealth ? "隐蔽中性色已开启" : "液态玻璃活跃"}
            </span>
            <span className={styles.mono}>17:42</span>
          </div>
        </div>

        {/* 工位真实背景层：IDE 代码窗口 */}
        {wallpaper === "ide" && (
          <div className={styles.officeLayer} aria-hidden="true">
            <div className={styles.ideWindow}>
              <div className={styles.ideSidebar}>
                <div className={styles.ideFileActive}>registry.rs</div>
                <div className={styles.ideFile}>signing.rs</div>
                <div className={styles.ideFile}>widget_shell.rs</div>
                <div className={styles.ideFile}>capabilities.json</div>
              </div>
              <div className={styles.ideCode}>
                <div className={styles.codeLine}>
                  <span className={styles.cKw}>pub fn</span> verify_package(pkg: &amp;AidlePkg, keyring: &amp;Keyring) -&gt; Result&lt;()&gt; {"{"}
                </div>
                <div className={styles.codeLine}>
                  &nbsp;&nbsp;<span className={styles.cKw}>let</span> sig = pkg.read_signature()?;
                </div>
                <div className={styles.codeLine}>
                  &nbsp;&nbsp;keyring.verify_ed25519(&amp;sig.key_id, pkg.canonical_manifest(), &amp;sig.bytes)?;
                </div>
                <div className={styles.codeLine}>
                  &nbsp;&nbsp;<span className={styles.cComment}>// 逐文件校验 SHA-256，防止解压后篡改</span>
                </div>
                <div className={styles.codeLine}>
                  &nbsp;&nbsp;pkg.verify_all_file_digests()?;
                </div>
                <div className={styles.codeLine}>
                  &nbsp;&nbsp;<span className={styles.cKw}>Ok</span>(())
                </div>
                <div className={styles.codeLine}>{"}"}</div>
              </div>
            </div>
          </div>
        )}

        {/* 工位真实背景层：浅色办公表格 */}
        {wallpaper === "sheet" && (
          <div className={styles.officeLayer} aria-hidden="true">
            <div className={styles.sheetWindow}>
              <div className={styles.sheetHeader}>Q4 研发预算与云资源对账表.xlsx</div>
              <div className={styles.sheetGrid}>
                {Array.from({ length: 24 }).map((_, idx) => (
                  <div key={idx} className={styles.sheetCell}>
                    {idx % 4 === 0
                      ? `项目组 ${Math.floor(idx / 4) + 1}`
                      : idx % 4 === 1
                        ? `¥ ${(12840 + idx * 915).toLocaleString()}`
                        : idx % 4 === 2
                          ? "已复核"
                          : "2026-12"}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= 桌面悬浮液态玻璃小组件群 ================= */}
        <div className={styles.widgetsCanvas}>
          {/* 1. 旗舰大卡片：A 股自选行情（含真实 SVG 分时面积图） */}
          <button
            type="button"
            className={`${glassClass} ${styles.widgetAshare}`}
            onClick={() => onSelectWidget("com.aidle.ashare")}
          >
            <div className={styles.wHead}>
              <div className={styles.wTitleWrap}>
                <span className={styles.liveDot} />
                <span className={styles.wTitle}>A 股自选行情</span>
              </div>
              <span className={styles.wTag}>沪深 盘中</span>
            </div>

            <div className={styles.sparkRow}>
              <div>
                <div className={styles.stockHeroName}>贵州茅台</div>
                <div className={styles.stockCode}>600519</div>
              </div>
              <svg className={styles.sparkSvg} viewBox="0 0 120 38" aria-hidden="true">
                <path
                  d="M2 30 L18 26 L32 28 L48 18 L66 21 L84 12 L102 14 L118 6 L118 38 L2 38 Z"
                  className={styles.sparkAreaUp}
                />
                <path
                  d="M2 30 L18 26 L32 28 L48 18 L66 21 L84 12 L102 14 L118 6"
                  fill="none"
                  className={styles.sparkStrokeUp}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div className={styles.stockPriceCol}>
                <span className={styles.stockPrice}>1,648.50</span>
                <span className={`${styles.deltaPill} ${styles.upPill}`}>▲ +2.18%</span>
              </div>
            </div>

            <div className={styles.stockSubList}>
              <div className={styles.stockSubRow}>
                <span>
                  宁德时代 <span className={styles.stockCode}>300750</span>
                </span>
                <span className={styles.mono}>268.40</span>
                <span className={`${styles.deltaPill} ${styles.downPill}`}>▼ -0.64%</span>
              </div>
              <div className={styles.stockSubRow}>
                <span>
                  中芯国际 <span className={styles.stockCode}>688981</span>
                </span>
                <span className={styles.mono}>96.82</span>
                <span className={`${styles.deltaPill} ${styles.upPill}`}>▲ +4.35%</span>
              </div>
            </div>
          </button>

          {/* 右侧纵列：倒计时胶囊 + Rift 悬浮快问 + SysPulse */}
          <div className={styles.rightStack}>
            {/* 2. 实时跳动倒计时胶囊 */}
            <button
              type="button"
              className={`${glassClass} ${styles.widgetCapsule}`}
              onClick={() => onSelectWidget("com.aidle.time-countdown")}
            >
              <span className={styles.capsuleLabel}>距离下班倒计时</span>
              <span className={styles.capsuleTimer}>{formatClock(secondsLeft)}</span>
            </button>

            {/* 3. Rift AI 悬浮快问 */}
            <button
              type="button"
              className={`${glassClass} ${styles.widgetRift}`}
              onClick={() => onSelectWidget("com.aidle.rift-quickchat")}
            >
              <div className={styles.riftTop}>
                <span className={styles.riftBrand}>
                  <Sparkles size={13} strokeWidth={1.75} aria-hidden="true" />
                  Rift 悬浮快问
                </span>
                <span className={styles.monoSmall}>127.0.0.1:8787</span>
              </div>
              <div className={styles.riftInput}>
                帮我检查这段 Rust 验签逻辑是否有边界漏洞
                <span className={styles.cursorBlink} />
              </div>
            </button>

            {/* 4. SysPulse 系统脉搏 + AI 额度双联微件 */}
            <div className={styles.bottomPair}>
              <button
                type="button"
                className={`${glassClass} ${styles.widgetCompact}`}
                onClick={() => onSelectWidget("linus.syspulse")}
              >
                <div className={styles.compactHead}>
                  <Terminal size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>SysPulse</span>
                </div>
                <div className={styles.compactNum}>18.4%</div>
                <div className={styles.barTrack}>
                  <div className={styles.barFill} style={{ width: "26%" }} />
                </div>
                <div className={styles.compactSub}>CPU 负载 零联网</div>
              </button>

              <button
                type="button"
                className={`${glassClass} ${styles.widgetCompact}`}
                onClick={() => onSelectWidget("mika.token-meter")}
              >
                <div className={styles.compactHead}>
                  <span>Token 仪表</span>
                </div>
                <div className={styles.compactNum}>$4.82</div>
                <div className={styles.barTrack}>
                  <div className={styles.barFillAlt} style={{ width: "84%" }} />
                </div>
                <div className={styles.compactSub}>缓存命中 84.6%</div>
              </button>
            </div>
          </div>
        </div>

        {/* 底部悬浮 Liquid Glass 交互控制台（模仿 macOS Tahoe 控制条） */}
        <div className={styles.stageDockWrap}>
          <div className={`${styles.stageDock} ${isLightBackdrop ? styles.stageDockLight : ""}`}>
            <SegmentedControl
              label="切换桌面环境壁纸"
              options={WALLPAPER_OPTIONS}
              value={wallpaper}
              onValueChange={(next) => onWallpaperChange(next as WallpaperPreset)}
            />

            <div className={styles.dockDivider} />

            <div className={styles.dockSwitches}>
              <Switch
                checked={stealth}
                onCheckedChange={onStealthChange}
                label="隐蔽中性色"
              />
              <button
                type="button"
                className={`${styles.fadePill} ${dimmed ? styles.fadePillActive : ""}`}
                onClick={() => setDimmed((prev) => !prev)}
              >
                <EyeOff size={13} strokeWidth={1.75} aria-hidden="true" />
                <span>{dimmed ? "失焦淡化 30%" : "模拟失焦淡化"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
