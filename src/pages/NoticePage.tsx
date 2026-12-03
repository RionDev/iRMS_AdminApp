import type { GuideConfig } from "@common/components/GuideTour";
import { AppCenterMessage } from "@common/components/AppCenterMessage";
import { AppLayout } from "@common/components/AppLayout";
import { TABLE_ROW_H, TABLE_THEAD_H } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { Drawer } from "@common/components/Drawer";
import { Modal } from "@common/components/Modal";
import { Pagination } from "@common/components/Pagination";
import { TableBlock } from "@common/components/TableBlock";
import { TableEmptyState } from "@common/components/TableEmptyState";
import { useAppAccess } from "@common/hooks/useAuth";
import { useFeatures } from "@common/hooks/useFeatures";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { NoticeForm, type NoticeAppOption } from "../components/NoticeForm";
import { NoticeTable } from "../components/NoticeTable";
import { AdminFeature, ADMIN_APP } from "../features";
import { useAdminNavItems } from "../navigation";
import { getApps } from "../services/appService";
import { createNotice, deleteNotice, getNotices, updateNotice } from "../services/noticeService";
import { NOTICE_KIND_LABEL, type NoticeItem, type NoticeKind, type NoticeSaveRequest } from "../types/notice";

const TABLEBLOCK_PAD_Y = 32;
const TOOLBAR_H = 40;
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + TOOLBAR_H + TABLEBLOCK_PAD_Y + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

function errorText(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const detail = e.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }
  return "저장하지 못했습니다. 잠시 후 다시 시도하세요.";
}

/** 업데이트 내용(kind=1) · 공지사항(kind=2) — 같은 화면을 종류별로 */
const UPDATE_GUIDE: GuideConfig = {
  id: "admin/notices-updates",
  steps: [
    { target: "notice-add", title: "업데이트 등록", body: "앱 하나를 골라 바뀐 점을 씁니다. 그 앱을 쓸 수 있는 사람의 알림 벨에 뜨고, 포털 첫 화면 업데이트 게시판에 남습니다." },
    { target: "notice-table", title: "등록한 글", body: "줄을 누르면 고치거나 지울 수 있습니다. 비활성 앱의 글은 지우기만 됩니다." },
  ],
};

const NOTICE_GUIDE: GuideConfig = {
  id: "admin/notices-notices",
  steps: [
    { target: "notice-add", title: "공지 등록", body: "받는 사람을 전체 또는 팀으로 정해 씁니다. 받는 사람의 알림 벨에 뜨고, 포털 첫 화면 공지사항 게시판에 남습니다." },
    { target: "notice-table", title: "등록한 글", body: "줄을 누르면 고치거나 지울 수 있습니다." },
  ],
};

export function NoticePage({ kind }: { kind: NoticeKind }) {
  useAppAccess(ADMIN_APP);
  const { can, loaded } = useFeatures(ADMIN_APP);
  const { theme } = useThemeStore();
  const sidebarItems = useAdminNavItems();
  const title = NOTICE_KIND_LABEL[kind];
  const [reloadKey, setReloadKey] = useState(0);
  const [apps, setApps] = useState<NoticeAppOption[]>([]);
  // 드로어: null=닫힘, "new"=등록, NoticeItem=수정
  const [editing, setEditing] = useState<NoticeItem | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const pageSize = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H });
  const fetcher = useCallback(
    (cursor: string | undefined, snapshotIdx: number | undefined, size: number) => getNotices(kind, cursor, snapshotIdx, size),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kind, reloadKey],
  );
  const nav = usePagedNav<NoticeItem>({ fetcher, size: pageSize, deps: [kind, reloadKey] });

  useEffect(() => {
    getApps({ is_active: 1 }, undefined, undefined, 100)
      .then((p) => setApps(p.items.filter((a) => a.path !== "/").map((a) => ({ path: a.path, name: a.name }))))
      .catch(() => setApps([]));
  }, []);

  const close = () => {
    setEditing(null);
    setError(null);
    setConfirmDelete(false);
  };

  const save = async (data: NoticeSaveRequest) => {
    setSaving(true);
    setError(null);
    try {
      if (editing === "new") await createNotice(data);
      else if (editing) {
        const { kind: _kind, ...rest } = data;
        await updateNotice(editing.idx, rest);
      }
      close();
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editing || editing === "new") return;
    setSaving(true);
    try {
      await deleteNotice(editing.idx);
      close();
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(errorText(e));
      setConfirmDelete(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout title={title} appName="관리자 설정" sidebarItems={sidebarItems} version={__APP_VERSION__} contentMaxWidth="1700px" guide={kind === 1 ? UPDATE_GUIDE : NOTICE_GUIDE}>
      {!loaded ? (
        <AppCenterMessage>권한 확인 중...</AppCenterMessage>
      ) : !can(AdminFeature.NOTICE_MANAGE) ? (
        <AppCenterMessage>공지 관리 권한이 없습니다.</AppCenterMessage>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "8px", height: "32px", flexShrink: 0 }}>
            <Button data-guide="notice-add" type="button" onClick={() => setEditing("new")}>
              + {kind === 1 ? "업데이트 등록" : "공지 등록"}
            </Button>
          </div>
          <TableBlock guide="notice-table">
            <NoticeTable notices={nav.items} onSelect={setEditing} />
            {nav.loading && <TableEmptyState>로딩 중...</TableEmptyState>}
            {!nav.loading && nav.items.length === 0 && <TableEmptyState>등록된 {title}이 없습니다.</TableEmptyState>}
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
      )}
      <Drawer isOpen={editing !== null} onClose={close} width="560px">
        {editing !== null && (
          <div style={{ padding: "20px", color: theme.colors.text }}>
            <h3 style={{ margin: "0 0 16px", fontSize: theme.fontSize.lg }}>
              {editing === "new" ? `${title} 등록` : `${title} 수정`}
            </h3>
            <NoticeForm
              kind={kind}
              apps={apps}
              initial={editing === "new" ? null : editing}
              onSubmit={save}
              onDelete={editing === "new" ? undefined : () => setConfirmDelete(true)}
              submitting={saving}
              error={error}
            />
          </div>
        )}
      </Drawer>
      <Modal isOpen={confirmDelete} onClose={() => setConfirmDelete(false)} title={`${title} 삭제`}>
        <p style={{ margin: "0 0 16px" }}>이 글을 지우면 알림 목록에서도 사라집니다. 삭제할까요?</p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <Button type="button" variant="secondary" onClick={() => setConfirmDelete(false)}>취소</Button>
          <Button type="button" onClick={remove} disabled={saving}>삭제</Button>
        </div>
      </Modal>
    </AppLayout>
  );
}
