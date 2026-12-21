import { Button } from "@common/components/Button";
import { ConfirmModal } from "@common/components/ConfirmModal";
import { Modal } from "@common/components/Modal";
import { useThemeStore } from "@common/stores/themeStore";
import { TEAM_LABEL, TEAM_OPTIONS, type TeamType } from "@common/types/constants";
import { defaultErrorText } from "@common/utils/errorText";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { MIN_ROLE_LABEL, MIN_ROLE_OPTIONS, isSystemOnly } from "../constants/minRole";
import { createApp, deleteApp, updateApp, updateAppFeature } from "../services/appService";
import { TEAM_FULL, type AdminApp, type AppFeature, type AppTeam, type UpdateAppRequest } from "../types/app";
import { DangerLink, Field, TextField, KV, MONO, Note, RadioRow, useControlStyle } from "./ui";

export const appTeamLabel = (t: AppTeam) => (t === TEAM_FULL ? "전체" : (TEAM_LABEL[t as TeamType] ?? t));

const FORM_W = "min(472px, calc(90vw - 48px))";

function MinRoleSelect({ value, onChange, locked }: { value: string; onChange: (v: string) => void; locked?: boolean }) {
  const control = useControlStyle();
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} style={control} disabled={locked} aria-label="최소 등급">
      {locked && <option value={value}>{MIN_ROLE_LABEL[0]}</option>}
      {MIN_ROLE_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

function TeamSelect({ value, onChange, locked }: { value: AppTeam; onChange: (v: AppTeam) => void; locked?: boolean }) {
  const control = useControlStyle();
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as AppTeam)} style={control} disabled={locked} aria-label="허용 팀">
      <option value={TEAM_FULL}>전체</option>
      {TEAM_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

function Actions({ left, children }: { left?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
      {left ?? <span style={{ marginRight: "auto" }} />}
      {children}
    </div>
  );
}

/** 앱 고치기 — 경로(바꿀 수 없음) · 이름 · 최소 등급 · 허용 팀 · 상태(허용 · 차단). 지우기는 왼쪽 아래 빨간 글자 */
export function AppEditModal({ app, canDelete, onClose, onSaved, onDeleted }: {
  app: AdminApp | null;
  canDelete: boolean;
  onClose: () => void;
  onSaved: (a: AdminApp) => void;
  onDeleted: () => void;
}) {
  const { theme } = useThemeStore();
  const [name, setName] = useState("");
  const [minRole, setMinRole] = useState("4");
  const [team, setTeam] = useState<AppTeam>(TEAM_FULL);
  const [active, setActive] = useState<"1" | "0">("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!app) return;
    setName(app.name);
    setMinRole(String(app.min_role));
    setTeam(app.team);
    setActive(app.is_active ? "1" : "0");
    setError(null);
  }, [app]);
  if (!app) return null;

  const locked = isSystemOnly(app.min_role);
  const dirty = name !== app.name || minRole !== String(app.min_role) || team !== app.team || active !== String(app.is_active);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (locked || !dirty) return;
    const body: UpdateAppRequest = { name, team, is_active: Number(active) };
    // 최소 등급은 바뀌었을 때만 (0 = 시스템 관리자 전용은 잠금, BE 가 바꾸면 403)
    if (minRole !== String(app.min_role)) body.min_role = Number(minRole);
    setBusy(true);
    setError(null);
    try {
      await updateApp(app.idx, body);
      onSaved({ ...app, name, team, min_role: Number(minRole), is_active: Number(active) });
    } catch (err) {
      setError(defaultErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`앱 고치기 — ${app.name}`} maxWidth={520} staticBackdrop>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "14px", width: FORM_W }}>
        <Field label="경로" hint="바꿀 수 없음">
          <div style={{ minHeight: "28px", display: "flex", alignItems: "center", fontFamily: MONO, color: theme.colors.textSecondary }}>{app.path}</div>
        </Field>
        <TextField label="이름" value={name} onChange={(e) => setName(e.target.value)} required disabled={locked} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <Field label="최소 등급"><MinRoleSelect value={minRole} onChange={setMinRole} locked={locked} /></Field>
          <Field label="허용 팀"><TeamSelect value={team} onChange={setTeam} locked={locked} /></Field>
        </div>
        <Field label="상태" hint="차단하면 아무도 들어갈 수 없습니다">
          <RadioRow name="app-active" value={active} onChange={setActive} disabled={locked} options={[{ value: "1", label: "허용" }, { value: "0", label: "차단" }]} />
        </Field>
        {locked && <Note>시스템 관리자 전용 앱은 DB 에서만 바꿉니다.</Note>}
        {error && <Note tone="danger">{error}</Note>}
        <Actions left={canDelete && !locked ? <DangerLink onClick={() => setDeleting(true)}>이 앱 삭제</DangerLink> : undefined}>
          <Button type="button" variant="secondary" onClick={onClose} autoFocus>취소</Button>
          <Button type="submit" disabled={locked || !dirty} busy={busy} busyLabel="저장 중…">저장</Button>
        </Actions>
      </form>
      <ConfirmModal
        isOpen={deleting}
        title="앱 삭제"
        confirmLabel="삭제"
        busyLabel="지우는 중…"
        danger
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          await deleteApp(app.idx);
          setDeleting(false);
          onDeleted();
        }}
      >
        <b style={{ color: theme.colors.text }}>{app.name}</b> (<span style={{ fontFamily: MONO }}>{app.path}</span>) 앱을 목록에서 지웁니다. 포털에서 사라지고, 되돌릴 수 없습니다.
      </ConfirmModal>
    </Modal>
  );
}

/** 앱 등록 — 경로 · 이름 필수. 실패하면 창 안 빨간 상자 */
export function AppCreateModal({ isOpen, onClose, onCreated }: { isOpen: boolean; onClose: () => void; onCreated: (a: AdminApp) => void }) {
  const [path, setPath] = useState("");
  const [name, setName] = useState("");
  const [minRole, setMinRole] = useState("2");
  const [team, setTeam] = useState<AppTeam>(TEAM_FULL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPath("");
    setName("");
    setMinRole("2");
    setTeam(TEAM_FULL);
    setError(null);
  }, [isOpen]);
  if (!isOpen) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!path.trim() || !name.trim()) {
      setError("경로와 이름은 필수입니다.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const app = await createApp({ path: path.trim(), name: name.trim(), min_role: Number(minRole), team });
      onCreated(app);
    } catch (err) {
      setError(defaultErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="앱 등록" maxWidth={520} staticBackdrop>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "14px", width: FORM_W }}>
        <TextField label="경로" value={path} onChange={(e) => setPath(e.target.value)} placeholder="/example" hint="주소 뒤에 붙는 앱 경로" style={{ fontFamily: MONO }} />
        <TextField label="이름" value={name} onChange={(e) => setName(e.target.value)} placeholder="표시 이름" />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <Field label="최소 등급"><MinRoleSelect value={minRole} onChange={setMinRole} /></Field>
          <Field label="허용 팀"><TeamSelect value={team} onChange={setTeam} /></Field>
        </div>
        {error && <Note tone="danger">{error}</Note>}
        <Actions>
          <Button type="button" variant="secondary" onClick={onClose} autoFocus>취소</Button>
          <Button type="submit" busy={busy} busyLabel="등록 중…">등록</Button>
        </Actions>
      </form>
    </Modal>
  );
}

/** 기능 권한 한 줄 고치기 — 최소 등급 · 허용 팀만 (기능 키 · 이름은 BE 코드가 정함). 바뀐 칸만 보낸다 */
export function FeatureEditModal({ app, feature, onClose, onSaved }: { app: AdminApp; feature: AppFeature | null; onClose: () => void; onSaved: (f: AppFeature) => void }) {
  const [minRole, setMinRole] = useState("4");
  const [team, setTeam] = useState<AppTeam>(TEAM_FULL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!feature) return;
    setMinRole(String(feature.min_role));
    setTeam(feature.team);
    setError(null);
  }, [feature]);
  if (!feature) return null;

  const locked = isSystemOnly(feature.min_role);
  const dirty = minRole !== String(feature.min_role) || team !== feature.team;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (locked || !dirty) return;
    const body: { min_role?: number; team?: AppTeam } = {};
    if (minRole !== String(feature.min_role)) body.min_role = Number(minRole);
    if (team !== feature.team) body.team = team;
    setBusy(true);
    setError(null);
    try {
      onSaved(await updateAppFeature(feature.idx, body));
    } catch (err) {
      setError(defaultErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`기능 권한 — ${feature.name}`} maxWidth={440} staticBackdrop>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "14px", width: "min(392px, calc(90vw - 48px))" }}>
        <KV labelWidth={48} style={{ margin: 0 }} rows={[["앱", app.name], ["키", <span style={{ fontFamily: MONO }}>{feature.feature_key}</span>]]} />
        <Field label="최소 등급"><MinRoleSelect value={minRole} onChange={setMinRole} locked={locked} /></Field>
        <Field label="허용 팀"><TeamSelect value={team} onChange={setTeam} locked={locked} /></Field>
        {locked ? <Note>시스템 관리자 전용 기능은 DB 에서만 바꿉니다.</Note> : <Note>저장하면 바로 적용됩니다.</Note>}
        {error && <Note tone="danger">{error}</Note>}
        <Actions>
          <Button type="button" variant="secondary" onClick={onClose} autoFocus>취소</Button>
          <Button type="submit" disabled={locked || !dirty} busy={busy} busyLabel="저장 중…">저장</Button>
        </Actions>
      </form>
    </Modal>
  );
}
