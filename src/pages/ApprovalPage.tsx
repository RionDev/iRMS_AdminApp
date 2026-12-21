import type { GuideConfig } from "@common/components/GuideTour";
import { AppLayout } from "@common/components/AppLayout";
import { TABLE_ROW_H, TABLE_THEAD_H } from "@common/components/BaseTable";
import { PagedTable } from "@common/components/PagedTable";
import { useAppAccess } from "@common/hooks/useAuth";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import type { VUser } from "@common/types/auth";
import { defaultErrorText } from "@common/utils/errorText";
import { useCallback, useState } from "react";
import { Note, StripRow } from "../components/ui";
import { UserSearchBar, type UserSearchFilters } from "../components/UserSearchBar";
import { useUserColumns } from "../components/UserTable";
import { useAdminNavItems } from "../navigation";
import { approveUser, getUsers } from "../services/userService";

const PENDING_ONLY = ["PENDING"];
/** 표 카드 한 장 — 테두리 · 검색 줄 · 안내 띠 · 표 머리 · 쪽 넘김 */
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + LAYOUT.TABLE_BLOCK_BORDER_Y +
  LAYOUT.SEARCHBAR_H + LAYOUT.FILTER_ROW_H + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

const GUIDE: GuideConfig = {
  id: "admin/approval@2",
  steps: [
    { target: "user-search", title: "검색", body: "이름, 아이디, 팀, 역할로 찾습니다." },
    { target: "approval-table", title: "가입 요청", body: "가입을 신청하고 기다리는 사람입니다. [승인]을 누르면 신청한 팀 · 역할 그대로 바로 로그인할 수 있습니다. 팀 · 역할을 바꾸려면 승인 뒤 계정 목록에서 고칩니다. 대기 중인 요청은 알림 벨에도 남습니다." },
  ],
};

export function ApprovalPage() {
  useAppAccess("/admin");
  const sidebarItems = useAdminNavItems();
  const [filters, setFilters] = useState<UserSearchFilters>({});
  const [approving, setApproving] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const filterKey = JSON.stringify(filters);

  const pageSize = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H });
  const fetcher = useCallback(
    (cursor: string | undefined, snapshotIdx: number | undefined, size: number) =>
      getUsers({ ...filters, status: PENDING_ONLY }, cursor, snapshotIdx, size),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey],
  );
  const nav = usePagedNav<VUser>({ fetcher, size: pageSize, deps: [filterKey] });

  const approve = useCallback(async (u: VUser) => {
    setApproving(u.idx);
    setError(null);
    try {
      await approveUser({ user_idx: u.idx });
      await nav.refresh();
    } catch (e) {
      setError(`${u.name} 승인 실패 — ${defaultErrorText(e)}`);
    } finally {
      setApproving(null);
    }
  }, [nav]);
  const columns = useUserColumns("approval", approve, approving);

  return (
    <AppLayout
      title="가입 승인"
      description="가입을 신청하고 기다리는 사람입니다. 승인하면 바로 로그인할 수 있습니다."
      appName="관리자 설정"
      guide={GUIDE}
      sidebarItems={sidebarItems}
      version={__APP_VERSION__}
      contentMaxWidth="none"
    >
      <PagedTable
        guide="approval-table"
        nav={nav}
        columns={columns}
        rowKey={(u) => u.idx}
        error={nav.error}
        onRetry={() => void nav.refresh()}
        empty="승인을 기다리는 사람이 없습니다."
        emptyHint="새 가입 요청이 오면 알림 벨에 뜹니다."
        toolbar={
          <>
            <UserSearchBar onSearch={setFilters} onRefresh={() => void nav.refresh()} refreshing={nav.loading} />
            <StripRow>신청한 팀 · 역할 그대로 승인됩니다. 바꾸려면 승인 뒤 계정 목록에서 고칩니다. 대기 중인 요청은 알림 벨에도 남습니다.</StripRow>
            {error && <Note tone="danger" style={{ margin: "8px 16px", flex: "none" }}>{error}</Note>}
          </>
        }
      />
    </AppLayout>
  );
}
