// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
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
vi.mock("../src/services/appService", () => ({ updateApp: vi.fn(), deleteApp: vi.fn(), createApp: vi.fn(), updateAppFeature: vi.fn() }));
vi.mock("../src/services/openapiService", () => ({
  getEndpoints: vi.fn(),
  updateEndpoint: vi.fn(),
  getKeys: vi.fn(),
  revokeKey: vi.fn(),
  getKeyScope: vi.fn(),
  updateKeyScope: vi.fn(),
  getUsageLogs: vi.fn(),
  getUsageDaily: vi.fn(),
  getUsageKeys: vi.fn(),
  exportUsageLogsCsv: vi.fn(),
}));

import { AppEditModal } from "../src/components/AppDialogs";
import { useAdminNavItems } from "../src/navigation";
import { ApiManagePage } from "../src/pages/ApiManagePage";
import * as svc from "../src/services/openapiService";
import type { ApiKeyAdminItem, OpenapiEndpoint } from "../src/types/openapi";

const EPS: OpenapiEndpoint[] = [
  { idx: 1, endpoint_key: "sample_search", method: "POST", path: "/openapi/v1/samples/search", name: "샘플 검색", min_role: 4, team: null, is_active: 1, max_results: 1000, updated_at: null },
  { idx: 2, endpoint_key: "sample_download", method: "GET", path: "/openapi/v1/samples/{hash}/download", name: "샘플 다운로드", min_role: 3, team: "ENGINE", is_active: 0, max_results: null, updated_at: null },
];
const KEY: ApiKeyAdminItem = {
  idx: 9, name: "수집기", key_prefix: "irms_abcdefg", owner_idx: 5, owner_id: "kim@irms", owner_name: "김철수",
  owner_team: "ENGINE", created_at: "2026-12-01T10:00:00", expires_at: null, last_used_at: null, status: "active",
  owner_role: "MEMBER", unlimited: false, usage_today: 0, limit_per_minute: 60, limit_per_day: 5000,
  endpoints: ["샘플 검색", "샘플 다운로드"], endpoints_all: false,
};
const page = (items: ApiKeyAdminItem[]) => ({ items, next_cursor: null, has_more: false, total: items.length, total_capped: false, snapshot_idx: 9 });

beforeEach(() => {
  can.mockImplementation(() => true);
  vi.mocked(svc.getEndpoints).mockResolvedValue(EPS);
  vi.mocked(svc.updateEndpoint).mockImplementation(async (idx, body) => ({ ...EPS.find((e) => e.idx === idx)!, ...body } as OpenapiEndpoint));
  vi.mocked(svc.getKeys).mockResolvedValue(page([KEY]));
  vi.mocked(svc.revokeKey).mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderPage = () => render(<MemoryRouter><ApiManagePage /></MemoryRouter>);

describe("ApiManagePage — 엔드포인트", () => {
  it("엔드포인트 2행", async () => {
    renderPage();
    expect(await screen.findByText("샘플 검색")).toBeInTheDocument();
    expect(screen.getByText("샘플 다운로드")).toBeInTheDocument();
  });

  it("표: 메서드 · 주소(접속 주소 + 경로) · 검색 최대 건수", async () => {
    renderPage();
    await screen.findByText("샘플 검색");
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(expect.arrayContaining(["메서드", "주소", "검색 최대 건수", "상태"]));
    expect(screen.getByText("1,000")).toBeInTheDocument();
    expect(screen.getAllByText("POST").length).toBeGreaterThan(0);
    expect(screen.getByText("/openapi/v1/samples/search")).toBeInTheDocument();
    expect(screen.getByText("켜짐")).toBeInTheDocument();
    expect(screen.getByText("꺼짐")).toBeInTheDocument();
  });

  it("설정 창: 이름 50자, 최대 건수 4,294,967,295 까지", async () => {
    renderPage();
    fireEvent.click(await screen.findByText("샘플 검색"));
    expect(await screen.findByText("API 설정 — 샘플 검색")).toBeInTheDocument();
    expect(screen.getByLabelText("이름")).toHaveAttribute("maxLength", "50");
    const input = screen.getByLabelText("검색 최대 건수");
    const save = screen.getByRole("button", { name: "저장" });
    fireEvent.change(input, { target: { value: "4294967296" } });
    expect(save).toBeDisabled();
    fireEvent.change(input, { target: { value: "4294967295" } });
    expect(save).not.toBeDisabled();
  });

  it("최대 건수 0 은 저장 막힘, 5,000,000 은 그대로 보낸다", async () => {
    renderPage();
    fireEvent.click(await screen.findByText("샘플 검색"));
    const input = await screen.findByLabelText("검색 최대 건수");
    const save = screen.getByRole("button", { name: "저장" });
    fireEvent.change(input, { target: { value: "0" } });
    expect(save).toBeDisabled();
    fireEvent.change(input, { target: { value: "5000000" } });
    expect(save).not.toBeDisabled();
    fireEvent.click(save);
    await waitFor(() => expect(svc.updateEndpoint).toHaveBeenCalledWith(1, expect.objectContaining({ max_results: 5000000 })));
  });

  it("다운로드에는 최대 건수가 없다", async () => {
    renderPage();
    fireEvent.click(await screen.findByText("샘플 다운로드"));
    await screen.findByLabelText("최소 등급");
    expect(screen.queryByLabelText("검색 최대 건수")).not.toBeInTheDocument();
  });
});

describe("ApiManagePage — 키", () => {
  it("폐기 확인 후 revokeKey, 상태 관리자가 폐기", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: /^키/ }));
    expect(await screen.findByText("kim@irms")).toBeInTheDocument();
    vi.mocked(svc.getKeys).mockResolvedValue(page([{ ...KEY, status: "admin_revoked" }]));
    fireEvent.click(screen.getByRole("button", { name: "폐기" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/이 키로 호출하는 프로그램이 바로 막힙니다/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "폐기" }));
    await waitFor(() => expect(svc.revokeKey).toHaveBeenCalledWith(9));
    expect(await screen.findByText("관리자가 폐기")).toBeInTheDocument();
  });

  it("쓸 수 있는 API 칸 — 이름, 모두면 전체, 없으면 없음", async () => {
    vi.mocked(svc.getKeys).mockResolvedValue(page([
      KEY,
      { ...KEY, idx: 8, name: "옛 키", endpoints: ["샘플 검색", "샘플 다운로드"], endpoints_all: true },
      { ...KEY, idx: 7, name: "빈 키", endpoints: [] },
    ]));
    renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: /^키/ }));
    expect(await screen.findByRole("columnheader", { name: "쓸 수 있는 API" })).toBeInTheDocument();
    expect(screen.getByText("수집기").closest("tr")).toHaveTextContent("샘플 검색 · 샘플 다운로드");
    expect(screen.getByText("옛 키").closest("tr")).toHaveTextContent("전체");
    expect(screen.getByText("빈 키").closest("tr")).toHaveTextContent("없음");
  });

  it("줄을 누르면 쓸 수 있는 API 창 — 묶음별로 바꿔 저장, 목록 다시 읽기", async () => {
    vi.mocked(svc.getKeyScope).mockResolvedValue({
      idx: 9, name: "수집기", owner_id: "kim@irms", owner_name: "김철수",
      choices: [
        { key: "sample_search", name: "샘플 검색", group: "샘플" },
        { key: "sample_download", name: "샘플 다운로드", group: "샘플" },
        { key: "pattern_job", name: "패턴 키 추출 작업", group: "패턴", note: "권한 밖" },
      ],
      endpoints: ["sample_search", "pattern_job"],
    });
    vi.mocked(svc.updateKeyScope).mockResolvedValue({} as never);
    renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: /^키/ }));
    fireEvent.click(await screen.findByText("수집기"));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("쓸 수 있는 API — 수집기")).toBeInTheDocument();
    expect(within(dialog).getByText("권한 밖")).toBeInTheDocument();
    const save = within(dialog).getByRole("button", { name: "저장" });
    await waitFor(() => expect(within(dialog).getByRole("checkbox", { name: "샘플 검색" })).toBeChecked());
    expect(save).toBeDisabled(); // 바뀐 것 없음
    fireEvent.click(within(dialog).getByRole("checkbox", { name: /^패턴 키 추출 작업/ })); // 이름 뒤 "권한 밖" 꼬리표
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "샘플 다운로드" }));
    fireEvent.click(save);
    await waitFor(() => expect(svc.updateKeyScope).toHaveBeenCalledWith(9, ["sample_search", "sample_download"]));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(svc.getKeys).toHaveBeenCalledTimes(2);
  });

  it("하나도 안 고르면 저장 꺼짐, 실패는 창 안 빨간 상자", async () => {
    vi.mocked(svc.getKeyScope).mockResolvedValue({
      idx: 9, name: "수집기", owner_id: "kim@irms", owner_name: "김철수",
      choices: [{ key: "sample_search", name: "샘플 검색", group: "샘플" }, { key: "pattern_job", name: "패턴 키 추출 작업", group: "패턴" }],
      endpoints: ["sample_search"],
    });
    vi.mocked(svc.updateKeyScope).mockRejectedValue({ isAxiosError: true, response: { status: 400, data: { detail: "고를 수 없는 API 가 있습니다: pattern_job" } } });
    renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: /^키/ }));
    fireEvent.click(await screen.findByText("수집기"));
    const dialog = await screen.findByRole("dialog");
    const box = await within(dialog).findByRole("checkbox", { name: "샘플 검색" });
    await waitFor(() => expect(box).toBeChecked());
    fireEvent.click(box);
    expect(within(dialog).getByRole("button", { name: "저장" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "패턴 키 추출 작업" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));
    expect(await within(dialog).findByText("고를 수 없는 API 가 있습니다: pattern_job")).toBeInTheDocument();
  });

  it("관리자가 폐기한 키는 줄을 눌러도 창이 안 열린다", async () => {
    vi.mocked(svc.getKeys).mockResolvedValue(page([{ ...KEY, status: "admin_revoked" }]));
    renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: /^키/ }));
    fireEvent.click(await screen.findByText("수집기"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(svc.getKeyScope).not.toHaveBeenCalled();
  });

  it("검색어로 다시 부른다", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: /^키/ }));
    await screen.findByText("kim@irms");
    fireEvent.change(screen.getByLabelText("키 찾기"), { target: { value: "kim" } });
    fireEvent.submit(screen.getByLabelText("키 찾기").closest("form")!);
    await waitFor(() => expect(svc.getKeys).toHaveBeenLastCalledWith("kim", undefined, undefined, expect.any(Number)));
  });
});

describe("사이드바", () => {
  it("openapi_manage 가 없으면 API 관리 메뉴가 없다", () => {
    can.mockImplementation((k: string) => k !== "openapi_manage");
    const { result } = renderHook(() => useAdminNavItems());
    expect(JSON.stringify(result.current.map((i) => ("children" in i ? i.children.map((c) => c.label) : i.label)))).not.toContain("API 관리");
  });

  it("openapi_manage 만 있어도 앱 관리 그룹에 API 관리만", () => {
    can.mockImplementation((k: string) => k === "openapi_manage");
    const { result } = renderHook(() => useAdminNavItems());
    const group = result.current.find((i) => i.label === "앱 관리");
    expect(group && "children" in group ? group.children.map((c) => c.label) : []).toEqual(["API 관리"]);
  });
});

describe("앱 고치기 창", () => {
  it("API 키 허용 칸이 없고 상태는 허용 · 차단", () => {
    render(
      <AppEditModal
        app={{ idx: 1, path: "/sample", name: "샘플", min_role: 4, team: "FULL", is_active: 1 }}
        canDelete
        onClose={vi.fn()}
        onSaved={vi.fn()}
        onDeleted={vi.fn()}
      />,
    );
    expect(screen.queryByText(/API 키/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("허용")).toBeChecked();
    expect(screen.getByLabelText("차단")).not.toBeChecked();
  });
});
