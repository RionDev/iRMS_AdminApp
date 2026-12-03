import type { GuideConfig } from "@common/components/GuideTour";
import { AppCenterMessage } from "@common/components/AppCenterMessage";
import { AppLayout } from "@common/components/AppLayout";
import { TABLE_ROW_H, TABLE_THEAD_H } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { Drawer } from "@common/components/Drawer";
import { Modal } from "@common/components/Modal";
import { Pagination } from "@common/components/Pagination";
import { SearchBar } from "@common/components/SearchBar";
import { SearchInput } from "@common/components/SearchInput";
import { TableBlock } from "@common/components/TableBlock";
import { TableEmptyState } from "@common/components/TableEmptyState";
import { useAppAccess } from "@common/hooks/useAuth";
import { useFeatures } from "@common/hooks/useFeatures";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { ApiKeyAdminTable } from "../components/ApiKeyAdminTable";
import { EndpointForm } from "../components/EndpointForm";
import { EndpointTable } from "../components/EndpointTable";
import { AdminFeature, ADMIN_APP } from "../features";
import { useAdminNavItems } from "../navigation";
import { getEndpoints, getKeys, revokeKey, updateEndpoint } from "../services/openapiService";
import type { ApiKeyAdminItem, OpenapiEndpoint, UpdateEndpointRequest } from "../types/openapi";

type Tab = "endpoints" | "keys";

const TABS_H = 40;
const TABLEBLOCK_PAD_Y = 32;
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + TABS_H + LAYOUT.SEARCHBAR_H + LAYOUT.SEARCHBAR_MARGIN +
  TABLEBLOCK_PAD_Y + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

const GUIDE: GuideConfig = {
  id: "admin/apis",
  steps: [
    { target: "api-tabs", title: "API · 키", body: "공개 API(/openapi/v1)를 누가 쓸 수 있는지는 'API' 에서, 사용자들이 만든 키는 '키' 에서 봅니다." },
    { target: "api-endpoints", title: "API 켜기·권한·최대 건수", body: "표에 메서드와 전체 주소가 나옵니다. 줄을 누르면 켜고 끄기, 최소 등급, 허용 팀을 바꾸고, 검색에서는 최대 건수도 바꿉니다. 저장하면 다음 호출부터 바로 적용됩니다." },
    { target: "api-keys", title: "전체 키", body: "모든 사용자의 키입니다. 폐기하면 그 키로 바로 호출할 수 없고, 주인 목록에는 '관리자가 폐기' 로 남습니다." },
  ],
};

function errorText(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const detail = e.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }
  return "저장하지 못했습니다. 잠시 후 다시 시도하세요.";
}

/** 앱 관리 → API 관리 — 공개 API 엔드포인트 설정과 전체 사용자 키 (BE openapi-service) */
export function ApiManagePage() {
  useAppAccess(ADMIN_APP);
  const { can, loaded } = useFeatures(ADMIN_APP);
  const { theme } = useThemeStore();
  const sidebarItems = useAdminNavItems();
  const [tab, setTab] = useState<Tab>("endpoints");

  // ── 엔드포인트 ──
  const [endpoints, setEndpoints] = useState<OpenapiEndpoint[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<OpenapiEndpoint | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const loadEndpoints = useCallback(async () => {
    try {
      setEndpoints(await getEndpoints());
      setLoadError(null);
    } catch {
      setLoadError("API 목록을 불러오지 못했습니다.");
    }
  }, []);
  useEffect(() => {
    void loadEndpoints();
  }, [loadEndpoints]);

  const saveEndpoint = async (idx: number, body: UpdateEndpointRequest) => {
    setSaving(true);
    setSaveError(null);
    try {
      await updateEndpoint(idx, body);
      setEditing(null);
      await loadEndpoints();
    } catch (e) {
      setSaveError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  // ── 키 ──
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [revoking, setRevoking] = useState<ApiKeyAdminItem | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const pageSize = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H });
  const fetcher = useCallback(
    (cursor: string | undefined, snapshotIdx: number | undefined, size: number) => getKeys(q || undefined, cursor, snapshotIdx, size),
    [q],
  );
  const nav = usePagedNav<ApiKeyAdminItem>({ fetcher, size: pageSize, deps: [q] });

  const doRevoke = async () => {
    if (!revoking) return;
    setRevokeError(null);
    try {
      await revokeKey(revoking.idx);
      setRevoking(null);
      await nav.refresh();
    } catch (e) {
      setRevokeError(errorText(e));
    }
  };

  const tabStyle = (active: boolean) => ({
    padding: "8px 16px",
    border: "none",
    borderBottom: `2px solid ${active ? theme.colors.primary : "transparent"}`,
    background: "transparent",
    color: active ? theme.colors.text : theme.colors.textMuted,
    fontWeight: active ? 700 : 400,
    fontSize: theme.fontSize.base,
    fontFamily: theme.fontFamily,
    cursor: "pointer",
  });

  return (
    <AppLayout title="API 관리" appName="관리자 설정" sidebarItems={sidebarItems} version={__APP_VERSION__} contentMaxWidth="1700px" guide={GUIDE}>
      {!loaded ? (
        <AppCenterMessage>권한 확인 중...</AppCenterMessage>
      ) : !can(AdminFeature.OPENAPI_MANAGE) ? (
        <AppCenterMessage>API 관리 권한이 없습니다.</AppCenterMessage>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <div role="tablist" data-guide="api-tabs" style={{ display: "flex", height: `${TABS_H}px`, flexShrink: 0, borderBottom: `1px solid ${theme.colors.border}`, marginBottom: "12px" }}>
            <button type="button" role="tab" aria-selected={tab === "endpoints"} style={tabStyle(tab === "endpoints")} onClick={() => setTab("endpoints")}>
              API
            </button>
            <button type="button" role="tab" aria-selected={tab === "keys"} style={tabStyle(tab === "keys")} onClick={() => setTab("keys")}>
              키
            </button>
          </div>

          {tab === "endpoints" && (
            <TableBlock guide="api-endpoints">
              <EndpointTable endpoints={endpoints ?? []} onSelect={(e) => { setSaveError(null); setEditing(e); }} />
              {endpoints === null && !loadError && <TableEmptyState>로딩 중...</TableEmptyState>}
              {loadError && <TableEmptyState>{loadError}</TableEmptyState>}
            </TableBlock>
          )}

          {tab === "keys" && (
            <>
              <SearchBar onSearch={() => setQ(qInput.trim())} onReset={() => { setQInput(""); setQ(""); }}>
                <SearchInput
                  value={qInput}
                  placeholder="키 이름·주인 아이디·이름"
                  onChange={(e) => setQInput(e.target.value)}
                  style={{ flex: 1 }}
                />
              </SearchBar>
              <TableBlock guide="api-keys">
                <ApiKeyAdminTable keys={nav.items} onRevoke={(k) => { setRevokeError(null); setRevoking(k); }} />
                {nav.loading && nav.items.length === 0 && <TableEmptyState>로딩 중...</TableEmptyState>}
                {!nav.loading && nav.items.length === 0 && <TableEmptyState>키가 없습니다.</TableEmptyState>}
                <div style={{ marginTop: "auto" }}>
                  <Pagination
                    page={nav.page}
                    totalPages={nav.totalPages}
                    total={nav.total}
                    hasPrev={nav.hasPrev}
                    hasNext={nav.hasNext}
                    onPrev={nav.prev}
                    onNext={nav.next}
                    loading={nav.loading}
                  />
                </div>
              </TableBlock>
            </>
          )}
        </div>
      )}

      <Drawer isOpen={editing !== null} onClose={() => setEditing(null)} width="480px">
        {editing && (
          <div style={{ padding: "20px", color: theme.colors.text }}>
            <h3 style={{ margin: "0 0 16px", fontSize: theme.fontSize.lg }}>{editing.name}</h3>
            <EndpointForm endpoint={editing} onSubmit={saveEndpoint} submitting={saving} error={saveError} />
          </div>
        )}
      </Drawer>

      <Modal isOpen={revoking !== null} onClose={() => setRevoking(null)} title="키 폐기">
        {revoking && (
          <div>
            <p style={{ margin: "0 0 16px" }}>
              {revoking.owner_name}({revoking.owner_id}) 의 "{revoking.name}" 키를 폐기합니다. 이 키로 호출하는 프로그램이 바로 막힙니다. 되돌릴 수 없습니다.
            </p>
            {revokeError && <p style={{ margin: "0 0 12px", color: theme.colors.danger }}>{revokeError}</p>}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <Button type="button" variant="secondary" onClick={() => setRevoking(null)}>취소</Button>
              <Button type="button" onClick={() => void doRevoke()}>폐기</Button>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
