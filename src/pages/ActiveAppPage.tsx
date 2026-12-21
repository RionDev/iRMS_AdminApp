import type { GuideConfig } from "@common/components/GuideTour";
import { AppLayout } from "@common/components/AppLayout";
import { TABLE_ROW_H, TABLE_THEAD_H, type TableColumn } from "@common/components/BaseTable";
import { Chips } from "@common/components/Chips";
import { Drawer } from "@common/components/Drawer";
import { PagedTable } from "@common/components/PagedTable";
import { useAppAccess, useAuth } from "@common/hooks/useAuth";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { isAdmin } from "@common/types/constants";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppCreateModal, AppEditModal, appTeamLabel } from "../components/AppDialogs";
import { AppDrawer, AppStateBadge } from "../components/AppDrawer";
import { AppSearchBar, type AppSearchFilters } from "../components/AppSearchBar";
import { MONO, StripRow } from "../components/ui";
import { minRoleLabel } from "../constants/minRole";
import { useAdminNavItems } from "../navigation";
import { getApps, getAppStatistics, type AppStatistics } from "../services/appService";
import type { AdminApp } from "../types/app";

/** 표 카드 한 장 — 테두리 · 검색 줄 · 상태 띠 · 표 머리 · 쪽 넘김 */
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + LAYOUT.TABLE_BLOCK_BORDER_Y +
  LAYOUT.SEARCHBAR_H + LAYOUT.FILTER_ROW_H + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

const GUIDE: GuideConfig = {
  id: "admin/apps@2",
  steps: [
    { target: "app-search", title: "검색 · 등록", body: "이름, 경로, 최소 등급, 허용 팀으로 찾습니다. 오른쪽 [앱 등록]으로 새 앱을 더합니다." },
    { target: "app-chips", title: "허용 · 차단", body: "칩으로 허용된 앱 · 차단된 앱만 봅니다. 차단된 앱에는 아무도 들어갈 수 없습니다." },
    { target: "app-table", title: "앱 목록", body: "줄을 누르면 서랍에서 앱 설정과 기능 권한 표를 봅니다. 기능 줄을 누르면 그 기능의 최소 등급 · 허용 팀을 고칩니다. 앱 자체는 [고치기]에서 바꾸고, 상태를 차단으로 두면 닫힙니다." },
  ],
};

type Chip = "" | "1" | "0";

export function ActiveAppPage() {
  useAppAccess("/admin");
  const sidebarItems = useAdminNavItems();
  const { user: me } = useAuth();
  const [filters, setFilters] = useState<AppSearchFilters>({});
  const [chip, setChip] = useState<Chip>("");
  const [selected, setSelected] = useState<AdminApp | null>(null);
  const [editing, setEditing] = useState<AdminApp | null>(null);
  const [creating, setCreating] = useState(false);
  const [stats, setStats] = useState<AppStatistics | null>(null);
  const [statsKey, setStatsKey] = useState(0);
  const filterKey = JSON.stringify({ ...filters, chip });

  const pageSize = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H });
  const fetcher = useCallback(
    (cursor: string | undefined, snapshotIdx: number | undefined, size: number) =>
      getApps({ ...filters, is_active: chip === "" ? undefined : Number(chip) }, cursor, snapshotIdx, size),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey],
  );
  const nav = usePagedNav<AdminApp>({ fetcher, size: pageSize, deps: [filterKey] });

  useEffect(() => {
    let alive = true;
    getAppStatistics().then((s) => alive && setStats(s)).catch(() => alive && setStats(null));
    return () => { alive = false; };
  }, [statsKey]);
  const refresh = () => { void nav.refresh(); setStatsKey((k) => k + 1); };

  const columns = useMemo<TableColumn<AdminApp>[]>(() => [
    { key: "name", label: "이름", render: (a) => <b style={{ fontWeight: 500 }}>{a.name}</b> },
    { key: "path", label: "경로", width: "220px", render: (a) => <span style={{ fontFamily: MONO }}>{a.path}</span> },
    { key: "min_role", label: "최소 등급", width: "160px", render: (a) => minRoleLabel(a.min_role) },
    { key: "team", label: "허용 팀", width: "140px", render: (a) => appTeamLabel(a.team) },
    { key: "is_active", label: "상태", width: "110px", render: (a) => <AppStateBadge app={a} /> },
  ], []);

  return (
    <AppLayout
      title="앱 목록"
      description="앱마다 누가 들어올 수 있는지(최소 등급 · 허용 팀)를 정합니다. 줄을 누르면 앱 안 기능별 권한도 봅니다."
      appName="관리자 설정"
      guide={GUIDE}
      sidebarItems={sidebarItems}
      version={__APP_VERSION__}
      contentMaxWidth="none"
    >
      <PagedTable
        guide="app-table"
        nav={nav}
        columns={columns}
        rowKey={(a) => a.idx}
        onRowClick={setSelected}
        isSelected={(a) => a.idx === selected?.idx}
        error={nav.error}
        onRetry={refresh}
        empty={chip === "0" ? "차단된 앱이 없습니다." : "조건에 맞는 앱이 없습니다."}
        emptyHint={chip === "0" ? "앱을 눌러 [고치기]에서 상태를 차단으로 바꾸면 여기 보입니다." : "조건을 줄이거나 초기화를 누르세요."}
        toolbar={
          <>
            <AppSearchBar onSearch={setFilters} onCreate={() => setCreating(true)} />
            <StripRow guide="app-chips">
              <span>상태</span>
              <Chips<Chip>
                size="sm"
                ariaLabel="상태로 거르기"
                value={chip}
                onChange={setChip}
                options={[
                  { value: "", label: "전체", count: stats?.total },
                  { value: "1", label: "허용", count: stats?.active },
                  { value: "0", label: "차단", count: stats?.blocked },
                ]}
              />
            </StripRow>
          </>
        }
      />
      <Drawer isOpen={selected !== null} onClose={() => setSelected(null)} width="600px">
        {selected && <AppDrawer app={selected} onClose={() => setSelected(null)} onEdit={() => setEditing(selected)} />}
      </Drawer>
      <AppEditModal
        app={editing}
        canDelete={isAdmin(me?.role)}
        onClose={() => setEditing(null)}
        onSaved={(a) => { setEditing(null); setSelected(a); refresh(); }}
        onDeleted={() => { setEditing(null); setSelected(null); refresh(); }}
      />
      <AppCreateModal
        isOpen={creating}
        onClose={() => setCreating(false)}
        onCreated={(a) => { setCreating(false); refresh(); setSelected(a); }}
      />
    </AppLayout>
  );
}
