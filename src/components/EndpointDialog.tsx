import { Button } from "@common/components/Button";
import { Modal } from "@common/components/Modal";
import { Chip } from "@common/components/StatusBadge";
import { useThemeStore } from "@common/stores/themeStore";
import { TEAM_OPTIONS, type TeamType } from "@common/types/constants";
import { defaultErrorText } from "@common/utils/errorText";
import { type FormEvent, useEffect, useState } from "react";
import { MIN_ROLE_LABEL, isSystemOnly } from "../constants/minRole";
import { updateEndpoint } from "../services/openapiService";
import type { OpenapiEndpoint, UpdateEndpointRequest } from "../types/openapi";
import { Field, TextField, MONO, Note, useControlStyle } from "./ui";

/** 사용자가 부를 전체 주소 — 지금 접속한 주소 기준 (운영이면 https://irms.isarc.inca/openapi/...) */
export const endpointUrl = (e: Pick<OpenapiEndpoint, "path">) => `${window.location.origin}${e.path}`;

/** DB 칸 openapi_endpoints.max_results INT UNSIGNED 의 최대값 */
const MAX_RESULTS_LIMIT = 4294967295;

/** 켜짐 · 꺼짐 스위치 */
function Switch({ on, onChange, disabled, label }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      style={{ display: "inline-flex", alignItems: "center", gap: "8px", border: "none", background: "none", padding: 0, cursor: disabled ? "not-allowed" : "pointer", color: c.text, fontFamily: theme.fontFamily, fontSize: theme.fontSize.base, opacity: disabled ? 0.6 : 1 }}
    >
      <span style={{ position: "relative", width: "36px", height: "20px", borderRadius: "10px", background: on ? c.primary : c.borderStrong, transition: "background .15s" }}>
        <span style={{ position: "absolute", top: "2px", left: on ? "18px" : "2px", width: "16px", height: "16px", borderRadius: "50%", background: "#fff", transition: "left .15s", boxShadow: "0 1px 2px rgba(0,0,0,.25)" }} />
      </span>
      {on ? "켜짐" : "꺼짐"}
    </button>
  );
}

/**
 * API 설정 창 — 메서드 · 주소는 보기만. 이름 · 최소 등급 · 허용 팀 · 켜기 · (검색이면) 최대 건수.
 * 0(시스템 관리자 전용) 엔드포인트는 모두 잠금 (BE 가 바꾸면 403). 최소 등급은 바뀌었을 때만 보낸다.
 */
export function EndpointDialog({ endpoint, onClose, onSaved }: { endpoint: OpenapiEndpoint | null; onClose: () => void; onSaved: () => void }) {
  const { theme } = useThemeStore();
  const control = useControlStyle();
  const [name, setName] = useState("");
  const [minRole, setMinRole] = useState("4");
  const [team, setTeam] = useState<string>("FULL");
  const [active, setActive] = useState(true);
  const [maxResults, setMaxResults] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!endpoint) return;
    setName(endpoint.name);
    setMinRole(String(endpoint.min_role));
    setTeam(endpoint.team ?? "FULL");
    setActive(endpoint.is_active === 1);
    setMaxResults(String(endpoint.max_results ?? ""));
    setError(null);
  }, [endpoint]);
  if (!endpoint) return null;

  const hasMax = endpoint.max_results !== null;
  const locked = isSystemOnly(endpoint.min_role);
  const maxValid = !hasMax || (/^[1-9]\d*$/.test(maxResults.trim()) && Number(maxResults.trim()) <= MAX_RESULTS_LIMIT);
  const dirty =
    name.trim() !== endpoint.name ||
    minRole !== String(endpoint.min_role) ||
    team !== (endpoint.team ?? "FULL") ||
    active !== (endpoint.is_active === 1) ||
    (hasMax && maxResults.trim() !== String(endpoint.max_results));
  const canSave = !locked && dirty && maxValid && name.trim() !== "";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const body: UpdateEndpointRequest = { name: name.trim(), team: team as TeamType | "FULL", is_active: active ? 1 : 0 };
    if (minRole !== String(endpoint.min_role)) body.min_role = Number(minRole);
    if (hasMax) body.max_results = Number(maxResults.trim());
    setBusy(true);
    setError(null);
    try {
      await updateEndpoint(endpoint.idx, body);
      onSaved();
    } catch (err) {
      setError(defaultErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`API 설정 — ${endpoint.name}`} maxWidth={560} staticBackdrop>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "14px", width: "min(512px, calc(90vw - 48px))" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
          <Chip>{endpoint.method}</Chip>
          <span style={{ fontFamily: MONO, fontSize: theme.fontSize.sm, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={endpointUrl(endpoint)}>
            <span style={{ color: theme.colors.textMuted }}>{window.location.origin}</span>{endpoint.path}
          </span>
        </div>
        <TextField label="이름" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} disabled={locked} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <Field label="최소 등급">
            <select value={minRole} onChange={(e) => setMinRole(e.target.value)} style={control} disabled={locked} aria-label="최소 등급">
              {locked && <option value={minRole}>{MIN_ROLE_LABEL[0]}</option>}
              {[1, 2, 3, 4].map((v) => <option key={v} value={v}>{MIN_ROLE_LABEL[v]}</option>)}
            </select>
          </Field>
          <Field label="허용 팀" hint="관리자는 팀과 관계없이 씁니다.">
            <select value={team} onChange={(e) => setTeam(e.target.value)} style={control} disabled={locked} aria-label="허용 팀">
              <option value="FULL">전체</option>
              {TEAM_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
        </div>
        <Field label="상태" hint="끄면 다음 호출부터 모든 키가 이 API 를 못 씁니다.">
          <Switch on={active} onChange={setActive} disabled={locked} label="API 켜기" />
        </Field>
        {hasMax && (
          <Field label="검색 최대 건수" hint={maxValid ? "검색 한 번에 받을 수 있는 최대 건수. limit 을 생략하면 이 값, 더 크게 요청하면 거절합니다." : undefined}>
            <input value={maxResults} inputMode="numeric" onChange={(e) => setMaxResults(e.target.value)} disabled={locked} aria-label="검색 최대 건수" style={{ ...control, width: "180px", fontVariantNumeric: "tabular-nums" }} />
          </Field>
        )}
        {!maxValid && <Note tone="danger">검색 최대 건수는 1 ~ 4,294,967,295 사이의 정수입니다.</Note>}
        {locked && <Note>시스템 관리자 전용 API 는 DB 에서만 바꿉니다.</Note>}
        {error && <Note tone="danger">{error}</Note>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" }}>
          <Button type="button" variant="secondary" onClick={onClose} autoFocus>취소</Button>
          <Button type="submit" disabled={!canSave} busy={busy} busyLabel="저장 중…">저장</Button>
        </div>
      </form>
    </Modal>
  );
}
