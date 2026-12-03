/** 공지 — BE notice-service `/api/notice/notices` (필드명은 BE 그대로) */

/** 1=업데이트 내용, 2=공지사항 */
export type NoticeKind = 1 | 2;
/** 1=전체, 2=앱 권한자, 3=팀 */
export type NoticeTarget = 1 | 2 | 3;
export type NoticeTeam = "ENGINE" | "ANALYST";

export const NOTICE_KIND_LABEL: Record<NoticeKind, string> = {
  1: "업데이트 내용",
  2: "공지사항",
};

export interface NoticeItem {
  idx: number;
  kind: NoticeKind;
  title: string;
  body: string;
  target: NoticeTarget;
  target_team: NoticeTeam | null;
  /** 대상 앱 path */
  apps: string[];
  /** 대상 앱 이름 (apps 와 같은 순서) */
  app_names: string[];
  author_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface NoticeSaveRequest {
  kind: NoticeKind;
  title: string;
  body: string;
  target: NoticeTarget;
  target_team: NoticeTeam | null;
  apps: string[];
}
