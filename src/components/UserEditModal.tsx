import { Button } from "@common/components/Button";
import { ConfirmModal } from "@common/components/ConfirmModal";
import { Modal } from "@common/components/Modal";
import { useAuth } from "@common/hooks/useAuth";
import { useThemeStore } from "@common/stores/themeStore";
import type { VUser } from "@common/types/auth";
import {
  ROLE_OPTIONS,
  Role,
  isAdmin as isAdminRole,
  STATUS_CODE,
  STATUS_OPTIONS,
  Status,
  TEAM_OPTIONS,
  type RoleType,
  type StatusType,
  type TeamType,
} from "@common/types/constants";
import { defaultErrorText } from "@common/utils/errorText";
import { useEffect, useState, type FormEvent } from "react";
import { deleteUser, updateUser } from "../services/userService";
import type { UpdateUserRequest } from "../types/user";
import { DangerLink, Field, TextField, MONO, Note, RadioRow, useControlStyle } from "./ui";

/** 팀 없음 — Admin(시스템 관리자 포함)·Guest 만 가능 (Lead·Member 는 팀 필수, BE 도 같은 규칙) */
const NO_TEAM = "";
type TeamValue = TeamType | typeof NO_TEAM;
const canHaveNoTeam = (role: RoleType) => isAdminRole(role) || role === Role.GUEST;

interface UserEditModalProps {
  user: VUser | null;
  onClose: () => void;
  /** 저장 뒤 — 바뀐 값을 합친 계정 */
  onSaved: (u: VUser) => void;
  onDeleted: () => void;
  /** 삭제 단추를 보일지 (관리자 + user_manage) */
  canDelete: boolean;
}

/**
 * 계정 고치기 창 — 아이디(바꿀 수 없음) · 이름 · 팀 · 역할 · 상태(라디오), 차단으로 바꾸면 차단 사유.
 * 저장은 바뀐 칸만 보낸다. 삭제는 아래 줄 왼쪽 빨간 글자 → 빨간 확인 창. 실패는 창 안 빨간 상자.
 */
export function UserEditModal({ user, onClose, onSaved, onDeleted, canDelete }: UserEditModalProps) {
  const { theme } = useThemeStore();
  const { user: currentUser } = useAuth();
  const control = useControlStyle();
  const [name, setName] = useState("");
  const [team, setTeam] = useState<TeamValue>(NO_TEAM);
  const [role, setRole] = useState<RoleType>(Role.MEMBER);
  const [status, setStatus] = useState<StatusType>(Status.ACTIVE);
  const [blockedReason, setBlockedReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setTeam((user.team as TeamType | null) ?? NO_TEAM);
    setRole(user.role ?? Role.MEMBER);
    setStatus((user.status as StatusType) ?? Status.ACTIVE);
    setBlockedReason("");
    setError(null);
  }, [user]);

  if (!user) return null;
  const initialTeam: TeamValue = (user.team as TeamType | null) ?? NO_TEAM;
  const initialRole = user.role ?? Role.MEMBER;
  const initialStatus = (user.status as StatusType) ?? Status.ACTIVE;
  const isAdmin = isAdminRole(currentUser?.role);
  const statusChanged = status !== initialStatus;
  // 팀 없음 선택지는 관리자에게만 (Lead 는 팀원을 팀 밖으로 옮길 수 없다)
  const showNoTeam = isAdmin && canHaveNoTeam(role);
  const teamMissing = team === NO_TEAM && !canHaveNoTeam(role);
  const isDirty = name !== user.name || team !== initialTeam || role !== initialRole || statusChanged;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isDirty || teamMissing) return;
    const payload: UpdateUserRequest = { name, role };
    if (team !== initialTeam) payload.team = team === NO_TEAM ? null : team;
    if (statusChanged) {
      payload.status = STATUS_CODE[status];
      if (status === Status.INACTIVE && blockedReason.trim()) {
        payload.blocked_reason = `${currentUser?.name ?? ""}:${new Date().toISOString()}:${blockedReason.trim()}`;
      }
    }
    setSaving(true);
    setError(null);
    try {
      await updateUser(user.idx, payload);
      onSaved({
        ...user,
        name,
        role,
        team: team === NO_TEAM ? null : team,
        status,
        blocked_reason: status === Status.INACTIVE ? (payload.blocked_reason ?? user.blocked_reason) : null,
      } as VUser);
    } catch (err) {
      setError(defaultErrorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`계정 고치기 — ${user.name}`} maxWidth={520} staticBackdrop>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "14px", width: "min(472px, calc(90vw - 48px))" }}>
        <Field label="아이디" hint="바꿀 수 없음">
          <div style={{ minHeight: "28px", display: "flex", alignItems: "center", fontFamily: MONO, color: theme.colors.textSecondary }}>{user.id}</div>
        </Field>
        <TextField label="이름" value={name} onChange={(e) => setName(e.target.value)} required />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <Field label="팀">
            <select value={team} onChange={(e) => setTeam(e.target.value as TeamValue)} style={control} aria-label="팀">
              {(showNoTeam || team === NO_TEAM) && <option value={NO_TEAM}>{showNoTeam ? "(없음)" : "팀을 고르세요"}</option>}
              {TEAM_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </Field>
          <Field label="역할">
            <select value={role} onChange={(e) => setRole(e.target.value as RoleType)} style={control} aria-label="역할">
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </Field>
        </div>
        {teamMissing && <Note tone="warning">리드 · 멤버는 팀을 정해야 합니다.</Note>}
        <Field label="상태">
          <RadioRow name="user-status" value={status} onChange={setStatus} options={STATUS_OPTIONS.map((o) => ({ value: o.value as StatusType, label: o.label }))} />
        </Field>
        {statusChanged && status === Status.INACTIVE && (
          <Field label="차단 사유" hint="최대 100자 · 차단한 사람과 시각은 함께 남음">
            <textarea
              value={blockedReason}
              onChange={(e) => setBlockedReason(e.target.value)}
              maxLength={100}
              rows={2}
              placeholder="예: 퇴사"
              style={{ ...control, height: "auto", padding: "8px 10px", resize: "vertical" }}
            />
          </Field>
        )}
        {error && <Note tone="danger">{error}</Note>}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
          {canDelete ? <DangerLink onClick={() => setDeleting(true)}>이 계정 삭제</DangerLink> : <span style={{ marginRight: "auto" }} />}
          <Button type="button" variant="secondary" onClick={onClose} autoFocus>취소</Button>
          <Button type="submit" disabled={!isDirty || teamMissing} busy={saving} busyLabel="저장 중…">저장</Button>
        </div>
      </form>
      <ConfirmModal
        isOpen={deleting}
        title="계정 삭제"
        confirmLabel="삭제"
        busyLabel="지우는 중…"
        danger
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          await deleteUser(user.idx);
          setDeleting(false);
          onDeleted();
        }}
      >
        <b style={{ color: theme.colors.text }}>{user.name}</b> (<span style={{ fontFamily: MONO }}>{user.id}</span>) 계정을 지웁니다. 되돌릴 수 없습니다.
      </ConfirmModal>
    </Modal>
  );
}
