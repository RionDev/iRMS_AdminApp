import apiClient from "@common/services/apiClient";
import type { Page } from "@common/types/pagination";
import type { ApiKeyAdminItem, OpenapiEndpoint, UpdateEndpointRequest } from "../types/openapi";

/** 공개 API 엔드포인트 전체 (몇 개뿐이라 페이지 없음) */
export async function getEndpoints(): Promise<OpenapiEndpoint[]> {
  const res = await apiClient.get<{ items: OpenapiEndpoint[] }>("/api/openapi/endpoints");
  return res.data.items;
}

export async function updateEndpoint(idx: number, body: UpdateEndpointRequest): Promise<OpenapiEndpoint> {
  const res = await apiClient.put<OpenapiEndpoint>(`/api/openapi/endpoints/${idx}`, body);
  return res.data;
}

/** 전체 사용자 키 — q: 키 이름·접두사·주인 아이디·이름 부분 일치 */
export async function getKeys(
  q: string | undefined,
  cursor?: string,
  snapshotIdx?: number,
  size: number = 50,
): Promise<Page<ApiKeyAdminItem>> {
  const res = await apiClient.get<Page<ApiKeyAdminItem>>("/api/openapi/keys", {
    params: { q: q || undefined, cursor, snapshot_idx: snapshotIdx, size },
  });
  return res.data;
}

/** 관리자 폐기 — 그 키로 바로 호출할 수 없게 된다 (되돌릴 수 없음) */
export async function revokeKey(idx: number): Promise<void> {
  await apiClient.delete(`/api/openapi/keys/${idx}`);
}
