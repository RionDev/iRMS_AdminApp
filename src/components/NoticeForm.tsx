import { Button } from "@common/components/Button";
import { useThemeStore } from "@common/stores/themeStore";
import { TEAM_OPTIONS } from "@common/types/constants";
import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import type { NoticeItem, NoticeKind, NoticeSaveRequest, NoticeTarget, NoticeTeam } from "../types/notice";

export interface NoticeAppOption {
  path: string;
  name: string;
}

interface NoticeFormProps {
  /** 1=업데이트 내용(대상 앱 1개), 2=공지사항(전체/앱 여러 개/팀) */
  kind: NoticeKind;
  apps: NoticeAppOption[];
  /** 수정이면 기존 값 */
  initial?: NoticeItem | null;
  onSubmit: (data: NoticeSaveRequest) => void;
  onDelete?: () => void;
  submitting?: boolean;
  /** 서버 오류 문구 */
  error?: string | null;
}

/** BE notices.body TEXT 한계에 맞춘 본문 최대 글자 수 (BE schemas.BODY_MAX 와 같은 값) */
export const BODY_MAX = 16000;

const TARGET_OPTIONS: ReadonlyArray<{ value: NoticeTarget; label: string }> = [
  { value: 1, label: "전체" },
  { value: 2, label: "앱" },
  { value: 3, label: "팀" },
];

/** 공지·업데이트 등록/수정 폼 — 받는 사람 규칙은 BE 와 같다 (업데이트: 앱 1개, 공지: 전체/앱/팀) */
export function NoticeForm({ kind, apps, initial, onSubmit, onDelete, submitting, error }: NoticeFormProps) {
  const { theme } = useThemeStore();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [target, setTarget] = useState<NoticeTarget>(kind === 1 ? 2 : 1);
  const [team, setTeam] = useState<NoticeTeam | "">("");
  const [selected, setSelected] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setTitle(initial?.title ?? "");
    setBody(initial?.body ?? "");
    setTarget(initial?.target ?? (kind === 1 ? 2 : 1));
    setTeam(initial?.target_team ?? "");
    setSelected(initial?.apps ?? []);
    setLocalError(null);
  }, [initial, kind]);

  // 대상 앱이 비활성이 된 업데이트 내용은 고칠 수 없다 (BE 도 400) — 삭제만 남긴다
  const locked = kind === 1 && !!initial && initial.apps.some((p) => !apps.some((a) => a.path === p));

  const toggleApp = (path: string) =>
    setSelected((cur) => (cur.includes(path) ? cur.filter((p) => p !== path) : [...cur, path]));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const t = title.trim();
    const b = body.trim();
    if (!t || !b) return setLocalError("제목과 본문을 입력하세요.");
    if (kind === 1 && selected.length !== 1) return setLocalError("대상 앱을 선택하세요.");
    if (kind === 2 && target === 2 && selected.length === 0) return setLocalError("앱을 1개 이상 선택하세요.");
    if (kind === 2 && target === 3 && !team) return setLocalError("팀을 선택하세요.");
    setLocalError(null);
    onSubmit({
      kind,
      title: t,
      body: b,
      target: kind === 1 ? 2 : target,
      target_team: kind === 2 && target === 3 ? (team as NoticeTeam) : null,
      // 고른 순서가 아니라 목록 순서로 보낸다
      apps: kind === 1 || target === 2 ? apps.map((a) => a.path).filter((p) => selected.includes(p)) : [],
    });
  };

  const labelStyle: CSSProperties = {
    display: "block",
    marginBottom: "4px",
    fontSize: theme.fontSize.base,
    color: theme.colors.text,
  };
  const fieldStyle: CSSProperties = {
    width: "100%",
    padding: "8px",
    borderRadius: theme.radius.sm,
    border: `1px solid ${theme.colors.border}`,
    fontFamily: theme.fontFamily,
    fontSize: theme.fontSize.base,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
    boxSizing: "border-box",
  };
  const row: CSSProperties = { marginBottom: "12px" };
  const inline: CSSProperties = { display: "inline-flex", alignItems: "center", gap: "6px", marginRight: "16px", cursor: "pointer" };

  return (
    <form onSubmit={handleSubmit}>
      <div style={row}>
        <label htmlFor="notice-title" style={labelStyle}>제목</label>
        <input id="notice-title" value={title} maxLength={200} disabled={locked} onChange={(e) => setTitle(e.target.value)} style={fieldStyle} />
      </div>
      <div style={row}>
        <label htmlFor="notice-body" style={labelStyle}>본문</label>
        <textarea
          id="notice-body"
          value={body}
          rows={10}
          maxLength={BODY_MAX}
          disabled={locked}
          onChange={(e) => setBody(e.target.value)}
          style={{ ...fieldStyle, resize: "vertical", lineHeight: 1.6 }}
        />
      </div>

      {locked ? (
        <div style={{ ...row, fontSize: theme.fontSize.sm, color: theme.colors.textMuted }}>
          대상 앱: {initial?.app_names.join(", ")}
          <div style={{ marginTop: "4px", color: theme.colors.danger }}>
            비활성 앱의 업데이트 내용은 수정할 수 없습니다. 삭제만 할 수 있습니다.
          </div>
        </div>
      ) : kind === 1 ? (
        <div style={row}>
          <label htmlFor="notice-app" style={labelStyle}>대상 앱</label>
          <select
            id="notice-app"
            value={selected[0] ?? ""}
            onChange={(e) => setSelected(e.target.value ? [e.target.value] : [])}
            style={fieldStyle}
          >
            <option value="">앱을 선택하세요</option>
            {apps.map((a) => (
              <option key={a.path} value={a.path}>{a.name}</option>
            ))}
          </select>
          <div style={{ marginTop: "4px", fontSize: theme.fontSize.sm, color: theme.colors.textMuted }}>
            그 앱에 들어갈 권한이 있는 사람에게 알림이 갑니다.
          </div>
        </div>
      ) : (
        <div style={row}>
          <span style={labelStyle}>받는 사람</span>
          <div>
            {TARGET_OPTIONS.map((o) => (
              <label key={o.value} style={inline}>
                <input type="radio" name="notice-target" checked={target === o.value} onChange={() => setTarget(o.value)} />
                {o.label}
              </label>
            ))}
          </div>
          {target === 2 && (
            <div style={{ marginTop: "8px", display: "flex", flexWrap: "wrap", rowGap: "6px" }}>
              {apps.map((a) => (
                <label key={a.path} style={inline}>
                  <input type="checkbox" checked={selected.includes(a.path)} onChange={() => toggleApp(a.path)} />
                  {a.name}
                </label>
              ))}
            </div>
          )}
          {target === 3 && (
            <div style={{ marginTop: "8px" }}>
              {TEAM_OPTIONS.map((t) => (
                <label key={t.value} style={inline}>
                  <input type="radio" name="notice-team" checked={team === t.value} onChange={() => setTeam(t.value as NoticeTeam)} />
                  {t.label}
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {(localError || error) && (
        <div style={{ marginBottom: "12px", fontSize: theme.fontSize.sm, color: theme.colors.danger }}>{localError ?? error}</div>
      )}
      <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
        {onDelete && (
          <Button type="button" variant="secondary" onClick={onDelete} disabled={submitting}>
            삭제
          </Button>
        )}
        {!locked && (
          <Button type="submit" disabled={submitting}>
            저장
          </Button>
        )}
      </div>
    </form>
  );
}
