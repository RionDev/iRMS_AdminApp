import { Button } from "@common/components/Button";
import { useThemeStore } from "@common/stores/themeStore";
import { TEAM_OPTIONS, type TeamType } from "@common/types/constants";
import { type FormEvent, useEffect, useState } from "react";
import { MIN_ROLE_LABEL, isSystemOnly } from "../constants/minRole";
import type { OpenapiEndpoint, UpdateEndpointRequest } from "../types/openapi";

/** 사용자가 부를 전체 주소 — 지금 접속한 주소 기준 (운영이면 https://irms.isarc.inca/openapi/...) */
export const endpointUrl = (e: Pick<OpenapiEndpoint, "path">) => `${window.location.origin}${e.path}`;

/** DB 칸 openapi_endpoints.max_results INT UNSIGNED 의 최대값 */
const MAX_RESULTS_LIMIT = 4294967295;

interface EndpointFormProps {
  endpoint: OpenapiEndpoint;
  onSubmit: (idx: number, body: UpdateEndpointRequest) => void;
  submitting?: boolean;
  error?: string | null;
}

/** 공개 API 엔드포인트 하나 — 이름, 경로(읽기 전용), 최소 등급, 허용 팀, 상태, 검색이면 최대 건수(1 이상, 상한 없음) */
export function EndpointForm({ endpoint, onSubmit, submitting, error }: EndpointFormProps) {
  const { theme } = useThemeStore();
  const hasMax = endpoint.max_results !== null;
  const systemOnly = isSystemOnly(endpoint.min_role);
  const [name, setName] = useState(endpoint.name);
  const [minRole, setMinRole] = useState(String(endpoint.min_role));
  const [team, setTeam] = useState<string>(endpoint.team ?? "FULL");
  const [isActive, setIsActive] = useState(String(endpoint.is_active));
  const [maxResults, setMaxResults] = useState(String(endpoint.max_results ?? ""));

  useEffect(() => {
    setName(endpoint.name);
    setMinRole(String(endpoint.min_role));
    setTeam(endpoint.team ?? "FULL");
    setIsActive(String(endpoint.is_active));
    setMaxResults(String(endpoint.max_results ?? ""));
  }, [endpoint]);

  const maxValid = !hasMax || (/^[1-9]\d*$/.test(maxResults.trim()) && Number(maxResults.trim()) <= MAX_RESULTS_LIMIT);
  const dirty =
    name.trim() !== endpoint.name ||
    minRole !== String(endpoint.min_role) ||
    team !== (endpoint.team ?? "FULL") ||
    isActive !== String(endpoint.is_active) ||
    (hasMax && maxResults.trim() !== String(endpoint.max_results));
  // 0(시스템 관리자 전용) 엔드포인트는 모든 칸이 잠겨 있다 — BE 가 값을 바꾸면 403
  const canSave = !systemOnly && dirty && maxValid && name.trim() !== "" && !submitting;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const body: UpdateEndpointRequest = {
      name: name.trim(),
      team: team as TeamType | "FULL",
      is_active: Number(isActive),
    };
    // 최소 등급은 바뀌었을 때만 — 0(시스템 관리자 전용)은 웹에서 보낼 수 없다 (BE 403)
    if (minRole !== String(endpoint.min_role)) body.min_role = Number(minRole);
    if (hasMax) body.max_results = Number(maxResults.trim());
    onSubmit(endpoint.idx, body);
  };

  const field = { width: "100%", padding: "8px", boxSizing: "border-box", borderRadius: theme.radius.sm, border: `1px solid ${theme.colors.border}`, fontFamily: theme.fontFamily, fontSize: theme.fontSize.base, color: theme.colors.text, backgroundColor: theme.colors.surface } as const;
  const label = { display: "block", marginBottom: "4px", fontSize: theme.fontSize.base, color: theme.colors.text } as const;
  const muted = { margin: "4px 0 0", fontSize: theme.fontSize.sm, color: theme.colors.textMuted } as const;
  const row = { marginBottom: "12px" } as const;

  return (
    <form onSubmit={submit}>
      <div style={row}>
        <label style={label} htmlFor="ep-method">메서드</label>
        <input id="ep-method" style={{ ...field, backgroundColor: theme.colors.surfaceMuted }} value={endpoint.method} readOnly />
      </div>
      <div style={row}>
        <label style={label} htmlFor="ep-path">주소</label>
        <input id="ep-path" style={{ ...field, backgroundColor: theme.colors.surfaceMuted }} value={endpointUrl(endpoint)} readOnly />
      </div>
      <div style={row}>
        <label style={label} htmlFor="ep-name">이름</label>
        <input id="ep-name" style={field} value={name} maxLength={50} onChange={(e) => setName(e.target.value)} disabled={systemOnly} />
      </div>
      <div style={row}>
        <label style={label} htmlFor="ep-role">최소 등급</label>
        <select
          id="ep-role"
          style={field}
          value={minRole}
          onChange={(e) => setMinRole(e.target.value)}
          disabled={systemOnly}
          title={systemOnly ? "시스템 관리자 전용 — DB 에서만 바꿉니다" : undefined}
        >
          {systemOnly && <option value={minRole}>{MIN_ROLE_LABEL[0]}</option>}
          {[1, 2, 3, 4].map((v) => <option key={v} value={v}>{MIN_ROLE_LABEL[v]}</option>)}
        </select>
      </div>
      <div style={row}>
        <label style={label} htmlFor="ep-team">허용 팀</label>
        <select id="ep-team" style={field} value={team} onChange={(e) => setTeam(e.target.value)} disabled={systemOnly}>
          <option value="FULL">전체</option>
          {TEAM_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <p style={muted}>관리자는 팀과 관계없이 씁니다.</p>
      </div>
      <div style={row}>
        <label style={label} htmlFor="ep-active">상태</label>
        <select id="ep-active" style={field} value={isActive} onChange={(e) => setIsActive(e.target.value)} disabled={systemOnly}>
          <option value="1">켜짐</option>
          <option value="0">꺼짐</option>
        </select>
        <p style={muted}>끄면 다음 호출부터 모든 키가 이 API 를 못 씁니다 (endpoint_disabled).</p>
      </div>
      {hasMax && (
        <div style={row}>
          <label style={label} htmlFor="ep-max">검색 최대 건수</label>
          <input id="ep-max" style={field} inputMode="numeric" value={maxResults} onChange={(e) => setMaxResults(e.target.value)} disabled={systemOnly} />
          <p style={{ ...muted, color: maxValid ? theme.colors.textMuted : theme.colors.danger }}>
            {maxValid
              ? "검색 한 번에 받을 수 있는 최대 건수. limit 을 생략하면 이 값, 더 크게 요청하면 거절합니다."
              : "1 ~ 4,294,967,295 사이의 정수를 넣으세요."}
          </p>
        </div>
      )}
      {systemOnly && <p style={{ ...muted, margin: "0 0 8px" }}>시스템 관리자 전용 엔드포인트는 DB 에서만 바꿉니다.</p>}
      <Button type="submit" disabled={!canSave} style={{ width: "100%" }}>저장</Button>
      {error && <p style={{ ...muted, color: theme.colors.danger }}>{error}</p>}
    </form>
  );
}
