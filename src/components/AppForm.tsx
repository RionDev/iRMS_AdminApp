import { Button } from "@common/components/Button";
import { Input } from "@common/components/Input";
import { useAuth } from "@common/hooks/useAuth";
import { useThemeStore } from "@common/stores/themeStore";
import { isAdmin as isAdminRole, TEAM_OPTIONS } from "@common/types/constants";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { TEAM_FULL, type AdminApp, type AppTeam, type UpdateAppRequest } from "../types/app";
import { MIN_ROLE_OPTIONS, MIN_ROLE_LABEL, isSystemOnly } from "../constants/minRole";

interface AppFormProps {
  app: AdminApp;
  onSubmit: (idx: number, data: UpdateAppRequest) => void;
  onDelete: (idx: number) => void;
}

/** is_active select options. 1:활성, 0:비활성 */
const ACTIVE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "1", label: "활성" },
  { value: "0", label: "비활성" },
];

export function AppForm({ app, onSubmit, onDelete }: AppFormProps) {
  const { theme } = useThemeStore();
  const { user: currentUser } = useAuth();

  const initialMinRole = String(app.min_role);
  const initialTeam: AppTeam = app.team;
  const initialActive = String(app.is_active);

  const [name, setName] = useState(app.name);
  const [minRole, setMinRole] = useState<string>(initialMinRole);
  const [team, setTeam] = useState<AppTeam>(initialTeam);
  const [isActive, setIsActive] = useState<string>(initialActive);

  useEffect(() => {
    setName(app.name);
    setMinRole(String(app.min_role));
    setTeam(app.team);
    setIsActive(String(app.is_active));
  }, [app]);

  const isAdmin = isAdminRole(currentUser?.role);
  const systemOnly = isSystemOnly(app.min_role);
  const isDirty =
    name !== app.name ||
    minRole !== initialMinRole ||
    team !== initialTeam ||
    isActive !== initialActive;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (systemOnly || !isDirty) return;
    const payload: UpdateAppRequest = {
      name,
      team,
      is_active: Number(isActive),
    };
    // 최소 등급은 바뀌었을 때만. 0(시스템 관리자 전용)인 앱은 모든 칸이 잠겨 있다 (BE 가 바꾸면 403)
    if (minRole !== initialMinRole) payload.min_role = Number(minRole);
    onSubmit(app.idx, payload);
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
      <Input label="경로" value={app.path} disabled />
      <Input
        label="이름"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        disabled={systemOnly}
      />
      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>최소 등급</label>
        <select
          value={minRole}
          onChange={(e) => setMinRole(e.target.value)}
          style={selectStyle}
          disabled={systemOnly}
          title={systemOnly ? "시스템 관리자 전용 — DB 에서만 바꿉니다" : undefined}
        >
          {systemOnly && <option value={minRole}>{MIN_ROLE_LABEL[0]}</option>}
          {MIN_ROLE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>허용 팀</label>
        <select
          value={team}
          onChange={(e) => setTeam(e.target.value as AppTeam)}
          style={selectStyle}
          disabled={systemOnly}
          title={systemOnly ? "시스템 관리자 전용 — DB 에서만 바꿉니다" : undefined}
        >
          <option value={TEAM_FULL}>전체</option>
          {TEAM_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyle}>상태</label>
        <select
          value={isActive}
          onChange={(e) => setIsActive(e.target.value)}
          style={selectStyle}
          disabled={systemOnly}
          title={systemOnly ? "시스템 관리자 전용 — DB 에서만 바꿉니다" : undefined}
        >
          {ACTIVE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {systemOnly && (
        <p style={{ margin: "0 0 8px", fontSize: theme.fontSize.sm, color: theme.colors.textMuted }}>
          시스템 관리자 전용 앱은 DB 에서만 바꿉니다.
        </p>
      )}
      <Button type="submit" disabled={systemOnly || !isDirty} style={{ width: "100%" }}>
        저장
      </Button>
      {isAdmin && (
        <Button
          variant="secondary"
          type="button"
          onClick={() => onDelete(app.idx)}
          style={{
            width: "100%",
            marginTop: "8px",
            color: theme.colors.danger,
          }}
        >
          삭제
        </Button>
      )}
    </form>
  );
}
