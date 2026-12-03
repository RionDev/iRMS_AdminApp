import type { TeamType } from "@common/types/constants";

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
}

export const KEY_STATUS_LABEL: Record<ApiKeyAdminStatus, string> = {
  active: "사용 중",
  expired: "만료",
  admin_revoked: "관리자가 폐기",
};
