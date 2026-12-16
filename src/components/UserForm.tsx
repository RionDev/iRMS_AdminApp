import { Button } from "@common/components/Button";
import { ChangePasswordModal } from "@common/components/AppLayout";
import { Input } from "@common/components/Input";
import { useAuth } from "@common/hooks/useAuth";
import { useFeatures } from "@common/hooks/useFeatures";
import { useThemeStore } from "@common/stores/themeStore";
import type { VUser } from "@common/types/auth";
import {
  ROLE_LABEL,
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
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AdminFeature, ADMIN_APP } from "../features";
import type { UpdateUserRequest } from "../types/user";

interface UserFormProps {
  user: VUser;
  onSubmit: (idx: number, data: UpdateUserRequest) => void;
  onDelete: (idx: number) => void;
}

function formatTimestamp(value: string | null): string {
  if (!value) return "N/A";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

/** 팀 없음 — Admin(시스템 관리자 포함)·Guest 만 가능 (Lead·Member 는 팀 필수, BE 도 같은 규칙) */
const NO_TEAM = "";
type TeamValue = TeamType | typeof NO_TEAM;
const canHaveNoTeam = (role: RoleType) => isAdminRole(role) || role === Role.GUEST;

export function UserForm({ user, onSubmit, onDelete }: UserFormProps) {
  const { theme } = useThemeStore();
  const { user: currentUser } = useAuth();
  const initialTeam: TeamValue = (user.team as TeamType | null) ?? NO_TEAM;
  const initialRole = user.role ?? Role.MEMBER;
  const initialStatus = (user.status as StatusType) ?? Status.ACTIVE;

  const [name, setName] = useState(user.name);
  const [team, setTeam] = useState<TeamValue>(initialTeam);
  const [role, setRole] = useState<RoleType>(initialRole);
  const [status, setStatus] = useState<StatusType>(initialStatus);
  const [blockedReason, setBlockedReason] = useState("");
  const [pwModalOpen, setPwModalOpen] = useState(false);

  useEffect(() => {
    setName(user.name);
    setTeam((user.team as TeamType | null) ?? NO_TEAM);
    setRole(user.role ?? Role.MEMBER);
    setStatus((user.status as StatusType) ?? Status.ACTIVE);
    setBlockedReason("");
  }, [user]);

  const isSelf = currentUser?.sub === user.idx;
  const isAdmin = isAdminRole(currentUser?.role);
  // 시스템 관리자 계정은 DB 에서만 바꾼다 — 웹에서는 보기만 (BE 도 403)
  const isSystemUser = user.role === Role.SYSTEM;
  // 계정 수정·삭제 기능 권한 (admin 앱 → 앱 상세 → 기능 권한). 없으면 저장·삭제를 숨긴다
  const canManage = useFeatures(ADMIN_APP).can(AdminFeature.USER_MANAGE) && !isSystemUser;
  const statusChanged = status !== initialStatus;
  // 팀 없음 선택지는 관리자에게만 (Lead 는 팀원을 팀 밖으로 옮길 수 없다)
  const showNoTeam = isAdmin && canHaveNoTeam(role);
  const teamMissing = team === NO_TEAM && !canHaveNoTeam(role);
  const isDirty =
    name !== user.name ||
    team !== initialTeam ||
    role !== initialRole ||
    statusChanged;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isDirty || teamMissing) return;
    const payload: UpdateUserRequest = { name, role };
    if (team !== initialTeam) payload.team = team === NO_TEAM ? null : team;
    if (statusChanged) {
      payload.status = STATUS_CODE[status];
      if (status === Status.INACTIVE && blockedReason.trim()) {
        const adminName = currentUser?.name ?? "";
        const now = new Date().toISOString();
        payload.blocked_reason = `${adminName}:${now}:${blockedReason.trim()}`;
      }
    }
    onSubmit(user.idx, payload);
  };

  const selectStyle = {
    width: "100%",
    padding: "8px",
    borderRadius: theme.radius.sm,
    border: `1px solid ${theme.colors.border}`,
    fontFamily: theme.fontFamily,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
  } as const;

  const labelStyle = {
    display: "block",
    marginBottom: "4px",
    fontSize: theme.fontSize.base,
    color: theme.colors.text,
  } as const;

  return (
    <form onSubmit={handleSubmit}>
      <Input label="아이디" value={user.id} disabled />
      <Input
        label="이름"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        disabled={isSystemUser}
      />
      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>팀</label>
        <select
          value={team}
          onChange={(e) => setTeam(e.target.value as TeamValue)}
          style={selectStyle}
          disabled={isSystemUser}
        >
          {(showNoTeam || team === NO_TEAM) && (
            <option value={NO_TEAM}>{showNoTeam ? "(없음)" : "팀을 선택하세요"}</option>
          )}
          {TEAM_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {teamMissing && (
          <div style={{ marginTop: "4px", fontSize: theme.fontSize.sm, color: theme.colors.danger }}>
            Lead·Member 는 소속 팀을 지정해야 합니다.
          </div>
        )}
      </div>
      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>역할</label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as RoleType)}
          style={selectStyle}
          disabled={isSystemUser}
        >
          {isSystemUser && <option value={Role.SYSTEM}>{ROLE_LABEL[Role.SYSTEM]}</option>}
          {ROLE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>상태</label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusType)}
          style={selectStyle}
          disabled={isSystemUser}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      {statusChanged && status === Status.INACTIVE && (
        <Input
          label="차단 사유"
          value={blockedReason}
          onChange={(e) => setBlockedReason(e.target.value)}
          maxLength={100}
          placeholder="차단 사유를 입력하세요 (최대 100자)"
        />
      )}

      <Input label="생성 시간" value={formatTimestamp(user.created_at)} disabled />
      <Input label="변경 시간" value={formatTimestamp(user.updated_at)} disabled />
      <Input label="마지막 접속" value={formatTimestamp(user.last_at)} disabled />

      {isSelf && (
        <Button
          variant="secondary"
          type="button"
          onClick={() => setPwModalOpen(true)}
          style={{ width: "100%", marginBottom: "8px" }}
        >
          비밀번호 변경
        </Button>
      )}

      {isSystemUser && (
        <p style={{ margin: "0 0 8px", fontSize: theme.fontSize.sm, color: theme.colors.textMuted }}>
          시스템 관리자는 웹에서 바꿀 수 없습니다. 바꿀 일이 있으면 DB 에서 합니다.
        </p>
      )}
      {canManage && (
        <Button
          type="submit"
          disabled={!isDirty || teamMissing}
          style={{ width: "100%" }}
        >
          저장
        </Button>
      )}
      {isAdmin && canManage && (
        <Button
          variant="secondary"
          type="button"
          onClick={() => onDelete(user.idx)}
          style={{ width: "100%", marginTop: "8px", color: theme.colors.danger }}
        >
          삭제
        </Button>
      )}

      <ChangePasswordModal
        isOpen={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
      />
    </form>
  );
}
