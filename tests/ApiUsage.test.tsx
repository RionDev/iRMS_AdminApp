// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

const can = vi.fn((_k: string) => true);
vi.mock("@common/hooks/useFeatures", () => ({ useFeatures: () => ({ can, loaded: true, features: [] }) }));
vi.mock("@common/hooks/useAuth", () => ({
  useAppAccess: () => ({ name: "관리자", role: "ADMIN" }),
  useAuth: () => ({ user: { role: "ADMIN" } }),
}));
vi.mock("@common/components/AppLayout", () => ({
  AppLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
// echarts 는 jsdom 캔버스가 없어 옵션만 확인한다
const chartOptions: unknown[] = [];
vi.mock("../src/components/EChart", async (orig) => {
  const real = await orig<typeof import("../src/components/EChart")>();
  return {
    ...real,
    EChart: ({ option }: { option: unknown }) => {
      chartOptions.push(option);
      return <div data-testid="chart" />;
    },
  };
});
vi.mock("../src/utils/csv", async (orig) => ({ ...(await orig<typeof import("../src/utils/csv")>()), downloadCsv: vi.fn(), downloadBlob: vi.fn() }));
vi.mock("../src/services/openapiService", () => ({
  getEndpoints: vi.fn(),
  updateEndpoint: vi.fn(),
  getKeys: vi.fn(),
  revokeKey: vi.fn(),
  setKeyUnlimited: vi.fn(),
  getUsageLogs: vi.fn(),
  getUsageDaily: vi.fn(),
  getUsageKeys: vi.fn(),
  exportUsageLogsCsv: vi.fn(),
}));

import { ApiManagePage } from "../src/pages/ApiManagePage";
import * as svc from "../src/services/openapiService";
import type { ApiKeyAdminItem, OpenapiEndpoint, UsageLogItem } from "../src/types/openapi";
import * as csv from "../src/utils/csv";
import { toCsv } from "../src/utils/csv";

const EPS: OpenapiEndpoint[] = [
  { idx: 1, endpoint_key: "sample_search", method: "POST", path: "/openapi/v1/samples/search", name: "샘플 검색", min_role: 4, team: null, is_active: 1, max_results: 1000, updated_at: null },
  { idx: 2, endpoint_key: "pattern_job_create", method: "POST", path: "/openapi/v1/pattern-jobs", name: "패턴 키 추출 작업", min_role: 3, team: null, is_active: 1, max_results: null, updated_at: null },
];
const base = { owner_team: null, created_at: "2026-12-01T10:00:00", expires_at: null, last_used_at: "2026-12-16T14:02:00", limit_per_minute: 60, limit_per_day: 5000 } as const;
const KEYS: ApiKeyAdminItem[] = [
  { ...base, idx: 1, name: "photon-tool", key_prefix: "irms_k_3f9a", owner_idx: 1, owner_id: "admin", owner_name: "시스템", owner_role: "SYSTEM", status: "active", unlimited: true, usage_today: 1284 },
  { ...base, idx: 2, name: "배치 수집", key_prefix: "irms_k_77c0", owner_idx: 2, owner_id: "kim.lead", owner_name: "김리드", owner_role: "LEAD", status: "active", unlimited: false, usage_today: 4812 },
  { ...base, idx: 3, name: "옛 키", key_prefix: "irms_k_09bb", owner_idx: 3, owner_id: "lee", owner_name: "이멤버", owner_role: "MEMBER", status: "admin_revoked", unlimited: false, usage_today: 0 },
];
const page = <T,>(items: T[]) => ({ items, next_cursor: null, has_more: false, total: items.length, total_capped: false, snapshot_idx: 9 });
const LOGS: UsageLogItem[] = [
  { idx: 11, called_at: "2026-12-16T14:02:11.120", key_idx: 1, key_name: "photon-tool", key_prefix: "irms_k_3f9a", user_idx: 1, user_id: "admin", user_name: "시스템", endpoint_key: "pattern_job_create", endpoint_name: "패턴 키 추출 작업", method: "POST", path: "/openapi/v1/pattern-jobs", status: 201, code: null, duration_ms: 1840, ip: "10.0.110.23", kind: 0, note: null },
  { idx: 10, called_at: "2026-12-16T13:55:40.000", key_idx: 2, key_name: "배치 수집", key_prefix: "irms_k_77c0", user_idx: 2, user_id: "kim.lead", user_name: "김리드", endpoint_key: "sample_search", endpoint_name: "샘플 검색", method: "POST", path: "/openapi/v1/samples/search", status: 429, code: "rate_limited", duration_ms: 0, ip: "10.0.100.31", kind: 0, note: null },
  { idx: 9, called_at: "2026-12-16T12:00:00.000", key_idx: 2, key_name: "배치 수집", key_prefix: "irms_k_77c0", user_idx: 1, user_id: "admin", user_name: "시스템", endpoint_key: null, endpoint_name: null, method: "PUT", path: "/api/openapi/keys/{idx}/unlimited", status: 200, code: null, duration_ms: 0, ip: "10.0.0.1", kind: 1, note: "무제한 켜기 — 시스템 관리자(admin)" },
];

beforeEach(() => {
  can.mockImplementation(() => true);
  chartOptions.length = 0;
  vi.mocked(svc.getEndpoints).mockResolvedValue(EPS);
  vi.mocked(svc.getKeys).mockResolvedValue(page(KEYS));
  vi.mocked(svc.setKeyUnlimited).mockResolvedValue(undefined);
  vi.mocked(svc.getUsageLogs).mockResolvedValue(page(LOGS));
  vi.mocked(svc.getUsageDaily).mockResolvedValue([
    { day: "2026-12-15", ok: 1880, err: 41, limited: 22 },
    { day: "2026-12-16", ok: 1610, err: 25, limited: 6 },
  ]);
  vi.mocked(svc.getUsageKeys).mockResolvedValue([
    { key_idx: 1, key_name: "photon-tool", key_prefix: "irms_k_3f9a", owner_idx: 1, owner_id: "admin", owner_name: "시스템", total: 4920, ok: 4902, err: 18, limited: 0 },
    { key_idx: 2, key_name: "배치 수집", key_prefix: "irms_k_77c0", owner_idx: 2, owner_id: "kim.lead", owner_name: "김리드", total: 2211, ok: 2150, err: 29, limited: 32 },
    { key_idx: 0, key_name: null, key_prefix: null, owner_idx: null, owner_id: null, owner_name: null, total: 1, ok: 0, err: 1, limited: 0 },
  ]);
  vi.mocked(svc.exportUsageLogsCsv).mockResolvedValue({ blob: new Blob(["a"]), filename: "x.csv" });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderPage = () => render(<MemoryRouter><ApiManagePage /></MemoryRouter>);
const openKeys = async () => {
  renderPage();
  fireEvent.click(await screen.findByRole("tab", { name: "키" }));
  await screen.findByText("배치 수집");
};

describe("키 탭 — 한도 · 오늘 사용 · 무제한", () => {
  it("한도 · 오늘 사용 · 무제한 칸, 무제한 키는 '무제한' 배지, 90% 넘으면 퍼센트", async () => {
    await openKeys();
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(expect.arrayContaining(["한도", "오늘 사용", "무제한"]));
    expect(screen.getByText("무제한", { selector: "[data-badge]" })).toBeInTheDocument();
    expect(screen.getAllByText("분 60 · 일 5,000").length).toBe(2);
    expect(screen.getByText("4,812")).toBeInTheDocument();
    expect(screen.getByText("96%")).toBeInTheDocument();
    expect(screen.getByText("시스템 관리자", { selector: "[data-badge]" })).toBeInTheDocument();
  });

  it("openapi_unlimited 가 있으면 스위치로 켜고 끈다, 폐기 키는 스위치 없음", async () => {
    await openKeys();
    const sws = screen.getAllByRole("switch");
    expect(sws).toHaveLength(2);
    expect(sws[0]).toHaveAttribute("aria-checked", "true");
    expect(sws[1]).toHaveAttribute("aria-checked", "false");
    expect(sws[1]).not.toBeDisabled();
    fireEvent.click(sws[1]);
    await waitFor(() => expect(svc.setKeyUnlimited).toHaveBeenCalledWith(2, true));
    await waitFor(() => expect(svc.getKeys).toHaveBeenCalledTimes(2));
  });

  it("openapi_unlimited 가 없으면 흐린 스위치 · 툴팁, 눌러도 안 부른다", async () => {
    can.mockImplementation((k: string) => k !== "openapi_unlimited");
    await openKeys();
    const sw = screen.getAllByRole("switch")[1];
    expect(sw).toBeDisabled();
    expect(sw.closest("[title]")).toHaveAttribute("title", "시스템 관리자만 바꿀 수 있습니다");
    fireEvent.click(sw);
    expect(svc.setKeyUnlimited).not.toHaveBeenCalled();
    expect(screen.getByText(/다른 관리자는 보기만 합니다/)).toBeInTheDocument();
  });
});

describe("사용 로그 탭", () => {
  it("openapi_usage 가 없으면 탭이 없다", async () => {
    can.mockImplementation((k: string) => k !== "openapi_usage");
    renderPage();
    await screen.findByRole("tab", { name: "키" });
    expect(screen.queryByRole("tab", { name: "사용 로그" })).toBeNull();
  });

  const openLogs = async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: "사용 로그" }));
    await screen.findByText("일별 호출");
  };

  it("일별 그래프(성공 · 오류 · 한도 초과 쌓은 막대), 키별 합계, 호출 기록", async () => {
    await openLogs();
    await waitFor(() => expect(chartOptions.length).toBeGreaterThan(0));
    const opt = chartOptions[chartOptions.length - 1] as { series: { name: string; data: number[] }[]; xAxis: { data: string[] } };
    expect(opt.series.map((s) => s.name)).toEqual(["성공", "오류", "한도 초과"]);
    expect(opt.xAxis.data).toContain("12-16");
    expect(opt.series[0].data[opt.xAxis.data.indexOf("12-16")]).toBe(1610);
    const keyTable = (await screen.findByText("키별 합계 (기간)")).closest("section")!;
    expect(within(keyTable).getByText("2,211")).toBeInTheDocument();
    expect(within(keyTable).getByText("4,920")).toBeInTheDocument();
    expect(within(keyTable).getByText("모르는 키")).toBeInTheDocument();
    const logTable = screen.getByText("호출 기록").closest("section")!;
    expect(within(logTable).getByText("/openapi/v1/pattern-jobs")).toBeInTheDocument();
    expect(within(logTable).getByText("429 rate_limited")).toBeInTheDocument();
    expect(within(logTable).getByText("1.84s")).toBeInTheDocument();
    expect(within(logTable).getByText("설정")).toBeInTheDocument();
    expect(within(logTable).getByText("무제한 켜기 — 시스템 관리자(admin)")).toBeInTheDocument();
  });

  it("거르기를 바꾸면 그 조건으로 다시 부른다", async () => {
    await openLogs();
    await waitFor(() => expect(svc.getUsageLogs).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText("결과"), { target: { value: "limited" } });
    await waitFor(() =>
      expect(svc.getUsageLogs).toHaveBeenLastCalledWith(expect.objectContaining({ result: "limited" }), undefined, undefined, 50),
    );
    fireEvent.change(await screen.findByLabelText("키"), { target: { value: "2" } });
    await waitFor(() => expect(svc.getUsageDaily).toHaveBeenLastCalledWith(expect.objectContaining({ key_idx: 2 })));
    fireEvent.change(screen.getByLabelText("엔드포인트"), { target: { value: "sample_search" } });
    await waitFor(() => expect(svc.getUsageLogs).toHaveBeenLastCalledWith(expect.objectContaining({ endpoint_key: "sample_search", key_idx: 2 }), undefined, undefined, 50));
    fireEvent.change(screen.getByLabelText("시작일"), { target: { value: "2026-12-01" } });
    await waitFor(() => expect(svc.getUsageKeys).toHaveBeenLastCalledWith(expect.objectContaining({ from: "2026-12-01", endpoint_key: "sample_search" })));
    expect(vi.mocked(svc.getUsageDaily).mock.calls.at(-1)![0]).not.toHaveProperty("result");
  });

  it("CSV — 일별은 화면 데이터로(BOM), 호출 기록은 서버 CSV", async () => {
    await openLogs();
    await waitFor(() => expect(chartOptions.length).toBeGreaterThan(0));
    fireEvent.click(within(screen.getByText("일별 호출").closest("section")!).getByRole("button", { name: "CSV" }));
    expect(csv.downloadCsv).toHaveBeenCalledWith(expect.stringMatching(/^api-usage-daily-.*\.csv$/), expect.stringContaining("2026-12-16,1610,25,6"));
    fireEvent.click(within(screen.getByText("호출 기록").closest("section")!).getByRole("button", { name: "CSV" }));
    await waitFor(() => expect(svc.exportUsageLogsCsv).toHaveBeenCalled());
    await waitFor(() => expect(csv.downloadBlob).toHaveBeenCalled());
  });
});

describe("toCsv", () => {
  it("UTF-8 BOM · CRLF · 수식 막기", () => {
    const text = toCsv(["a", "b"], [["=1", 2]]);
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text).toBe("﻿a,b\r\n'=1,2\r\n");
  });
});
