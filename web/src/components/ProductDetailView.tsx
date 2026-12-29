import { useState } from "react";
import { ArrowUpRight, CheckCircle2, Globe, Lock, ShieldCheck } from "lucide-react";
import { Accordion } from "@/components/arc/accordion/accordion";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Badge } from "@/components/arc/badge/badge";
import { Breadcrumb } from "@/components/arc/breadcrumb/breadcrumb";
import { Button } from "@/components/arc/button/button";
import { CodeBlock } from "@/components/arc/code-block/code-block";
import { CopyButton } from "@/components/arc/copy-button/copy-button";
import SegmentedControl from "@/components/arc/segmented-control/segmented-control";
import { Switch } from "@/components/arc/switch/switch";
import {
  CATEGORY_LABELS,
  REGISTRY_META,
  WALLPAPER_OPTIONS,
  formatKiB,
  getNetworkSummary,
  isZeroNetwork,
  type CategoryKey,
  type RegistryPlugin,
  type WallpaperPreset,
} from "@/data/mockRegistry";
import { WidgetAppIcon } from "./WidgetIcons";
import { WidgetStage } from "./WidgetStage";
import styles from "./ProductDetailView.module.css";

interface ProductDetailViewProps {
  plugin: RegistryPlugin;
  stealth: boolean;
  onStealthChange: (next: boolean) => void;
  onBack: () => void;
  onSelectCategory: (cat: CategoryKey) => void;
  onInstall: (plugin: RegistryPlugin) => void;
}

export function ProductDetailView({
  plugin,
  stealth,
  onStealthChange,
  onBack,
  onSelectCategory,
  onInstall,
}: ProductDetailViewProps) {
  const [wallpaper, setWallpaper] = useState<WallpaperPreset>(plugin.defaultWallpaper);
  const latest = plugin.versions[0];
  const primaryCategory = plugin.category[0];
  const shareUrl = `https://aidle-hub.github.io/registry/#/plugin/${plugin.id}`;
  const zeroNet = isZeroNetwork(plugin);

  const manifestPreview = JSON.stringify(
    {
      id: plugin.id,
      version: plugin.latest,
      source: {
        repo: plugin.repo,
        commit: latest.sourceCommit,
      },
      verification: {
        keyId: REGISTRY_META.keyId,
        sha256: latest.sha256,
        minAidleVersion: latest.minAidleVersion,
      },
    },
    null,
    2,
  );

  const trustLabel = plugin.official
    ? "官方审核"
    : plugin.verified
      ? "认证作者"
      : "社区审核";

  const trustTone = plugin.official ? "success" : plugin.verified ? "info" : "neutral";

  return (
    <article className={styles.page}>
      <Breadcrumb
        ariaLabel="组件导航路径"
        items={[
          { label: "今日精选", onClick: onBack },
          {
            label: CATEGORY_LABELS[primaryCategory],
            onClick: () => onSelectCategory(primaryCategory),
          },
          { label: plugin.name },
        ]}
      />

      {/* Apple App Store Header Lockup with 76px macOS Squircle Icon */}
      <header className={styles.lockup}>
        <div className={styles.lockupLeft}>
          <WidgetAppIcon kind={plugin.previewKind} size={76} />
          <div className={styles.lockupLead}>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>{plugin.name}</h1>
              <Badge tone={trustTone} pill>
                {trustLabel}
              </Badge>
              <Badge tone="neutral" pill className={styles.mono}>
                v{plugin.latest}
              </Badge>
            </div>
            <p className={styles.subtitle}>{plugin.subtitle}</p>
            <div className={styles.authorRow}>
              <Avatar name={plugin.author.name} size="sm" />
              <span className={styles.authorName}>{plugin.author.name}</span>
              <span className={styles.idTag}>{plugin.id}</span>
            </div>
          </div>
        </div>

        <div className={styles.lockupActions}>
          <Button type="button" onClick={() => onInstall(plugin)}>
            在 Aidle 中安装
          </Button>
          <CopyButton value={shareUrl} label="复制分享链接" variant="outline" />
          <a
            href={plugin.repo}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.repoLink}
          >
            <span>查看锁定源码</span>
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </header>

      {/* Apple App Store 6-Column Horizontal Metadata Strip */}
      <section className={styles.metricsStrip} aria-label="组件基础指标">
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>信任状态</span>
          <span className={styles.metricValue}>{trustLabel}</span>
          <span className={styles.metricSub}>人工源码审计</span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>网络权限</span>
          <span className={styles.metricValue}>{getNetworkSummary(plugin)}</span>
          <span className={styles.metricSub}>{zeroNet ? "纯本地安全" : "白名单受控"}</span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>桌面形态</span>
          <span className={styles.metricValue}>{plugin.formFactor}</span>
          <span className={`${styles.metricSub} ${styles.mono}`}>{plugin.dimensions}</span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>安装热度</span>
          <span className={`${styles.metricValue} ${styles.mono}`}>
            {plugin.installCount.toLocaleString()}
          </span>
          <span className={styles.metricSub}>示例统计</span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>包体体积</span>
          <span className={`${styles.metricValue} ${styles.mono}`}>
            {formatKiB(latest.sizeBytes)}
          </span>
          <span className={styles.metricSub}>{plugin.license}</span>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>最低宿主</span>
          <span className={`${styles.metricValue} ${styles.mono}`}>
            {latest.minAidleVersion}+
          </span>
          <span className={styles.metricSub}>Aidle 客户端</span>
        </div>
      </section>

      {/* 4-Scene Interactive Liquid Glass Studio */}
      <section className={styles.previewSection} aria-labelledby="live-preview-heading">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="live-preview-heading" className={styles.sectionTitle}>
              实景桌面质感预览
            </h2>
            <p className={styles.sectionDesc}>
              在暗夜极光、晨曦暖阳、代码工位与表格办公场景下实时检验液态玻璃对比度
            </p>
          </div>
          <div className={styles.stageControls}>
            <SegmentedControl
              label="切换模拟桌面场景"
              options={WALLPAPER_OPTIONS}
              value={wallpaper}
              onValueChange={(next) => setWallpaper(next as WallpaperPreset)}
            />
            <Switch
              checked={stealth}
              onCheckedChange={onStealthChange}
              label="隐蔽中性色"
            />
          </div>
        </div>
        <div className={styles.stageFrame}>
          <WidgetStage
            kind={plugin.previewKind}
            wallpaper={wallpaper}
            stealth={stealth}
            size="detail"
            formFactor={plugin.formFactor}
            dimensions={plugin.dimensions}
          />
        </div>
      </section>

      {/* Editorial Body + Apple App Privacy / Tauri v2 Capabilities */}
      <div className={styles.contentGrid}>
        <div className={styles.mainColumn}>
          <section className={styles.glassPanel} aria-labelledby="overview-heading">
            <h2 id="overview-heading" className={styles.sectionTitle}>
              功能介绍与桌面体验
            </h2>
            <p className={styles.leadParagraph}>{plugin.description}</p>
            <div className={styles.readmeList}>
              {plugin.readme.map((paragraph, idx) => (
                <p key={idx} className={styles.bodyParagraph}>
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          <section className={styles.glassPanel} aria-labelledby="versions-heading">
            <h2 id="versions-heading" className={styles.sectionTitle}>
              版本历史与确定性构建
            </h2>
            <Accordion
              defaultOpen={0}
              items={plugin.versions.map((ver, index) => ({
                title: `v${ver.version} (${ver.publishedAt}${index === 0 ? "，当前最新" : ""})`,
                content: (
                  <div className={styles.versionContent}>
                    <p className={styles.bodyParagraph}>{ver.changelog}</p>
                    <div className={styles.versionMetaRow}>
                      <span className={styles.mono}>体积 {formatKiB(ver.sizeBytes)}</span>
                      <span className={styles.mono}>
                        Commit {ver.sourceCommit.slice(0, 12)}
                      </span>
                      <CopyButton value={ver.sourceCommit} label="复制 Commit" variant="plain" />
                    </div>
                  </div>
                ),
              }))}
            />
          </section>
        </div>

        <aside className={styles.sideColumn}>
          <section className={styles.glassPanel} aria-labelledby="capabilities-heading">
            <div className={styles.sidePanelHead}>
              <h2 id="capabilities-heading" className={styles.sidePanelTitle}>
                能力与隐私声明
              </h2>
              <Badge tone={zeroNet ? "success" : "warning"} pill>
                {zeroNet ? "零联网" : "含联网能力"}
              </Badge>
            </div>

            <div className={styles.capRows}>
              <div className={styles.capRow}>
                <div className={styles.capLead}>
                  <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>宿主数据通道</span>
                </div>
                <div className={styles.capVal}>
                  {plugin.permissions.data && plugin.permissions.data.length > 0
                    ? plugin.permissions.data.join("、")
                    : "无"}
                </div>
              </div>

              <div className={styles.capRow}>
                <div className={styles.capLead}>
                  <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>网络白名单</span>
                </div>
                <div className={`${styles.capVal} ${styles.mono}`}>
                  {plugin.permissions.network && plugin.permissions.network.length > 0
                    ? plugin.permissions.network.join("、")
                    : "无外部网络访问"}
                </div>
              </div>

              <div className={styles.capRow}>
                <div className={styles.capLead}>
                  <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>系统与交互</span>
                </div>
                <div className={styles.capVal}>
                  {[
                    plugin.permissions.storage ? "本地存储" : null,
                    plugin.permissions.notify ? "静默提醒" : null,
                    plugin.permissions.hotkey ? "全局快捷键" : null,
                    plugin.permissions.clipboardWrite ? "写入剪贴板" : null,
                  ]
                    .filter(Boolean)
                    .join("、") || "纯静态展示"}
                </div>
              </div>
            </div>

            <p className={styles.permissionNote}>{plugin.permissionNotes}</p>
          </section>

          <section className={styles.glassPanel} aria-labelledby="audit-heading">
            <div className={styles.sidePanelHead}>
              <h2 id="audit-heading" className={styles.sidePanelTitle}>
                可验证构建凭证
              </h2>
              <span className={styles.verifiedInline}>
                <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
                Ed25519
              </span>
            </div>
            <CodeBlock
              code={manifestPreview}
              filename="verification.json"
              language="json"
              maxLines={14}
            />
          </section>
        </aside>
      </div>
    </article>
  );
}
