import { Button } from "@common/components/Button";
import { Chip } from "@common/components/StatusBadge";
import { ConfirmModal } from "@common/components/ConfirmModal";
import { Modal } from "@common/components/Modal";
import { useThemeStore } from "@common/stores/themeStore";
import { TEAM_LABEL, TEAM_OPTIONS, type TeamType } from "@common/types/constants";
import { defaultErrorText } from "@common/utils/errorText";
import { useEffect, useState, type FormEvent } from "react";
import { createNotice, deleteNotice, updateNotice } from "../services/noticeService";
import { NOTICE_KIND_LABEL, type NoticeItem, type NoticeKind, type NoticeTarget, type NoticeTeam } from "../types/notice";
import { DangerLink, DrawerShell, Field, TextField, fmtTime, KV, Note, RadioRow, SectionTitle, useControlStyle } from "./ui";

export interface NoticeAppOption {
  path: string;
  name: string;
}

/** BE notices.body TEXT 한계에 맞춘 본문 최대 글자 수 (BE schemas.BODY_MAX 와 같은 값) */
export const BODY_MAX = 16000;

/** 받는 사람 꼬리표 — 업데이트는 대상 앱, 공지는 전체 · 팀 */
export function NoticeTarget({ n }: { n: NoticeItem }) {
  if (n.target === 1) return <Chip>전체</Chip>;
  if (n.target === 3) return <Chip>팀 · {n.target_team ? TEAM_LABEL[n.target_team as TeamType] : "-"}</Chip>;
  return (
    <span style={{ display: "inline-flex", gap: "4px", flexWrap: "wrap" }}>
      {(n.app_names.length ? n.app_names : ["-"]).map((a) => <Chip key={a}>{a}</Chip>)}
    </span>
  );
}

/** 대상 앱이 차단(비활성)된 업데이트 글은 고칠 수 없다 (BE 도 400) — 지우기만 */
export const isLocked = (n: NoticeItem, apps: NoticeAppOption[]) => n.kind === 1 && n.apps.some((p) => !apps.some((a) => a.path === p));

/** 글 보기 서랍 — 받는 사람 · 작성자 · 작성 시각 + 본문을 보이는 그대로. 고치기는 창, 지우기는 빨간 확인 창 */
export function NoticeDrawer({ notice, locked, onClose, onEdit, onDelete }: { notice: NoticeItem; locked: boolean; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  return (
    <DrawerShell
      title={notice.title}
      onClose={onClose}
      footer={
        <>
          <DangerLink onClick={onDelete}>삭제</DangerLink>
          <Button variant="ghost" onClick={onClose}>닫기</Button>
          <Button onClick={onEdit} disabled={locked}>고치기</Button>
        </>
      }
    >
      <KV
        labelWidth={72}
        rows={[
          [notice.kind === 1 ? "대상 앱" : "받는 사람", <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}><NoticeTarget n={notice} />{locked && <span style={{ color: c.textMuted, fontSize: theme.fontSize.sm }}>차단된 앱</span>}</span>],
          ["작성자", notice.author_name],
          ["작성", fmtTime(notice.created_at)],
          ...(notice.updated_at && notice.updated_at !== notice.created_at ? [["고친 때", fmtTime(notice.updated_at)] as [string, string | null]] : []),
        ]}
      />
      <SectionTitle title="본문" hint="알림 벨 · 포털 게시판에 이대로 보입니다" />
      <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.7, padding: "12px 14px", border: `1px solid ${c.border}`, borderRadius: theme.radius.md, background: c.tableHead, marginBottom: "16px", overflowWrap: "anywhere" }}>
        {notice.body}
      </div>
      {locked && <Note>대상 앱이 차단되어 이 글은 고칠 수 없습니다. 지우기만 됩니다.</Note>}
    </DrawerShell>
  );
}

/** 글 등록 · 고치기 창 — 업데이트(대상 앱 1개) · 공지(전체/팀). 받는 사람 규칙은 BE 와 같다 */
export function NoticeFormModal({ kind, apps, notice, open, onClose, onSaved, onDeleteRequest }: {
  kind: NoticeKind;
  apps: NoticeAppOption[];
  /** 고치기면 기존 글 */
  notice: NoticeItem | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDeleteRequest?: () => void;
}) {
  const control = useControlStyle();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [target, setTarget] = useState<"1" | "3">("1");
  const [team, setTeam] = useState<NoticeTeam | "">("");
  const [app, setApp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(notice?.title ?? "");
    setBody(notice?.body ?? "");
    setTarget(notice?.target === 3 ? "3" : "1");
    setTeam(notice?.target_team ?? "");
    setApp(notice?.apps[0] ?? "");
    setError(null);
  }, [open, notice]);
  if (!open) return null;

  const label = NOTICE_KIND_LABEL[kind];
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    const b = body.trim();
    if (!t || !b) return setError("제목과 본문을 입력하세요.");
    if (kind === 1 && !app) return setError("대상 앱을 고르세요.");
    if (kind === 2 && target === "3" && !team) return setError("팀을 고르세요.");
    const data = {
      kind,
      title: t,
      body: b,
      target: (kind === 1 ? 2 : Number(target)) as NoticeTarget,
      target_team: kind === 2 && target === "3" ? (team as NoticeTeam) : null,
      apps: kind === 1 ? [app] : [],
    };
    setBusy(true);
    setError(null);
    try {
      if (notice) {
        const { kind: _k, ...rest } = data;
        await updateNotice(notice.idx, rest);
      } else {
        await createNotice(data);
      }
      onSaved();
    } catch (err) {
      setError(defaultErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={notice ? `${label} 고치기 — ${notice.title}` : kind === 1 ? "업데이트 등록" : "공지 등록"} maxWidth={680} staticBackdrop>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "14px", width: "min(632px, calc(90vw - 48px))" }}>
        <TextField label="제목" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 1 ? "바뀐 것 한 줄 (앱 이름은 넣지 않음)" : "제목"} />
        <Field label="본문" hint={`최대 ${BODY_MAX.toLocaleString()}자`}>
          <textarea
            value={body}
            rows={9}
            maxLength={BODY_MAX}
            onChange={(e) => setBody(e.target.value)}
            placeholder={kind === 1 ? "- 무엇이 어떻게 달라졌는지 화면 기준으로 씁니다." : ""}
            aria-label="본문"
            style={{ ...control, height: "auto", padding: "8px 10px", resize: "vertical", lineHeight: 1.6 }}
          />
        </Field>
        {kind === 1 ? (
          <Field label="대상 앱" hint="그 앱에 들어갈 권한이 있는 사람에게 알림이 갑니다">
            <select value={app} onChange={(e) => setApp(e.target.value)} style={control} aria-label="대상 앱">
              <option value="">앱을 고르세요</option>
              {apps.map((a) => <option key={a.path} value={a.path}>{a.name}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="받는 사람">
            <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
              <RadioRow name="notice-target" value={target} onChange={setTarget} options={[{ value: "1", label: "전체" }, { value: "3", label: "팀" }]} />
              {target === "3" && (
                <select value={team} onChange={(e) => setTeam(e.target.value as NoticeTeam)} style={{ ...control, width: "160px" }} aria-label="받는 팀">
                  <option value="">팀을 고르세요</option>
                  {TEAM_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              )}
            </div>
          </Field>
        )}
        {error && <Note tone="danger">{error}</Note>}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
          {notice && onDeleteRequest ? <DangerLink onClick={onDeleteRequest}>이 글 삭제</DangerLink> : <span style={{ marginRight: "auto" }} />}
          <Button type="button" variant="secondary" onClick={onClose} autoFocus>취소</Button>
          <Button type="submit" busy={busy} busyLabel="저장 중…">{notice ? "저장" : "등록"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** 글 삭제 확인 — 빨간 단추 */
export function NoticeDeleteConfirm({ notice, onClose, onDeleted }: { notice: NoticeItem | null; onClose: () => void; onDeleted: () => void }) {
  const { theme } = useThemeStore();
  return (
    <ConfirmModal
      isOpen={notice !== null}
      title={notice ? `${NOTICE_KIND_LABEL[notice.kind]} 삭제` : "삭제"}
      confirmLabel="삭제"
      busyLabel="지우는 중…"
      danger
      onClose={onClose}
      onConfirm={async () => {
        if (!notice) return;
        await deleteNotice(notice.idx);
        onDeleted();
      }}
    >
      <b style={{ color: theme.colors.text }}>{notice?.title}</b> — 이 글을 지우면 알림 목록에서도 사라집니다. 되돌릴 수 없습니다.
    </ConfirmModal>
  );
}
