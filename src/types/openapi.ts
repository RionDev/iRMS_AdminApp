import type { RoleType, TeamType } from "@common/types/constants";

/** 공개 API 엔드포인트 (BE openapi-service /api/openapi/endpoints) */
export interface OpenapiEndpoint {
  idx: number;
  endpoint_key: string;
  method: string;
  path: string;
  name: string;
  /** 최소 허용 등급 idx (1:ADMIN … 4:GUEST=전체) */
  min_role: number;
  /** 허용 팀. null = 전체 */
  team: TeamType | null;
  /** 1:켜짐, 0:꺼짐 */
  is_active: number;
  /** 검색 한 번의 최대 건수 (검색만, 상한 없음). 다른 API 는 null */
  max_results: number | null;
  updated_at: string | null;
}

/** 엔드포인트 수정 (부분). team 은 팀 이름 또는 "FULL"(전체) */
export interface UpdateEndpointRequest {
  name?: string;
  min_role?: number;
  team?: TeamType | "FULL";
  is_active?: number;
  max_results?: number;
}

export type ApiKeyAdminStatus = "active" | "expired" | "admin_revoked";

/** 전체 사용자 키 목록 항목 (주인이 무효화한 키는 오지 않는다) */
export interface ApiKeyAdminItem {
  idx: number;
  name: string;
  key_prefix: string;
  owner_idx: number;
  owner_id: string;
  owner_name: string;
  owner_team: TeamType | null;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  status: ApiKeyAdminStatus;
  /** 주인 역할 (있으면 배지로) */
  owner_role?: RoleType | null;
  /** 무제한 — 분당 · 하루 한도를 세지 않는다 (시스템 관리자만 켜고 끈다) */
  unlimited: boolean;
  /** 오늘(서버 날짜) 호출 수 — 하루 한도와 같은 기준 */
  usage_today: number;
  /** 이 키에 적용되는 한도 (주인 역할 기준) */
  limits: ApiKeyLimits;
}

export interface ApiKeyLimits {
  per_minute: number;
  per_day: number;
}

export const KEY_STATUS_LABEL: Record<ApiKeyAdminStatus, string> = {
  active: "사용 중",
  expired: "만료",
  admin_revoked: "관리자가 폐기",
};

/** 사용 로그 결과 거르기 — ok: 2xx · 3xx, error: 4xx · 5xx(429 제외), limited: 429 */
export type UsageResult = "ok" | "error" | "limited";

/** 사용 로그 거르기 (날짜는 YYYY-MM-DD, 둘 다 포함) */
export interface UsageFilters {
  from: string;
  to: string;
  key_idx?: number;
  endpoint_key?: string;
  result?: UsageResult;
}

/** 호출 기록 한 줄 (BE api_call_log). kind 0 호출 · 1 설정 변경 */
export interface UsageLogItem {
  idx: number;
  called_at: string;
  key_idx: number | null;
  key_name: string | null;
  owner_id: string | null;
  endpoint_key: string | null;
  method: string;
  /** 경로 틀 — /openapi/v1/pattern-jobs/{job_id} */
  path: string;
  status: number;
  /** rate_limited · forbidden 등 */
  code: string | null;
  duration_ms: number;
  ip: string;
  kind: number;
  /** 설정 줄 내용 (무제한 켜기 · 끄기 · 폐기, 누가) */
  note: string | null;
}

/** 일별 합계 (BE api_call_daily 를 날짜별로 더한 값) */
export interface UsageDailyItem {
  day: string;
  ok: number;
  err: number;
  limited: number;
}

/** 기간 키별 합계 */
export interface UsageKeyItem {
  key_idx: number;
  key_name: string;
  owner_id: string;
  ok: number;
  err: number;
  limited: number;
}
