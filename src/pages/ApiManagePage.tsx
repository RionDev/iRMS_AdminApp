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
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { ApiKeyAdminTable } from "../components/ApiKeyAdminTable";
import { EndpointForm } from "../components/EndpointForm";
import { EndpointTable } from "../components/EndpointTable";
import { AdminFeature, ADMIN_APP } from "../features";
import { useAdminNavItems } from "../navigation";
import { getEndpoints, getKeys, revokeKey, setKeyUnlimited, updateEndpoint } from "../services/openapiService";
import type { ApiKeyAdminItem, OpenapiEndpoint, UpdateEndpointRequest } from "../types/openapi";

// 사용 로그는 echarts(약 600KB)를 쓰므로 탭을 열 때 따로 받는다
const UsageLogPanel = lazy(() => import("../components/UsageLogPanel"));

type Tab = "endpoints" | "keys" | "logs";

const TABS_H = 40;
const TABLEBLOCK_PAD_Y = 32;
/** 키 표 아래 무제한 안내 한 줄 */
const KEY_NOTE_H = 22;
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + TABS_H + LAYOUT.SEARCHBAR_H + LAYOUT.SEARCHBAR_MARGIN +
  TABLEBLOCK_PAD_Y + TABLE_THEAD_H + LAYOUT.PAGINATION_H + KEY_NOTE_H;

const GUIDE: GuideConfig = {
  id: "admin/apis@2",
  steps: [
    { target: "api-tabs", title: "API · 키 · 사용 로그", body: "공개 API(/openapi/v1)를 누가 쓸 수 있는지는 'API' 에서, 사용자들이 만든 키는 '키' 에서, 누가 언제 불렀는지는 '사용 로그' 에서 봅니다." },
    { target: "api-endpoints", title: "API 켜기·권한·최대 건수", body: "표에 메서드와 전체 주소가 나옵니다. 줄을 누르면 켜고 끄기, 최소 등급, 허용 팀을 바꾸고, 검색에서는 최대 건수도 바꿉니다. 저장하면 다음 호출부터 바로 적용됩니다." },
    { target: "api-keys", title: "전체 키 · 한도", body: "모든 사용자의 키와 한도(분당 · 하루), 오늘 쓴 횟수입니다. 하루 한도의 90%를 넘으면 퍼센트가 붙습니다. 폐기하면 그 키로 바로 호출할 수 없고, 주인 목록에는 '관리자가 폐기' 로 남습니다." },
    { target: "api-unlimited", title: "무제한", body: "켜면 그 키는 분당 · 하루 한도를 세지 않습니다. 호출은 사용 로그에 그대로 남습니다. 시스템 관리자만 켜고 끌 수 있고, 다른 관리자에게는 흐리게 보입니다." },
    { target: "api-usage-filter", title: "사용 로그 거르기", body: "기간, 키, 엔드포인트, 결과(성공 · 오류 · 한도 초과)로 거릅니다. 고르면 그래프와 호출 기록이 바로 바뀝니다." },
    { target: "api-usage-chart", title: "일별 호출", body: "날짜별 성공 · 오류 · 한도 초과 호출 수입니다. CSV 로 받을 수 있습니다. 일별 합계는 90일보다 오래 남습니다." },
    { target: "api-usage-logs", title: "호출 기록", body: "호출 하나하나(90일 보관)를 최신순 50줄씩 봅니다. 무제한 켜기 · 끄기, 폐기도 '설정' 줄로 남습니다. CSV 는 지금 거르기 그대로 최대 10,000줄입니다." },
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
  const canSetUnlimited = can(AdminFeature.OPENAPI_UNLIMITED);
  const canUsage = can(AdminFeature.OPENAPI_USAGE);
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

  const [togglingIdx, setTogglingIdx] = useState<number | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const toggleUnlimited = useCallback(
    async (k: ApiKeyAdminItem, on: boolean) => {
      if (!canSetUnlimited) return;
      setTogglingIdx(k.idx);
      setToggleError(null);
      try {
        await setKeyUnlimited(k.idx, on);
        await nav.refresh();
      } catch (e) {
        setToggleError(errorText(e));
      } finally {
        setTogglingIdx(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canSetUnlimited, nav.refresh],
  );
  const openRevoke = useCallback((k: ApiKeyAdminItem) => {
    setRevokeError(null);
    setRevoking(k);
  }, []);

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
            {canUsage && (
              <button type="button" role="tab" aria-selected={tab === "logs"} style={tabStyle(tab === "logs")} onClick={() => setTab("logs")}>
                사용 로그
              </button>
            )}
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
                <ApiKeyAdminTable
                  keys={nav.items}
                  onRevoke={openRevoke}
                  canSetUnlimited={canSetUnlimited}
                  onToggleUnlimited={(k, on) => void toggleUnlimited(k, on)}
                  togglingIdx={togglingIdx}
                />
                {toggleError && <p style={{ margin: "8px 0 0", fontSize: theme.fontSize.sm, color: theme.colors.danger }}>{toggleError}</p>}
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
                <p data-guide="api-unlimited" style={{ margin: "4px 0 0", fontSize: theme.fontSize.sm, color: theme.colors.textMuted }}>
                  {canSetUnlimited
                    ? "무제한 스위치를 켜면 그 키는 분당 · 하루 한도를 세지 않습니다(호출은 사용 로그에 그대로 남음). 켜고 끈 기록은 사용 로그의 호출 기록에 \"설정\" 줄로 남습니다."
                    : "무제한 스위치는 시스템 관리자만 바꿀 수 있습니다. 다른 관리자는 보기만 합니다."}
                </p>
              </TableBlock>
            </>
          )}

          {tab === "logs" && canUsage && (
            <Suspense fallback={<AppCenterMessage>불러오는 중...</AppCenterMessage>}>
              <UsageLogPanel endpoints={endpoints ?? []} />
            </Suspense>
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
