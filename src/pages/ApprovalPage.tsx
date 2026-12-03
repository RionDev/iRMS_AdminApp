import type { GuideConfig } from "@common/components/GuideTour";
import { AppLayout } from "@common/components/AppLayout";
import { TABLE_ROW_H, TABLE_THEAD_H } from "@common/components/BaseTable";
import { Pagination } from "@common/components/Pagination";
import { TableBlock } from "@common/components/TableBlock";
import { TableEmptyState } from "@common/components/TableEmptyState";
import { useAppAccess } from "@common/hooks/useAuth";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import type { VUser } from "@common/types/auth";
import { useCallback, useState } from "react";
import {
  UserSearchBar,
  type UserSearchFilters,
} from "../components/UserSearchBar";
import { UserStats } from "../components/UserStats";
import { UserTable } from "../components/UserTable";
import { useAdminNavItems } from "../navigation";
import { approveUser, getUsers } from "../services/userService";

const PENDING_ONLY = ["PENDING"];
/** TableBlock 상하 padding 합 (16*2). compact 모드 page 에서 이 값. */
const TABLEBLOCK_PAD_Y = 32;
const INNER_OVERHEAD =
  LAYOUT.SEARCHBAR_H +
  LAYOUT.SEARCHBAR_MARGIN +
  TABLEBLOCK_PAD_Y +
  TABLE_THEAD_H +
  LAYOUT.PAGINATION_H;
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + INNER_OVERHEAD;
/** UserStats aside 의 min-content 높이 추정 (px). ActiveUserPage 와 동일 기준. */
const DASHBOARD_MIN_HEIGHT = 687;

const GUIDE: GuideConfig = {
  id: "admin/approval",
  steps: [
    { target: "user-search", title: "검색", body: "팀, 역할, 이름, 아이디로 찾습니다." },
    { target: "approval-table", title: "가입 요청", body: "가입을 신청하고 기다리는 사람입니다. 승인을 누르면 바로 로그인할 수 있습니다. 팀 · 역할을 바꾸려면 승인 뒤 계정 목록에서 고칩니다. 대기 중인 요청이 있으면 알림 벨에도 남습니다." },
  ],
};

export function ApprovalPage() {
  useAppAccess("/admin");
  const { theme } = useThemeStore();
  const sidebarItems = useAdminNavItems();
  const [filters, setFilters] = useState<UserSearchFilters>({});
  const [reloadKey, setReloadKey] = useState(0);
  const filterKey = JSON.stringify(filters);

  const pageSize = useFixedPageSize({
    overhead: OVERHEAD,
    rowHeight: TABLE_ROW_H,
    minAvailable: DASHBOARD_MIN_HEIGHT - INNER_OVERHEAD,
  });

  const fetcher = useCallback(
    (cursor: string | undefined, snapshotIdx: number | undefined, size: number) =>
      getUsers(
        { status: PENDING_ONLY, ...filters },
        cursor,
        snapshotIdx,
        size,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey, reloadKey],
  );

  const nav = usePagedNav<VUser>({
    fetcher,
    size: pageSize,
    deps: [filterKey, reloadKey],
  });

  const handleApprove = async (userIdx: number) => {
    await approveUser({ user_idx: userIdx });
    setReloadKey((k) => k + 1);
  };

  return (
    <AppLayout
      title="가입 승인"
      appName="관리자 설정"
      guide={GUIDE}
      sidebarItems={sidebarItems}
      version={__APP_VERSION__}
      contentMaxWidth="1700px"
    >
      <div
        style={{
          display: "flex",
          gap: "16px",
          alignItems: "stretch",
          flex: 1,
          minHeight: "min(900px, calc(100vh - 180px))",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minWidth: 0,
          }}
        >
          <UserSearchBar onSearch={setFilters} />
          <TableBlock guide="approval-table">
            <UserTable
              users={nav.items}
              onSelect={() => {}}
              onApprove={handleApprove}
              dateColumn="created_at"
            />
            {nav.loading && <TableEmptyState>로딩 중...</TableEmptyState>}
            {!nav.loading && nav.items.length === 0 && (
              <TableEmptyState>승인 대기 중인 사용자가 없습니다.</TableEmptyState>
            )}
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
        </div>
        <aside
          style={{
            width: "286px",
            flexShrink: 0,
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            backgroundColor: theme.colors.surface,
            padding: "12px",
            borderRadius: theme.radius.md,
            border: `1px solid ${theme.colors.border}`,
            boxShadow: theme.shadow.card,
          }}
        >
          <UserStats reloadKey={reloadKey} />
        </aside>
      </div>
    </AppLayout>
  );
}
