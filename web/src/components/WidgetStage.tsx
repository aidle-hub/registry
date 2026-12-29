import type { RegistryPlugin, WallpaperPreset } from "@/data/mockRegistry";
import styles from "./WidgetStage.module.css";

interface WidgetStageProps {
  kind: RegistryPlugin["previewKind"];
  wallpaper: WallpaperPreset;
  stealth: boolean;
  size?: "card" | "detail" | "today";
  formFactor?: string;
  dimensions?: string;
}

function MiniWidgetBody({
  kind,
  lightSurface,
  stealth,
}: {
  kind: RegistryPlugin["previewKind"];
  lightSurface: boolean;
  stealth: boolean;
}) {
  const widgetClass = [
    styles.miniWidget,
    lightSurface ? styles.widgetLight : styles.widgetDark,
    stealth ? styles.widgetStealth : "",
    kind === "countdown" || kind === "weather" ? styles.widgetCapsule : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (kind === "ashare") {
    return (
      <div className={widgetClass}>
        <div className={styles.sparkHeader}>
          <div>
            <div className={styles.rowTitle}>
              贵州茅台 <span className={styles.code}>600519</span>
            </div>
          </div>
          <svg className={styles.miniSpark} viewBox="0 0 88 26" aria-hidden="true">
            <path
              d="M2 22 L16 17 L30 19 L46 11 L62 13 L74 6 L86 4 L86 26 L2 26 Z"
              className={styles.sparkFill}
            />
            <path
              d="M2 22 L16 17 L30 19 L46 11 L62 13 L74 6 L86 4"
              fill="none"
              className={styles.sparkLine}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className={`${styles.delta} ${styles.deltaUp}`}>▲ +2.18%</span>
        </div>
        <div className={styles.row}>
          <span className={styles.rowTitle}>
            宁德时代 <span className={styles.code}>300750</span>
          </span>
          <span className={`${styles.delta} ${styles.deltaDown}`}>▼ -0.64%</span>
        </div>
        <div className={styles.row}>
          <span className={styles.rowTitle}>
            中芯国际 <span className={styles.code}>688981</span>
          </span>
          <span className={`${styles.delta} ${styles.deltaUp}`}>▲ +4.35%</span>
        </div>
      </div>
    );
  }

  if (kind === "countdown") {
    return (
      <div className={widgetClass}>
        <span className={styles.rowTitle}>专注倒计时</span>
        <span className={`${styles.monoMetric} ${styles.accentMetric}`}>00:24:18</span>
      </div>
    );
  }

  if (kind === "quickchat") {
    return (
      <div className={widgetClass}>
        <div className={styles.subLabel}>Rift 悬浮快问</div>
        <div className={styles.promptBox}>将这段查询改写为按日聚合</div>
        <div className={styles.rowMeta}>
          <span>Claude Sonnet</span>
          <span className={styles.code}>127.0.0.1:8787</span>
        </div>
      </div>
    );
  }

  if (kind === "syspulse") {
    return (
      <div className={widgetClass}>
        <div className={styles.row}>
          <span className={styles.rowTitle}>处理器负载</span>
          <span className={styles.monoMetric}>18.4%</span>
        </div>
        <div className={styles.meterTrack}>
          <div className={styles.meterFill} style={{ width: "26%" }} />
        </div>
        <div className={styles.row}>
          <span className={styles.rowTitle}>内存占用</span>
          <span className={styles.monoMetric}>14.2 / 32 GB</span>
        </div>
        <div className={styles.meterTrack}>
          <div className={styles.meterFillAlt} style={{ width: "44%" }} />
        </div>
      </div>
    );
  }

  if (kind === "token") {
    return (
      <div className={widgetClass}>
        <div className={styles.row}>
          <span className={styles.rowTitle}>今日估算花费</span>
          <span className={`${styles.monoMetric} ${styles.accentMetric}`}>$4.82</span>
        </div>
        <div className={styles.row}>
          <span className={styles.subLabel}>缓存命中率</span>
          <span className={styles.monoMetric}>84.6%</span>
        </div>
        <div className={styles.meterTrack}>
          <div className={styles.meterFillAlt} style={{ width: "85%" }} />
        </div>
      </div>
    );
  }

  return (
    <div className={widgetClass}>
      <span className={styles.rowTitle}>上海 多云</span>
      <span className={styles.monoMetric}>14°C</span>
    </div>
  );
}

export function WidgetStage({
  kind,
  wallpaper,
  stealth,
  size = "card",
  formFactor,
  dimensions,
}: WidgetStageProps) {
  const lightSurface = wallpaper === "dawn" || wallpaper === "sheet";

  return (
    <div
      className={[
        styles.stage,
        size === "detail"
          ? styles.stageDetail
          : size === "today"
            ? styles.stageToday
            : styles.stageCard,
      ].join(" ")}
      data-scene={wallpaper}
      data-stealth={stealth ? "true" : "false"}
    >
      {wallpaper === "ide" && (
        <div className={styles.miniCodeBg} aria-hidden="true">
          <div>fn verify_ed25519(pkg: &amp;Pkg) -&gt; Result&lt;()&gt;</div>
          <div>let digest = sha256(&amp;manifest);</div>
          <div>keyring.check_signature(&amp;digest)?;</div>
        </div>
      )}

      {wallpaper === "sheet" && (
        <div className={styles.miniSheetBg} aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className={styles.miniSheetCell} />
          ))}
        </div>
      )}

      {(formFactor || dimensions) && (
        <div className={styles.stageTopBar}>
          {formFactor ? (
            <span className={lightSurface ? styles.stageTagLight : styles.stageTagDark}>
              {formFactor}
            </span>
          ) : (
            <span />
          )}
          {dimensions ? (
            <span
              className={`${lightSurface ? styles.stageTagLight : styles.stageTagDark} ${styles.code}`}
            >
              {dimensions}
            </span>
          ) : null}
        </div>
      )}

      <div className={styles.widgetStack}>
        <MiniWidgetBody kind={kind} lightSurface={lightSurface} stealth={stealth} />
      </div>
    </div>
  );
}
