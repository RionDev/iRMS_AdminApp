import { BaseTable, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { useThemeStore } from "@common/stores/themeStore";
import { ROLE_LABEL, Role } from "@common/types/constants";
import { useMemo } from "react";
import { KEY_STATUS_LABEL, type ApiKeyAdminItem } from "../types/openapi";
import { Badge } from "./Badge";

const day = (iso: string | null, empty = "-") => (iso ? iso.slice(0, 10) : empty);
const num = (n: number) => n.toLocaleString("ko-KR");
/** 오늘 사용이 하루 한도의 이 비율을 넘으면 퍼센트를 붙인다 */
const NEAR_LIMIT = 0.9;

export const UNLIMITED_LOCKED_TIP = "시스템 관리자만 바꿀 수 있습니다";

interface ApiKeyAdminTableProps {
  keys: ApiKeyAdminItem[];
  onRevoke: (k: ApiKeyAdminItem) => void;
  /** 무제한 스위치를 바꿀 수 있는지 (기능 openapi_unlimited) — 없으면 흐리게 · 툴팁 */
  canSetUnlimited: boolean;
  onToggleUnlimited: (k: ApiKeyAdminItem, on: boolean) => void;
  /** 바꾸는 중인 키 idx — 그 스위치만 잠근다 */
  togglingIdx?: number | null;
}

/** 무제한 켜기 · 끄기 스위치. 못 바꾸면 흐리게, 감싼 span 의 title 로 이유를 보여 준다 (disabled 버튼은 툴팁이 안 뜨는 브라우저가 있다) */
function UnlimitedSwitch({ on, enabled, busy, label, onChange }: { on: boolean; enabled: boolean; busy: boolean; label: string; onChange: (on: boolean) => void }) {
  const { theme } = useThemeStore();
  return (
    <span title={enabled ? undefined : UNLIMITED_LOCKED_TIP} style={{ display: "inline-flex", opacity: enabled ? 1 : 0.45, cursor: enabled ? undefined : "not-allowed" }}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={!enabled || busy}
        onClick={(e) => {
          e.stopPropagation();
          onChange(!on);
        }}
        style={{
          position: "relative",
          width: "40px",
          height: "22px",
          borderRadius: "11px",
          border: "none",
          padding: 0,
          background: on ? theme.colors.primary : theme.colors.borderStrong,
          cursor: enabled && !busy ? "pointer" : "not-allowed",
          pointerEvents: enabled ? undefined : "none",
          transition: "background .15s",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: "3px",
            left: on ? "21px" : "3px",
            width: "16px",
            height: "16px",
            borderRadius: "50%",
            background: theme.colors.primaryText,
            transition: "left .15s",
          }}
        />
      </button>
    </span>
  );
}

/** 전체 사용자 키 — 이름·주인·접두사·상태·한도·오늘 사용·만료일·마지막 사용·무제한, 사용 중·만료 키는 폐기 버튼 */
export function ApiKeyAdminTable({ keys, onRevoke, canSetUnlimited, onToggleUnlimited, togglingIdx = null }: ApiKeyAdminTableProps) {
  const { theme } = useThemeStore();
  const columns = useMemo<TableColumn<ApiKeyAdminItem>[]>(
    () => [
      { key: "name", label: "키 이름" },
      { key: "key_prefix", label: "접두사", render: (k) => `${k.key_prefix}…` },
      { key: "owner_name", label: "주인", render: (k) => k.owner_name },
      {
        key: "owner_id",
        label: "아이디",
        render: (k) =>
          k.owner_role === Role.SYSTEM ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              {k.owner_id}
              <Badge tone="primary">{ROLE_LABEL[Role.SYSTEM]}</Badge>
            </span>
          ) : (
            k.owner_id
          ),
      },
      {
        key: "status",
        label: "상태",
        render: (k) => (
          <span style={{ color: k.status === "active" ? theme.colors.text : theme.colors.danger }}>{KEY_STATUS_LABEL[k.status]}</span>
        ),
      },
      {
        key: "limits",
        label: "한도",
        render: (k) =>
          k.unlimited ? (
            <Badge tone="primary">무제한</Badge>
          ) : (
            <Badge tone="muted">{`분 ${num(k.limits.per_minute)} · 일 ${num(k.limits.per_day)}`}</Badge>
          ),
      },
      {
        key: "usage_today",
        label: "오늘 사용",
        render: (k) => {
          const ratio = k.limits.per_day > 0 ? k.usage_today / k.limits.per_day : 0;
          return (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
              <span>{num(k.usage_today)}</span>
              {!k.unlimited && ratio >= NEAR_LIMIT && <Badge tone="warning">{`${Math.floor(ratio * 100)}%`}</Badge>}
            </span>
          );
        },
      },
      { key: "expires_at", label: "만료일", render: (k) => day(k.expires_at, "무기한") },
      { key: "last_used_at", label: "마지막 사용", render: (k) => (k.last_used_at ? k.last_used_at.slice(0, 16).replace("T", " ") : "-") },
      {
        key: "unlimited",
        label: "무제한",
        render: (k) =>
          k.status === "admin_revoked" ? (
            "—"
          ) : (
            <UnlimitedSwitch
              on={k.unlimited}
              enabled={canSetUnlimited}
              busy={togglingIdx === k.idx}
              label={`${k.name} 무제한`}
              onChange={(on) => onToggleUnlimited(k, on)}
            />
          ),
      },
      {
        key: "actions",
        label: "",
        render: (k) =>
          k.status === "admin_revoked" ? null : (
            <Button type="button" variant="secondary" style={{ padding: "2px 10px", fontSize: theme.fontSize.sm }} onClick={() => onRevoke(k)}>
              폐기
            </Button>
          ),
      },
    ],
    [onRevoke, onToggleUnlimited, canSetUnlimited, togglingIdx, theme],
  );
  return <BaseTable items={keys} columns={columns} rowKey={(k) => k.idx} />;
}
