import apiClient from "@common/services/apiClient";
import type { Page } from "@common/types/pagination";
import type {
  ApiKeyAdminItem,
  KeyScope,
  OpenapiEndpoint,
  UpdateEndpointRequest,
  UsageDailyItem,
  UsageFilters,
  UsageKeyItem,
  UsageLogItem,
} from "../types/openapi";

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

/** 키 범위 — 고를 수 있는 API(주인 권한 안 + 지금 범위)와 지금 범위 */
export async function getKeyScope(idx: number): Promise<KeyScope> {
  const res = await apiClient.get<KeyScope>(`/api/openapi/keys/${idx}/scope`);
  return res.data;
}

/** 키 범위 통째로 바꾸기 (하나 이상) — 다음 호출부터 바로 적용 */
export async function updateKeyScope(idx: number, endpoints: string[]): Promise<KeyScope> {
  const res = await apiClient.put<KeyScope>(`/api/openapi/keys/${idx}/scope`, { endpoints });
  return res.data;
}

const usageParams = (f: UsageFilters) => ({
  from: f.from,
  to: f.to,
  key_idx: f.key_idx,
  endpoint_key: f.endpoint_key || undefined,
  result: f.result || undefined,
});

/** 호출 기록 — 최신순, cursor 페이지 (50줄) */
export async function getUsageLogs(
  f: UsageFilters,
  cursor?: string,
  snapshotIdx?: number,
  size: number = 50,
): Promise<Page<UsageLogItem>> {
  const res = await apiClient.get<Page<UsageLogItem>>("/api/openapi/usage/logs", {
    params: { ...usageParams(f), cursor, snapshot_idx: snapshotIdx, size },
  });
  return res.data;
}

/** 일별 합계 — 기간 모든 날(빈 날 0) 성공 · 오류 · 한도 초과. 결과 거르기는 없다 */
export async function getUsageDaily(f: Omit<UsageFilters, "result">): Promise<UsageDailyItem[]> {
  const res = await apiClient.get<{ items: UsageDailyItem[] }>("/api/openapi/usage/daily", {
    params: { from: f.from, to: f.to, key_idx: f.key_idx, endpoint_key: f.endpoint_key || undefined },
  });
  return res.data.items;
}

/** 기간 키별 합계 (엔드포인트 거르기만 쓴다 — 키 고르기 목록도 여기서) */
export async function getUsageKeys(f: Pick<UsageFilters, "from" | "to" | "endpoint_key">): Promise<UsageKeyItem[]> {
  const res = await apiClient.get<{ items: UsageKeyItem[] }>("/api/openapi/usage/keys", {
    params: { from: f.from, to: f.to, endpoint_key: f.endpoint_key || undefined },
  });
  return res.data.items;
}

function nameFromDisposition(header: unknown): string | null {
  if (typeof header !== "string") return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      /* 아래 일반 이름으로 */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : null;
}

/** 호출 기록 CSV — 지금 거르기 그대로, 서버가 최신 10,000줄까지 (UTF-8 BOM 포함) */
export async function exportUsageLogsCsv(f: UsageFilters): Promise<{ blob: Blob; filename: string }> {
  const res = await apiClient.get<Blob>("/api/openapi/usage/logs.csv", {
    params: usageParams(f),
    responseType: "blob",
    timeout: 120000,
  });
  return {
    blob: res.data,
    filename: nameFromDisposition(res.headers?.["content-disposition"]) ?? `api-usage-logs-${f.from}-${f.to}.csv`,
  };
}
