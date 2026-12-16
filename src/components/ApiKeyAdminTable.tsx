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

/** 칸이 많아 좌우 여백을 줄인다 (기본 20px) */
const tight = { padding: "0 10px" } as const;

interface ApiKeyAdminTableProps {
  keys: ApiKeyAdminItem[];
  onRevoke: (k: ApiKeyAdminItem) => void;
}

/** 전체 사용자 키 — 이름·주인·상태·한도(무제한이면 배지)·오늘 사용·만료일·마지막 사용, 사용 중·만료 키는 폐기 버튼.
 * 무제한은 키를 만들 때만 정하므로(프로필 → API 키 관리) 여기서는 보기만 한다 */
export function ApiKeyAdminTable({ keys, onRevoke }: ApiKeyAdminTableProps) {
  const { theme } = useThemeStore();
  const columns = useMemo<TableColumn<ApiKeyAdminItem>[]>(
    () => [
      {
        key: "name",
        label: "키 이름",
        cellStyle: { ...tight, maxWidth: "200px" },
        // 접두사는 따로 칸을 두지 않고 마우스를 올리면 보인다 (1440 화면에 칸이 다 들어가게)
        render: (k) => (
          <span title={`${k.name} · ${k.key_prefix}…`} style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>
            {k.name}
          </span>
        ),
      },
      {
        key: "owner",
        label: "주인",
        cellStyle: tight,
        render: (k) => (
          <span title={k.owner_name} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            {k.owner_id}
            {k.owner_role === Role.SYSTEM && <Badge tone="primary">{ROLE_LABEL[Role.SYSTEM]}</Badge>}
          </span>
        ),
      },
      {
        key: "status",
        label: "상태",
        cellStyle: tight,
        render: (k) => (
          <span style={{ color: k.status === "active" ? theme.colors.text : theme.colors.danger }}>{KEY_STATUS_LABEL[k.status]}</span>
        ),
      },
      {
        key: "limits",
        label: "한도",
        cellStyle: tight,
        render: (k) =>
          k.unlimited ? (
            <Badge tone="primary">무제한</Badge>
          ) : (
            <Badge tone="muted">{`분 ${num(k.limit_per_minute)} · 일 ${num(k.limit_per_day)}`}</Badge>
          ),
      },
      {
        key: "usage_today",
        label: "오늘 사용",
        cellStyle: tight,
        render: (k) => {
          const ratio = k.limit_per_day > 0 ? k.usage_today / k.limit_per_day : 0;
          return (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontVariantNumeric: "tabular-nums" }}>
              <span>{num(k.usage_today)}</span>
              {!k.unlimited && ratio >= NEAR_LIMIT && <Badge tone="warning">{`${Math.floor(ratio * 100)}%`}</Badge>}
            </span>
          );
        },
      },
      { key: "expires_at", label: "만료일", cellStyle: tight, render: (k) => day(k.expires_at, "무기한") },
      {
        key: "last_used_at",
        label: "마지막 사용",
        cellStyle: tight,
        render: (k) => (k.last_used_at ? <span title={k.last_used_at.slice(0, 19).replace("T", " ")}>{k.last_used_at.slice(5, 16).replace("T", " ")}</span> : "-"),
      },
      {
        key: "actions",
        label: "",
        cellStyle: tight,
        render: (k) =>
          k.status === "admin_revoked" ? null : (
            <Button type="button" variant="secondary" style={{ padding: "2px 10px", fontSize: theme.fontSize.sm }} onClick={() => onRevoke(k)}>
              폐기
            </Button>
          ),
      },
    ],
    [onRevoke, theme],
  );
  return <BaseTable items={keys} columns={columns} rowKey={(k) => k.idx} />;
}
