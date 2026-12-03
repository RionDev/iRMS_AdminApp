import apiClient from "@common/services/apiClient";
import type { Page } from "@common/types/pagination";
import type { NoticeItem, NoticeKind, NoticeSaveRequest } from "../types/notice";

export async function getNotices(
  kind: NoticeKind,
  cursor?: string,
  snapshotIdx?: number,
  size: number = 50,
): Promise<Page<NoticeItem>> {
  const res = await apiClient.get<Page<NoticeItem>>("/api/notice/notices", {
    params: { kind, cursor, snapshot_idx: snapshotIdx, size },
  });
  return res.data;
}

export async function createNotice(data: NoticeSaveRequest): Promise<NoticeItem> {
  const res = await apiClient.post<NoticeItem>("/api/notice/notices", data);
  return res.data;
}

/** 수정 — 종류(kind)는 바꿀 수 없다 */
export async function updateNotice(idx: number, data: Omit<NoticeSaveRequest, "kind">): Promise<NoticeItem> {
  const res = await apiClient.put<NoticeItem>(`/api/notice/notices/${idx}`, data);
  return res.data;
}

export async function deleteNotice(idx: number): Promise<void> {
  await apiClient.delete(`/api/notice/notices/${idx}`);
}
