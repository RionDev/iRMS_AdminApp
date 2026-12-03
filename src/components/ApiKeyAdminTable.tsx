import { BaseTable, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { useThemeStore } from "@common/stores/themeStore";
import { useMemo } from "react";
import { KEY_STATUS_LABEL, type ApiKeyAdminItem } from "../types/openapi";

const day = (iso: string | null, empty = "-") => (iso ? iso.slice(0, 10) : empty);

/** 전체 사용자 키 — 이름·주인·접두사·만든 날·만료일·마지막 사용·상태, 사용 중·만료 키는 폐기 버튼 */
export function ApiKeyAdminTable({ keys, onRevoke }: { keys: ApiKeyAdminItem[]; onRevoke: (k: ApiKeyAdminItem) => void }) {
  const { theme } = useThemeStore();
  const columns = useMemo<TableColumn<ApiKeyAdminItem>[]>(
    () => [
      { key: "name", label: "키 이름" },
      { key: "owner_name", label: "주인", render: (k) => k.owner_name },
      { key: "owner_id", label: "아이디" },
      { key: "key_prefix", label: "접두사", render: (k) => `${k.key_prefix}…` },
      { key: "created_at", label: "만든 날", render: (k) => day(k.created_at) },
      { key: "expires_at", label: "만료일", render: (k) => day(k.expires_at, "무기한") },
      { key: "last_used_at", label: "마지막 사용", render: (k) => day(k.last_used_at) },
      {
        key: "status",
        label: "상태",
        render: (k) => (
          <span style={{ color: k.status === "active" ? theme.colors.text : theme.colors.danger }}>{KEY_STATUS_LABEL[k.status]}</span>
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
    [onRevoke, theme],
  );
  return <BaseTable items={keys} columns={columns} rowKey={(k) => k.idx} />;
}
