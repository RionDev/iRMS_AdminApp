import type { GuideConfig } from "@common/components/GuideTour";
import { AppCenterMessage } from "@common/components/AppCenterMessage";
import { AppLayout } from "@common/components/AppLayout";
import { TABLE_ROW_H, TABLE_THEAD_H, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { ConfirmModal } from "@common/components/ConfirmModal";
import { PagedTable, staticNav } from "@common/components/PagedTable";
import { SearchInput } from "@common/components/SearchInput";
import { Chip, StatusBadge } from "@common/components/StatusBadge";
import { useAppAccess } from "@common/hooks/useAuth";
import { useFeatures } from "@common/hooks/useFeatures";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import { ROLE_LABEL, Role, TEAM_LABEL } from "@common/types/constants";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { ApiTabs, API_TABS_H, type ApiTab } from "../components/ApiTabs";
import { EndpointDialog } from "../components/EndpointDialog";
import { KeyScopeDialog } from "../components/KeyScopeDialog";
import { fmtTime, LockMark, MONO, None, StripRow } from "../components/ui";
import { minRoleLabel } from "../constants/minRole";
import { AdminFeature, ADMIN_APP } from "../features";
import { useAdminNavItems } from "../navigation";
import { getEndpoints, getKeys, revokeKey } from "../services/openapiService";
import { KEY_STATUS_LABEL, type ApiKeyAdminItem, type OpenapiEndpoint } from "../types/openapi";

// 사용 로그는 echarts(약 600KB)를 쓰므로 탭을 열 때 따로 받는다
const UsageLogPanel = lazy(() => import("../components/UsageLogPanel"));

/** 키 탭 — 카드 안 탭 · 검색 줄 · 무제한 안내 띠 · 표 머리 · 쪽 넘김 */
const KEYS_OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + LAYOUT.TABLE_BLOCK_BORDER_Y + API_TABS_H +
  LAYOUT.SEARCHBAR_H + LAYOUT.FILTER_ROW_H + TABLE_THEAD_H + LAYOUT.PAGINATION_H;
/** 오늘 사용이 하루 한도의 이 비율을 넘으면 퍼센트를 붙인다 */
const NEAR_LIMIT = 0.9;
const num = (n: number) => n.toLocaleString("ko-KR");

const GUIDE: GuideConfig = {
  id: "admin/apis@5",
  steps: [
    { target: "api-tabs", title: "API · 키 · 사용 로그", body: "공개 API(/openapi/v1)를 누가 쓸 수 있는지는 'API' 에서, 사용자들이 만든 키는 '키' 에서, 누가 언제 불렀는지는 '사용 로그' 에서 봅니다." },
    { target: "api-card", title: "API 켜기 · 권한 · 최대 건수", body: "줄을 누르면 설정 창에서 켜고 끄기, 최소 등급, 허용 팀, 검색 최대 건수를 고칩니다. 저장하면 다음 호출부터 바로 적용됩니다. '키' 탭에서는 줄을 누르면 그 키로 쓸 수 있는 API 를 바꿉니다." },
  ],
};

const STATUS_TONE = { active: "success", expired: "muted", admin_revoked: "danger" } as const;

/** 앱 관리 → API 관리 — 공개 API 설정 · 전체 키 · 사용 로그 (BE openapi-service) */
export function ApiManagePage() {
  useAppAccess(ADMIN_APP);
  const { can, loaded } = useFeatures(ADMIN_APP);
  const { theme } = useThemeStore();
  const c = theme.colors;
  const canUsage = can(AdminFeature.OPENAPI_USAGE);
  const sidebarItems = useAdminNavItems();
  const [tab, setTab] = useState<ApiTab>("endpoints");

  // ── API ──
  const [endpoints, setEndpoints] = useState<OpenapiEndpoint[] | null>(null);
  const [epLoading, setEpLoading] = useState(true);
  const [epError, setEpError] = useState<string | null>(null);
  const [editing, setEditing] = useState<OpenapiEndpoint | null>(null);
  const loadEndpoints = useCallback(async () => {
    setEpLoading(true);
    try {
      setEndpoints(await getEndpoints());
      setEpError(null);
    } catch {
      setEpError("API 목록을 불러오지 못했습니다.");
    } finally {
      setEpLoading(false);
    }
  }, []);
  useEffect(() => { void loadEndpoints(); }, [loadEndpoints]);

  // ── 키 ──
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [revoking, setRevoking] = useState<ApiKeyAdminItem | null>(null);
  const [scoping, setScoping] = useState<ApiKeyAdminItem | null>(null);
  const pageSize = useFixedPageSize({ overhead: KEYS_OVERHEAD, rowHeight: TABLE_ROW_H });
  const fetcher = useCallback(
    (cursor: string | undefined, snapshotIdx: number | undefined, size: number) => getKeys(q || undefined, cursor, snapshotIdx, size),
    [q],
  );
  const keyNav = usePagedNav<ApiKeyAdminItem>({ fetcher, size: pageSize, deps: [q] });

  const tabs = (
    <ApiTabs tab={tab} onChange={setTab} showLogs={canUsage} counts={{ endpoints: endpoints?.length, keys: keyNav.total ?? undefined }} />
  );

  const epColumns = useMemo<TableColumn<OpenapiEndpoint>[]>(() => [
    { key: "name", label: "이름", width: "140px", render: (e) => <b style={{ fontWeight: 500 }}>{e.name}</b> },
    { key: "method", label: "메서드", width: "88px", render: (e) => <Chip>{e.method}</Chip> },
    {
      key: "path",
      label: "주소",
      render: (e) => (
        <span style={{ fontFamily: MONO, fontSize: theme.fontSize.sm }}>
          <span style={{ color: c.textMuted }}>{window.location.origin}</span>{e.path}
        </span>
      ),
    },
    { key: "min_role", label: "최소 등급", width: "100px", render: (e) => minRoleLabel(e.min_role) },
    { key: "team", label: "허용 팀", width: "80px", render: (e) => (e.team ? TEAM_LABEL[e.team] : "전체") },
    { key: "max_results", label: "검색 최대 건수", width: "116px", align: "right", render: (e) => (e.max_results === null ? <None /> : <span style={{ fontVariantNumeric: "tabular-nums" }}>{num(e.max_results)}</span>) },
    { key: "is_active", label: "상태", width: "92px", render: (e) => (e.is_active ? <StatusBadge tone="success">켜짐</StatusBadge> : <StatusBadge tone="muted">꺼짐</StatusBadge>) },
  ], [theme, c.textMuted]);

  const keyColumns = useMemo<TableColumn<ApiKeyAdminItem>[]>(() => [
    { key: "name", label: "키 이름", render: (k) => <span title={`${k.name} · ${k.key_prefix}…`}>{k.name}</span> },
    {
      key: "owner",
      label: "주인",
      width: "230px",
      render: (k) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", minWidth: 0, maxWidth: "100%", overflow: "hidden" }} title={`${k.owner_name} (${k.owner_id})`}>
          {k.owner_name}
          <span style={{ color: c.textMuted, fontFamily: MONO, fontSize: theme.fontSize.sm }}>{k.owner_id}</span>
          {k.owner_role === Role.SYSTEM && <Chip>{ROLE_LABEL[Role.SYSTEM]}</Chip>}
        </span>
      ),
    },
    { key: "status", label: "상태", width: "120px", render: (k) => <StatusBadge tone={STATUS_TONE[k.status]}>{KEY_STATUS_LABEL[k.status]}</StatusBadge> },
    {
      // 키를 만들 때 고른 범위 — 줄을 누르면 바꾸기 창(KeyScopeDialog)
      key: "endpoints",
      label: "쓸 수 있는 API",
      render: (k) => {
        const text = k.endpoints_all ? "전체" : k.endpoints.length ? k.endpoints.join(" · ") : null;
        return text ? <span title={k.endpoints.join(", ")}>{text}</span> : <span style={{ color: c.textMuted }}>없음</span>;
      },
    },
    {
      key: "limits",
      label: "한도",
      width: "140px",
      render: (k) => (k.unlimited ? <StatusBadge tone="info">무제한</StatusBadge> : <Chip>{`분 ${num(k.limit_per_minute)} · 일 ${num(k.limit_per_day)}`}</Chip>),
    },
    {
      key: "usage_today",
      label: "오늘 사용",
      width: "90px",
      align: "right",
      render: (k) => {
        const ratio = k.limit_per_day > 0 ? k.usage_today / k.limit_per_day : 0;
        const near = !k.unlimited && ratio >= NEAR_LIMIT;
        return (
          <span style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }} title={near ? "하루 한도의 90% 를 넘었습니다" : undefined}>
            {near && <span style={{ color: c.warning, fontSize: theme.fontSize.xs, fontWeight: 600, marginRight: "4px" }}>{`${Math.floor(ratio * 100)}%`}</span>}
            {num(k.usage_today)}
          </span>
        );
      },
    },
    { key: "expires_at", label: "만료일", width: "100px", muted: true, render: (k) => (k.expires_at ? k.expires_at.slice(0, 10) : "무기한") },
    { key: "last_used_at", label: "마지막 사용", width: "140px", muted: true, render: (k) => fmtTime(k.last_used_at) ?? <None /> },
    {
      key: "actions",
      label: "",
      width: "84px",
      align: "right",
      render: (k) =>
        k.status === "admin_revoked" ? null : (
          <Button variant="danger" size="sm" onClick={(e) => { e.stopPropagation(); setRevoking(k); }}>폐기</Button>
        ),
    },
  ], [theme, c.textMuted, c.warning]);

  return (
    <AppLayout
      title="API 관리"
      description="공개 API(/openapi/v1)를 누가 쓸 수 있는지, 사용자들이 만든 키, 누가 언제 불렀는지 봅니다."
      appName="관리자 설정"
      sidebarItems={sidebarItems}
      version={__APP_VERSION__}
      contentMaxWidth="none"
      guide={GUIDE}
    >
      {!loaded ? (
        <AppCenterMessage>권한 확인 중…</AppCenterMessage>
      ) : !can(AdminFeature.OPENAPI_MANAGE) ? (
        <AppCenterMessage>API 관리 권한이 없습니다.</AppCenterMessage>
      ) : tab === "endpoints" ? (
        <PagedTable
          guide="api-card"
          nav={staticNav(endpoints ?? [], epLoading && endpoints === null)}
          columns={epColumns}
          rowKey={(e) => e.idx}
          onRowClick={setEditing}
          isSelected={(e) => e.idx === editing?.idx}
          error={epError}
          onRetry={() => void loadEndpoints()}
          empty="공개 API 가 없습니다."
          toolbar={tabs}
          summary={<span>줄을 눌러 켜고 끄기 · 최소 등급 · 허용 팀 · 최대 건수를 고칩니다. 저장하면 다음 호출부터 바로 적용됩니다.</span>}
          footerExtra={
            <a href="/openapi/docs" target="_blank" rel="noreferrer" style={{ color: c.primarySoftText, fontSize: theme.fontSize.sm, textDecoration: "none" }}>
              Swagger 문서 <span style={{ fontFamily: MONO }}>/openapi/docs</span>
            </a>
          }
        />
      ) : tab === "keys" ? (
        <PagedTable
          guide="api-card"
          nav={keyNav}
          columns={keyColumns}
          dense
          rowKey={(k) => k.idx}
          onRowClick={(k) => { if (k.status !== "admin_revoked") setScoping(k); }}
          isSelected={(k) => k.idx === scoping?.idx}
          error={keyNav.error}
          onRetry={() => void keyNav.refresh()}
          empty={q ? "찾는 키가 없습니다." : "만든 키가 없습니다."}
          emptyHint={q ? "검색어를 바꾸거나 지우세요." : "사용자가 프로필 → API 키 관리에서 키를 만들면 여기 보입니다."}
          toolbar={
            <>
              {tabs}
              <form
                onSubmit={(e) => { e.preventDefault(); setQ(qInput.trim()); }}
                style={{ flex: `0 0 ${LAYOUT.SEARCHBAR_H}px`, display: "flex", alignItems: "center", gap: "8px", padding: "0 16px", borderBottom: `1px solid ${c.border}` }}
              >
                <SearchInput value={qInput} placeholder="키 이름 · 주인 아이디 · 이름으로 찾기" onChange={(e) => setQInput(e.target.value)} aria-label="키 찾기" style={{ width: "360px" }} />
                <Button type="submit" variant="secondary" icon="search">검색</Button>
                {q && <Button type="button" variant="ghost" onClick={() => { setQInput(""); setQ(""); }}>초기화</Button>}
                <span style={{ flex: 1 }} />
                <Button type="button" variant="ghost" size="sm" icon="update" onClick={() => void keyNav.refresh()} disabled={keyNav.loading}>새로고침</Button>
              </form>
              <StripRow>
                줄을 눌러 그 키로 쓸 수 있는 API 를 바꿉니다(다음 호출부터 바로 적용).
                <LockMark title="바꿀 수 없음" />
                무제한은 키를 만들 때만 정하고 여기서는 바꿀 수 없습니다.
              </StripRow>
            </>
          }
        />
      ) : (
        <Suspense fallback={<AppCenterMessage>불러오는 중…</AppCenterMessage>}>
          <UsageLogPanel endpoints={endpoints ?? []} tabs={tabs} />
        </Suspense>
      )}
      <KeyScopeDialog apiKey={scoping} onClose={() => setScoping(null)} onSaved={() => { setScoping(null); void keyNav.refresh(); }} />
      <EndpointDialog endpoint={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void loadEndpoints(); }} />
      <ConfirmModal
        isOpen={revoking !== null}
        title="키 폐기"
        confirmLabel="폐기"
        busyLabel="폐기 중…"
        danger
        onClose={() => setRevoking(null)}
        onConfirm={async () => {
          if (!revoking) return;
          await revokeKey(revoking.idx);
          setRevoking(null);
          await keyNav.refresh();
        }}
      >
        {revoking && (
          <>
            <b style={{ color: c.text }}>{revoking.owner_name}</b>({revoking.owner_id}) 의 <b style={{ color: c.text }}>"{revoking.name}"</b> 키(<span style={{ fontFamily: MONO }}>{revoking.key_prefix}…</span>)를 폐기합니다. 이 키로 호출하는 프로그램이 바로 막힙니다. 되돌릴 수 없습니다.
          </>
        )}
      </ConfirmModal>
    </AppLayout>
  );
}
