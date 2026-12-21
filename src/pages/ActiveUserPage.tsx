import type { GuideConfig } from "@common/components/GuideTour";
import { AppLayout } from "@common/components/AppLayout";
import { TABLE_ROW_H, TABLE_THEAD_H } from "@common/components/BaseTable";
import { Chips } from "@common/components/Chips";
import { Drawer } from "@common/components/Drawer";
import { PagedTable } from "@common/components/PagedTable";
import { useAppAccess, useAuth } from "@common/hooks/useAuth";
import { useFeatures } from "@common/hooks/useFeatures";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import type { VUser } from "@common/types/auth";
import { isAdmin } from "@common/types/constants";
import { useCallback, useEffect, useState } from "react";
import { NumberTiles, StripRow } from "../components/ui";
import { UserDrawer } from "../components/UserDrawer";
import { UserEditModal } from "../components/UserEditModal";
import { UserSearchBar, type UserSearchFilters } from "../components/UserSearchBar";
import { useUserColumns } from "../components/UserTable";
import { AdminFeature, ADMIN_APP } from "../features";
import { useAdminNavItems } from "../navigation";
import { getUsers, getUserStatistics, type UserStatistics } from "../services/userService";

/** 계정 목록 = 활성 + 차단 (승인 대기는 가입 승인 메뉴). 상태 칩으로 하나만 볼 수 있다 */
const ACTIVE_AND_BLOCKED = ["ACTIVE", "INACTIVE"];
/** 숫자 칸(≈84) + 사이 16 · 표 카드(테두리 · 검색 줄 · 상태 띠 · 표 머리 · 쪽 넘김) */
const TILES_H = 84 + 16;
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + TILES_H + LAYOUT.TABLE_BLOCK_BORDER_Y +
  LAYOUT.SEARCHBAR_H + LAYOUT.FILTER_ROW_H + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

const GUIDE: GuideConfig = {
  id: "admin/users@2",
  steps: [
    { target: "sidebar", title: "메뉴", body: "계정 관리(계정 목록 · 가입 승인), 앱 관리(앱 목록 · API 관리), 공지(업데이트 내용 · 공지사항)로 나뉩니다. 권한이 있는 메뉴만 보입니다." },
    { target: "user-stats", title: "계정 수", body: "전체 · 활성 · 승인 대기 · 차단 계정 수입니다. 승인 대기는 가입 승인 화면에서 처리합니다." },
    { target: "user-search", title: "검색", body: "이름, 아이디, 팀, 역할로 찾습니다. 아래 띠의 칩으로 활성 · 차단만 볼 수 있습니다." },
    { target: "user-table", title: "계정 목록", body: "줄을 누르면 오른쪽 서랍에서 계정을 봅니다. [고치기]로 팀 · 역할 · 상태를 바꾸고, 차단으로 바꾸면 그 사람은 로그인할 수 없고 차단 사유가 남습니다." },
  ],
};

type StatusChip = "" | "ACTIVE" | "INACTIVE";

export function ActiveUserPage() {
  useAppAccess("/admin");
  const sidebarItems = useAdminNavItems();
  const { user: me } = useAuth();
  const { can } = useFeatures(ADMIN_APP);
  const canManage = can(AdminFeature.USER_MANAGE);
  const [filters, setFilters] = useState<UserSearchFilters>({});
  const [chip, setChip] = useState<StatusChip>("");
  const [selected, setSelected] = useState<VUser | null>(null);
  const [editing, setEditing] = useState<VUser | null>(null);
  const [stats, setStats] = useState<UserStatistics | null>(null);
  const [statsKey, setStatsKey] = useState(0);
  const filterKey = JSON.stringify({ ...filters, chip });

  const pageSize = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H });
  const fetcher = useCallback(
    (cursor: string | undefined, snapshotIdx: number | undefined, size: number) =>
      getUsers({ ...filters, status: chip ? [chip] : ACTIVE_AND_BLOCKED }, cursor, snapshotIdx, size),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey],
  );
  const nav = usePagedNav<VUser>({ fetcher, size: pageSize, deps: [filterKey] });
  const columns = useUserColumns("list");

  useEffect(() => {
    let alive = true;
    getUserStatistics().then((s) => alive && setStats(s)).catch(() => alive && setStats(null));
    return () => { alive = false; };
  }, [statsKey]);

  const refresh = () => { void nav.refresh(); setStatsKey((k) => k + 1); };

  return (
    <AppLayout
      title="계정 목록"
      description="로그인할 수 있는 계정(활성 · 차단)을 찾고 팀 · 역할 · 상태를 고칩니다. 가입을 기다리는 사람은 가입 승인에서 봅니다."
      appName="관리자 설정"
      guide={GUIDE}
      sidebarItems={sidebarItems}
      version={__APP_VERSION__}
      contentMaxWidth="none"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1, minHeight: 0 }}>
        <NumberTiles
          guide="user-stats"
          tiles={[
            { label: "전체 계정", value: stats?.total ?? null, hint: "승인 대기 포함" },
            { label: "활성", value: stats?.active ?? null, hint: "로그인할 수 있는 계정" },
            { label: "승인 대기", value: stats?.pending ?? null, hint: "가입 승인에서 처리", tone: "warning" },
            { label: "차단", value: stats?.inactive ?? null, hint: "로그인할 수 없는 계정" },
          ]}
        />
        <PagedTable
          guide="user-table"
          nav={nav}
          columns={columns}
          rowKey={(u) => u.idx}
          onRowClick={setSelected}
          isSelected={(u) => u.idx === selected?.idx}
          error={nav.error}
          onRetry={() => void nav.refresh()}
          empty="조건에 맞는 계정이 없습니다."
          emptyHint="조건을 줄이거나 초기화를 누르세요."
          toolbar={
            <>
              <UserSearchBar onSearch={setFilters} onRefresh={refresh} refreshing={nav.loading} />
              <StripRow>
                <span>상태</span>
                <Chips<StatusChip>
                  size="sm"
                  ariaLabel="상태로 거르기"
                  value={chip}
                  onChange={setChip}
                  options={[
                    { value: "", label: "전체", count: stats ? stats.active + stats.inactive : undefined },
                    { value: "ACTIVE", label: "활성", count: stats?.active },
                    { value: "INACTIVE", label: "차단", count: stats?.inactive },
                  ]}
                />
              </StripRow>
            </>
          }
        />
      </div>
      <Drawer isOpen={selected !== null} onClose={() => setSelected(null)}>
        {selected && <UserDrawer user={selected} onClose={() => setSelected(null)} onEdit={canManage ? () => setEditing(selected) : undefined} />}
      </Drawer>
      <UserEditModal
        user={editing}
        canDelete={canManage && isAdmin(me?.role)}
        onClose={() => setEditing(null)}
        onSaved={(u) => { setEditing(null); setSelected(u); refresh(); }}
        onDeleted={() => { setEditing(null); setSelected(null); refresh(); }}
      />
    </AppLayout>
  );
}
