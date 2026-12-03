import { BaseTable, type TableColumn } from "@common/components/BaseTable";
import { TEAM_LABEL, type TeamType } from "@common/types/constants";
import { useMemo } from "react";
import type { NoticeItem } from "../types/notice";

/** 받는 사람 표시 — 전체 / 앱 이름들 / 팀 */
export function noticeTargetLabel(n: NoticeItem): string {
  if (n.target === 1) return "전체";
  if (n.target === 3) return n.target_team ? TEAM_LABEL[n.target_team as TeamType] : "-";
  return n.app_names.join(", ") || "-";
}

interface NoticeTableProps {
  notices: NoticeItem[];
  onSelect?: (n: NoticeItem) => void;
}

export function NoticeTable({ notices, onSelect }: NoticeTableProps) {
  const columns = useMemo<TableColumn<NoticeItem>[]>(
    () => [
      { key: "title", label: "제목" },
      { key: "target", label: "받는 사람", render: noticeTargetLabel },
      { key: "author_name", label: "작성자", render: (n) => n.author_name ?? "-" },
      { key: "created_at", label: "작성일", render: (n) => new Date(n.created_at).toLocaleString() },
    ],
    [],
  );
  return <BaseTable items={notices} columns={columns} rowKey={(n) => n.idx} onRowClick={onSelect} />;
}
