// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

const authUser: { current: { sub: number; role: string; name: string } } = { current: { sub: 1, role: "SYSTEM", name: "시스템" } };
const can = vi.fn((_k: string) => true);
const navigate = vi.fn();
vi.mock("@common/hooks/useFeatures", () => ({ useFeatures: () => ({ can, loaded: true, features: [] }) }));
vi.mock("@common/hooks/useAuth", () => ({ useAuth: () => ({ user: authUser.current }) }));
vi.mock("@common/stores/authStore", async (orig) => {
  const real = await orig<typeof import("@common/stores/authStore")>();
  return { ...real, useAuthStore: (sel: (s: unknown) => unknown) => sel({ user: authUser.current }) };
});
vi.mock("react-router-dom", async (orig) => ({ ...(await orig<typeof import("react-router-dom")>()), useNavigate: () => navigate }));
vi.mock("../src/services/appService", () => ({ getAppFeatures: vi.fn(), updateAppFeature: vi.fn() }));

import type { VUser } from "@common/types/auth";
import { AppFeatureList } from "../src/components/AppFeatureList";
import { AppForm } from "../src/components/AppForm";
import { AppTable } from "../src/components/AppTable";
import { EndpointForm } from "../src/components/EndpointForm";
import { EndpointTable } from "../src/components/EndpointTable";
import { UserForm } from "../src/components/UserForm";
import { UserTable } from "../src/components/UserTable";
import { useRequireAdmin } from "../src/hooks/useRequireAdmin";
import * as appSvc from "../src/services/appService";

const sysUser = { idx: 1, id: "admin", name: "시스템 관리자", team: null, role: "SYSTEM", status: "ACTIVE", last_at: null, created_at: null, updated_at: null } as unknown as VUser;
const member = { idx: 5, id: "kim@irms", name: "김철수", team: "ENGINE", role: "MEMBER", status: "ACTIVE", last_at: null, created_at: null, updated_at: null } as unknown as VUser;

beforeEach(() => {
  authUser.current = { sub: 1, role: "SYSTEM", name: "시스템" };
  can.mockImplementation(() => true);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("계정 목록 — 시스템 관리자", () => {
  it("SYSTEM 줄은 '시스템 관리자' 배지", () => {
    render(<UserTable users={[sysUser, member]} onSelect={vi.fn()} dateColumn="none" />);
    const badge = screen.getByText("시스템 관리자", { selector: "[data-role-badge]" });
    expect(badge).toBeInTheDocument();
    expect(screen.getByText("멤버")).toBeInTheDocument();
    expect(screen.queryByText("undefined")).toBeNull();
  });

  it("SYSTEM 사용자 상세에는 저장 · 삭제가 없고 안내만", () => {
    render(<UserForm user={sysUser} onSubmit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "저장" })).toBeNull();
    expect(screen.queryByRole("button", { name: "삭제" })).toBeNull();
    expect(screen.getByText(/시스템 관리자는 웹에서 바꿀 수 없습니다/)).toBeInTheDocument();
  });

  it("다른 사용자 역할 선택지에 시스템 관리자가 없다", () => {
    render(<UserForm user={member} onSubmit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.queryByRole("option", { name: "시스템 관리자" })).toBeNull();
    expect(screen.getByRole("button", { name: "저장" })).toBeInTheDocument();
  });

  it("로그인한 사람이 SYSTEM 이어도 삭제 버튼이 보인다 (Admin 이상)", () => {
    render(<UserForm user={member} onSubmit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByRole("button", { name: "삭제" })).toBeInTheDocument();
  });
});

describe("useRequireAdmin", () => {
  it("SYSTEM 은 돌려보내지 않는다", () => {
    renderHook(() => useRequireAdmin());
    expect(navigate).not.toHaveBeenCalled();
  });
  it("LEAD 는 돌려보낸다", () => {
    authUser.current = { sub: 2, role: "LEAD", name: "리드" };
    renderHook(() => useRequireAdmin());
    expect(navigate).toHaveBeenCalled();
  });
});

describe("최소 등급 0 (시스템 관리자 전용)", () => {
  const app0 = { idx: 3, path: "/x", name: "엑스", min_role: 0, team: "FULL", is_active: 1 } as const;

  it("앱 표 · API 표는 '시스템 관리자만'", () => {
    render(<AppTable apps={[app0]} />);
    expect(screen.getByText("시스템 관리자만")).toBeInTheDocument();
    cleanup();
    render(
      <EndpointTable
        endpoints={[{ idx: 1, endpoint_key: "k", method: "GET", path: "/openapi/v1/x", name: "엑스", min_role: 0, team: null, is_active: 1, max_results: null, updated_at: null }]}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText("시스템 관리자만")).toBeInTheDocument();
  });

  it("앱 폼: 0 인 앱은 모든 칸 · 저장이 잠긴다 (BE 가 바꾸면 403)", () => {
    const onSubmit = vi.fn();
    render(<AppForm app={app0} onSubmit={onSubmit} onDelete={vi.fn()} />);
    expect(screen.getByDisplayValue("시스템 관리자만")).toBeDisabled();
    expect(screen.getByDisplayValue("엑스")).toBeDisabled();
    for (const sel of screen.getAllByRole("combobox")) expect(sel).toBeDisabled();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
    expect(screen.getByText(/DB 에서만 바꿉니다/)).toBeInTheDocument();
    fireEvent.submit(screen.getByRole("button", { name: "저장" }).closest("form")!);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("앱 폼: 0 이 아니면 이름만 바꿀 때 min_role 을 보내지 않는다", () => {
    const onSubmit = vi.fn();
    render(<AppForm app={{ ...app0, min_role: 2 }} onSubmit={onSubmit} onDelete={vi.fn()} />);
    fireEvent.change(screen.getByDisplayValue("엑스"), { target: { value: "엑스2" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSubmit).toHaveBeenCalledWith(3, expect.not.objectContaining({ min_role: expect.anything() }));
  });

  it("앱 폼: 1~4 선택지에는 0 이 없다", () => {
    render(<AppForm app={{ ...app0, min_role: 2 }} onSubmit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.queryByRole("option", { name: "시스템 관리자만" })).toBeNull();
  });

  const ep0 = { idx: 1, endpoint_key: "k", method: "GET", path: "/openapi/v1/x", name: "엑스", min_role: 0, team: null, is_active: 1, max_results: 100, updated_at: null };

  it("API 폼: 0 이면 모든 칸 · 저장이 잠긴다", () => {
    const onSubmit = vi.fn();
    render(<EndpointForm endpoint={ep0} onSubmit={onSubmit} />);
    expect(screen.getByLabelText("최소 등급")).toHaveDisplayValue("시스템 관리자만");
    for (const label of ["최소 등급", "이름", "허용 팀", "상태", "검색 최대 건수"]) expect(screen.getByLabelText(label)).toBeDisabled();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
    fireEvent.submit(screen.getByRole("button", { name: "저장" }).closest("form")!);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("API 폼: 0 이 아니면 이름만 바꿀 때 min_role 을 보내지 않는다", () => {
    const onSubmit = vi.fn();
    render(<EndpointForm endpoint={{ ...ep0, min_role: 3 }} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("이름"), { target: { value: "엑스2" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSubmit).toHaveBeenCalledWith(1, expect.not.objectContaining({ min_role: expect.anything() }));
  });

  it("기능 권한: 0 인 기능은 최소 등급 · 팀 · 저장 모두 잠금", async () => {
    vi.mocked(appSvc.getAppFeatures).mockResolvedValue([
      { idx: 7, app_path: "/admin", feature_key: "openapi_unlimited", name: "API 키 무제한 설정", min_role: 0, team: "FULL" },
    ] as never);
    render(<AppFeatureList appIdx={1} />);
    const sel = await screen.findByLabelText("API 키 무제한 설정 최소 등급");
    expect(sel).toBeDisabled();
    expect(sel).toHaveDisplayValue("시스템 관리자만");
    expect(screen.getByLabelText("API 키 무제한 설정 허용 팀")).toBeDisabled();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("기능 권한: 0 이 아니면 팀만 바꿀 때 team 만 보낸다", async () => {
    vi.mocked(appSvc.getAppFeatures).mockResolvedValue([
      { idx: 8, app_path: "/admin", feature_key: "openapi_usage", name: "API 사용 로그", min_role: 1, team: "FULL" },
    ] as never);
    vi.mocked(appSvc.updateAppFeature).mockResolvedValue({ idx: 8, app_path: "/admin", feature_key: "openapi_usage", name: "API 사용 로그", min_role: 1, team: "ENGINE" } as never);
    render(<AppFeatureList appIdx={1} />);
    fireEvent.change(await screen.findByLabelText("API 사용 로그 허용 팀"), { target: { value: "ENGINE" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(appSvc.updateAppFeature).toHaveBeenCalledWith(8, { team: "ENGINE" }));
  });
});
