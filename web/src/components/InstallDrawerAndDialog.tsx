import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/arc/badge/badge";
import { Button } from "@/components/arc/button/button";
import { CopyButton } from "@/components/arc/copy-button/copy-button";
import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { Drawer, DrawerContent, useDrawerItem } from "@/components/arc/drawer/drawer";
import { HoldToConfirm } from "@/components/arc/hold-to-confirm/hold-to-confirm";
import {
  formatKiB,
  getNetworkSummary,
  hasSensitivePermissions,
  isZeroNetwork,
  type RegistryPlugin,
} from "@/data/mockRegistry";
import { WidgetStage } from "./WidgetStage";
import styles from "./InstallDrawerAndDialog.module.css";

interface SecurityPreviewDrawerProps {
  plugin: RegistryPlugin | null;
  stealth: boolean;
  onClose: () => void;
  onOpenFullDetail: (plugin: RegistryPlugin) => void;
  onProceedInstall: (plugin: RegistryPlugin) => void;
}

export function SecurityPreviewDrawer({
  plugin,
  stealth,
  onClose,
  onOpenFullDetail,
  onProceedInstall,
}: SecurityPreviewDrawerProps) {
  const active = useDrawerItem(plugin);
  const latest = active?.versions[0];
  const zeroNet = active ? isZeroNetwork(active) : true;
  const shareUrl = active ? `https://aidle-hub.github.io/registry/#/plugin/${active.id}` : "";

  return (
    <Drawer open={Boolean(plugin)} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent
        side="right"
        title={active ? active.name : "组件安全预览"}
        description={active ? `${active.id}，v${active.latest}` : undefined}
      >
        {active && latest ? (
          <div className={styles.drawerBody}>
            <div className={styles.urlRow}>
              <span className={styles.urlText}>{shareUrl}</span>
              <CopyButton value={shareUrl} label="复制链接" variant="plain" />
            </div>

            <div className={styles.previewWrap}>
              <WidgetStage
                kind={active.previewKind}
                wallpaper={active.defaultWallpaper}
                stealth={stealth}
                size="card"
                formFactor={active.formFactor}
                dimensions={active.dimensions}
              />
            </div>

            <p className={styles.desc}>{active.description}</p>

            <div className={styles.infoGroup}>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>安全审核</span>
                <Badge tone={active.official ? "success" : "info"} pill>
                  {active.official ? "官方审核" : active.verified ? "认证作者" : "社区审核"}
                </Badge>
              </div>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>网络权限</span>
                <Badge tone={zeroNet ? "success" : "warning"} pill>
                  {getNetworkSummary(active)}
                </Badge>
              </div>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>包体大小</span>
                <span className={styles.mono}>{formatKiB(latest.sizeBytes)}</span>
              </div>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>锁定提交</span>
                <span className={styles.mono}>{latest.sourceCommit.slice(0, 14)}</span>
              </div>
            </div>

            <p className={styles.note}>{active.permissionNotes}</p>

            <div className={styles.drawerActions}>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  onClose();
                  onOpenFullDetail(active);
                }}
              >
                查看完整产品页
              </Button>
              <Button type="button" onClick={() => onProceedInstall(active)}>
                前往验签安装
              </Button>
            </div>
          </div>
        ) : null}
      </DrawerContent>
    </Drawer>
  );
}

interface InstallHandoffDialogProps {
  plugin: RegistryPlugin | null;
  onClose: () => void;
}

export function InstallHandoffDialog({ plugin, onClose }: InstallHandoffDialogProps) {
  const [launchedForId, setLaunchedForId] = useState<string | null>(null);
  const latest = plugin?.versions[0];
  const deepLink = plugin
    ? `aidle://install?id=${encodeURIComponent(plugin.id)}&version=${encodeURIComponent(plugin.latest)}`
    : "";
  const needsHold = plugin ? hasSensitivePermissions(plugin) : false;
  const launched = Boolean(plugin && launchedForId === plugin.id);

  function triggerHandoff() {
    if (!plugin) return;
    setLaunchedForId(plugin.id);
  }

  return (
    <Dialog
      open={Boolean(plugin)}
      onOpenChange={(open) => {
        if (!open) {
          setLaunchedForId(null);
          onClose();
        }
      }}
    >
      <DialogContent
        title={plugin ? `安装 ${plugin.name}` : "安装组件"}
        description="协议链接仅会在本地客户端打开安全预览，绝不静默安装"
      >
        {plugin && latest ? (
          <div className={styles.dialogBody}>
            <div className={styles.urlRow}>
              <span className={styles.urlText}>{deepLink}</span>
              <CopyButton value={deepLink} label="复制深链" variant="plain" />
            </div>

            <div className={styles.checklist}>
              <div className={styles.checkItem}>
                <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>客户端本地校验 Ed25519 平台签名与逐文件 SHA-256 哈希</span>
              </div>
              <div className={styles.checkItem}>
                <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {isZeroNetwork(plugin)
                    ? "该组件为零联网纯本地组件，不访问外部网络"
                    : `该组件申请网络或系统交互权限，客户端会再次展示权限清单供你确认`}
                </span>
              </div>
            </div>

            <div className={styles.dialogFooter}>
              <Button type="button" variant="secondary" onClick={onClose}>
                取消
              </Button>
              {needsHold ? (
                <HoldToConfirm
                  label="长按唤起 Aidle 安装"
                  confirmedLabel="已模拟发送深链"
                  confirmed={launched}
                  tone="accent"
                  duration={900}
                  onConfirm={triggerHandoff}
                />
              ) : (
                <Button type="button" onClick={triggerHandoff}>
                  {launched ? "已模拟发送深链" : "唤起 Aidle 安装"}
                </Button>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
