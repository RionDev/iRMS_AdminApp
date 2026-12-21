import type { GuideConfig } from "@common/components/GuideTour";
import { AppCenterMessage } from "@common/components/AppCenterMessage";
import { AppLayout } from "@common/components/AppLayout";
import { TABLE_ROW_H, TABLE_THEAD_H, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { Drawer } from "@common/components/Drawer";
import { PagedTable } from "@common/components/PagedTable";
import { useAppAccess } from "@common/hooks/useAuth";
import { useFeatures } from "@common/hooks/useFeatures";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import { useCallback, useEffect, useMemo, useState } from "react";
import { isLocked, NoticeDeleteConfirm, NoticeDrawer, NoticeFormModal, NoticeTarget, type NoticeAppOption } from "../components/NoticeDialogs";
import { fmtTime, None } from "../components/ui";
import { AdminFeature, ADMIN_APP } from "../features";
import { useAdminNavItems } from "../navigation";
import { getApps } from "../services/appService";
import { getNotices } from "../services/noticeService";
import { NOTICE_KIND_LABEL, type NoticeItem, type NoticeKind } from "../types/notice";

/** 표 카드 한 장 — 테두리 · 머리 줄(56) · 표 머리 · 쪽 넘김 */
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + LAYOUT.TABLE_BLOCK_BORDER_Y + LAYOUT.SEARCHBAR_H + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

/** 업데이트 내용(kind=1) · 공지사항(kind=2) — 같은 화면을 종류별로 */
const UPDATE_GUIDE: GuideConfig = {
  id: "admin/notices-updates@2",
  steps: [
    { target: "notice-add", title: "업데이트 등록", body: "앱 하나를 골라 바뀐 점을 씁니다. 그 앱을 쓸 수 있는 사람의 알림 벨에 뜨고, 포털 첫 화면 업데이트 게시판에 남습니다." },
    { target: "notice-table", title: "등록한 글", body: "줄을 누르면 서랍에서 본문을 보이는 그대로 봅니다. [고치기]로 고치고, 왼쪽 아래 [삭제]로 지웁니다. 대상 앱이 차단된 글은 지우기만 됩니다." },
  ],
};
const NOTICE_GUIDE: GuideConfig = {
  id: "admin/notices-notices@2",
  steps: [
    { target: "notice-add", title: "공지 등록", body: "받는 사람을 전체 또는 팀으로 정해 씁니다. 받는 사람의 알림 벨에 뜨고, 포털 첫 화면 공지사항 게시판에 남습니다." },
    { target: "notice-table", title: "등록한 글", body: "줄을 누르면 서랍에서 본문을 보이는 그대로 봅니다. [고치기]로 고치고, 왼쪽 아래 [삭제]로 지웁니다." },
  ],
};

export function NoticePage({ kind }: { kind: NoticeKind }) {
  useAppAccess(ADMIN_APP);
  const { can, loaded } = useFeatures(ADMIN_APP);
  const { theme } = useThemeStore();
  const sidebarItems = useAdminNavItems();
  const [apps, setApps] = useState<NoticeAppOption[]>([]);
  const [selected, setSelected] = useState<NoticeItem | null>(null);
  const [form, setForm] = useState<NoticeItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<NoticeItem | null>(null);

  const pageSize = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H });
  const fetcher = useCallback(
    (cursor: string | undefined, snapshotIdx: number | undefined, size: number) => getNotices(kind, cursor, snapshotIdx, size),
    [kind],
  );
  const nav = usePagedNav<NoticeItem>({ fetcher, size: pageSize, deps: [kind] });

  useEffect(() => {
    // 대상 앱 선택지 = 허용된 앱 (포털 제외)
    getApps({ is_active: 1 }, undefined, undefined, 100)
      .then((p) => setApps(p.items.filter((a) => a.path !== "/").map((a) => ({ path: a.path, name: a.name }))))
      .catch(() => setApps([]));
  }, []);

  const columns = useMemo<TableColumn<NoticeItem>[]>(() => [
    { key: "title", label: "제목", render: (n) => <b style={{ fontWeight: 500 }}>{n.title}</b> },
    { key: "target", label: kind === 1 ? "대상 앱" : "받는 사람", width: "180px", render: (n) => <NoticeTarget n={n} /> },
    { key: "author_name", label: "작성자", width: "140px", render: (n) => n.author_name ?? <None /> },
    { key: "created_at", label: "작성", width: "170px", muted: true, render: (n) => fmtTime(n.created_at) },
  ], [kind]);

  const label = NOTICE_KIND_LABEL[kind];
  const afterChange = () => { setForm(null); setDeleting(null); void nav.refresh(); };

  return (
    <AppLayout
      title={label}
      description={kind === 1
        ? "앱마다 바뀐 점을 씁니다. 그 앱을 쓸 수 있는 사람의 알림 벨과 포털 첫 화면 업데이트 게시판에 뜹니다."
        : "전체 또는 팀에게 알립니다. 받는 사람의 알림 벨과 포털 첫 화면 공지사항 게시판에 뜹니다."}
      appName="관리자 설정"
      sidebarItems={sidebarItems}
      version={__APP_VERSION__}
      contentMaxWidth="none"
      guide={kind === 1 ? UPDATE_GUIDE : NOTICE_GUIDE}
    >
      {!loaded ? (
        <AppCenterMessage>권한 확인 중…</AppCenterMessage>
      ) : !can(AdminFeature.NOTICE_MANAGE) ? (
        <AppCenterMessage>공지 관리 권한이 없습니다.</AppCenterMessage>
      ) : (
        <PagedTable
          guide="notice-table"
          nav={nav}
          columns={columns}
          rowKey={(n) => n.idx}
          onRowClick={setSelected}
          isSelected={(n) => n.idx === selected?.idx}
          error={nav.error}
          onRetry={() => void nav.refresh()}
          empty={kind === 1 ? "등록한 업데이트 내용이 없습니다." : "등록한 공지사항이 없습니다."}
          emptyHint={kind === 1 ? "배포한 뒤 [업데이트 등록]으로 바뀐 점을 알리세요." : "[공지 등록]으로 전체나 팀에게 알리세요."}
          toolbar={
            <div style={{ flex: `0 0 ${LAYOUT.SEARCHBAR_H}px`, display: "flex", alignItems: "center", gap: "8px", padding: "0 16px", borderBottom: `1px solid ${theme.colors.border}` }}>
              <span style={{ fontSize: theme.fontSize.sm, color: theme.colors.textMuted }}>최신 글부터</span>
              <span style={{ flex: 1 }} />
              <Button variant="ghost" size="sm" icon="update" onClick={() => void nav.refresh()} disabled={nav.loading}>새로고침</Button>
              <span data-guide="notice-add" style={{ display: "inline-flex" }}>
                <Button icon="plus" onClick={() => setForm("new")}>{kind === 1 ? "업데이트 등록" : "공지 등록"}</Button>
              </span>
            </div>
          }
        />
      )}
      <Drawer isOpen={selected !== null} onClose={() => setSelected(null)} width="560px">
        {selected && (
          <NoticeDrawer
            notice={selected}
            locked={isLocked(selected, apps)}
            onClose={() => setSelected(null)}
            onEdit={() => setForm(selected)}
            onDelete={() => setDeleting(selected)}
          />
        )}
      </Drawer>
      <NoticeFormModal
        kind={kind}
        apps={apps}
        open={form !== null}
        notice={form === "new" ? null : form}
        onClose={() => setForm(null)}
        onSaved={() => { setSelected(null); afterChange(); }}
        onDeleteRequest={form && form !== "new" ? () => setDeleting(form) : undefined}
      />
      <NoticeDeleteConfirm notice={deleting} onClose={() => setDeleting(null)} onDeleted={() => { setSelected(null); afterChange(); }} />
    </AppLayout>
  );
}
