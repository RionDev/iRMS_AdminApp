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
vi.mock("@common/components/AppLayout", () => ({ ChangePasswordModal: () => null }));
vi.mock("@common/stores/authStore", async (orig) => {
  const real = await orig<typeof import("@common/stores/authStore")>();
  return { ...real, useAuthStore: (sel: (s: unknown) => unknown) => sel({ user: authUser.current }) };
});
vi.mock("react-router-dom", async (orig) => ({ ...(await orig<typeof import("react-router-dom")>()), useNavigate: () => navigate }));
vi.mock("../src/services/appService", () => ({ getAppFeatures: vi.fn(), updateAppFeature: vi.fn(), updateApp: vi.fn(), deleteApp: vi.fn(), createApp: vi.fn() }));
vi.mock("../src/services/openapiService", () => ({ updateEndpoint: vi.fn() }));
vi.mock("../src/services/userService", () => ({ updateUser: vi.fn(), deleteUser: vi.fn() }));

import type { VUser } from "@common/types/auth";
import { AppEditModal, FeatureEditModal } from "../src/components/AppDialogs";
import { AppDrawer } from "../src/components/AppDrawer";
import { EndpointDialog } from "../src/components/EndpointDialog";
import { UserDrawer } from "../src/components/UserDrawer";
import { UserEditModal } from "../src/components/UserEditModal";
import { RoleCell } from "../src/components/UserTable";
import { useRequireAdmin } from "../src/hooks/useRequireAdmin";
import * as appSvc from "../src/services/appService";
import * as oaSvc from "../src/services/openapiService";

const sysUser = { idx: 1, id: "admin", name: "시스템 관리자", team: null, role: "SYSTEM", status: "ACTIVE", last_at: null, created_at: null, updated_at: null } as unknown as VUser;
const member = { idx: 5, id: "kim@irms", name: "김철수", team: "ENGINE", role: "MEMBER", status: "ACTIVE", last_at: null, created_at: null, updated_at: null } as unknown as VUser;
const noop = () => undefined;

beforeEach(() => {
  authUser.current = { sub: 1, role: "SYSTEM", name: "시스템" };
  can.mockImplementation(() => true);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("계정 — 시스템 관리자", () => {
  it("SYSTEM 역할 칸은 '시스템 관리자' 칩", () => {
    render(<RoleCell user={sysUser} />);
    expect(screen.getByText("시스템 관리자")).toBeInTheDocument();
  });

  it("SYSTEM 서랍에는 고치기가 없고 안내만", () => {
    render(<UserDrawer user={sysUser} onClose={noop} onEdit={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "고치기" })).toBeNull();
    expect(screen.getByText(/시스템 관리자는 웹에서 바꾸거나 지울 수 없습니다/)).toBeInTheDocument();
  });

  it("다른 사용자 서랍에는 고치기, 고치기 창 역할 선택지에 시스템 관리자가 없다", () => {
    render(<UserDrawer user={member} onClose={noop} onEdit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "고치기" })).toBeInTheDocument();
    cleanup();
    render(<UserEditModal user={member} canDelete onClose={noop} onSaved={noop} onDeleted={noop} />);
    expect(screen.queryByRole("option", { name: "시스템 관리자" })).toBeNull();
    expect(screen.getByRole("button", { name: "저장" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이 계정 삭제" })).toBeInTheDocument();
  });

  it("삭제 권한이 없으면 삭제 글자가 없다", () => {
    render(<UserEditModal user={member} canDelete={false} onClose={noop} onSaved={noop} onDeleted={noop} />);
    expect(screen.queryByRole("button", { name: "이 계정 삭제" })).toBeNull();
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

  it("앱 서랍은 '시스템 관리자만'", async () => {
    vi.mocked(appSvc.getAppFeatures).mockResolvedValue([] as never);
    render(<AppDrawer app={app0} onClose={noop} onEdit={noop} />);
    expect(screen.getByText("시스템 관리자만")).toBeInTheDocument();
    await screen.findByText("이 앱에 등록된 기능이 없습니다.");
  });

  it("앱 고치기: 0 인 앱은 모든 칸 · 저장이 잠기고 삭제도 없다", () => {
    render(<AppEditModal app={app0} canDelete onClose={noop} onSaved={noop} onDeleted={noop} />);
    expect(screen.getByLabelText("최소 등급")).toHaveDisplayValue("시스템 관리자만");
    expect(screen.getByLabelText("최소 등급")).toBeDisabled();
    expect(screen.getByLabelText("이름")).toBeDisabled();
    expect(screen.getByLabelText("허용 팀")).toBeDisabled();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "이 앱 삭제" })).toBeNull();
    expect(screen.getByText(/DB 에서만 바꿉니다/)).toBeInTheDocument();
  });

  it("앱 고치기: 0 이 아니면 이름만 바꿀 때 min_role 을 보내지 않는다", async () => {
    vi.mocked(appSvc.updateApp).mockResolvedValue(undefined);
    const onSaved = vi.fn();
    render(<AppEditModal app={{ ...app0, min_role: 2 }} canDelete onClose={noop} onSaved={onSaved} onDeleted={noop} />);
    fireEvent.change(screen.getByLabelText("이름"), { target: { value: "엑스2" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(appSvc.updateApp).toHaveBeenCalledWith(3, expect.not.objectContaining({ min_role: expect.anything() })));
    expect(onSaved).toHaveBeenCalled();
  });

  it("앱 고치기: 1~4 선택지에는 0 이 없다, 실패하면 창 안에 빨간 상자", async () => {
    vi.mocked(appSvc.updateApp).mockRejectedValue(new Error("x"));
    const onSaved = vi.fn();
    render(<AppEditModal app={{ ...app0, min_role: 2 }} canDelete onClose={noop} onSaved={onSaved} onDeleted={noop} />);
    expect(screen.queryByRole("option", { name: "시스템 관리자만" })).toBeNull();
    fireEvent.change(screen.getByLabelText("이름"), { target: { value: "엑스2" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(appSvc.updateApp).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "저장" })).toBeInTheDocument();
  });

  const ep0 = { idx: 1, endpoint_key: "k", method: "GET", path: "/openapi/v1/x", name: "엑스", min_role: 0, team: null, is_active: 1, max_results: 100, updated_at: null };

  it("API 설정: 0 이면 모든 칸 · 저장이 잠긴다", () => {
    render(<EndpointDialog endpoint={ep0} onClose={noop} onSaved={noop} />);
    expect(screen.getByLabelText("최소 등급")).toHaveDisplayValue("시스템 관리자만");
    for (const label of ["최소 등급", "이름", "허용 팀", "API 켜기", "검색 최대 건수"]) expect(screen.getByLabelText(label)).toBeDisabled();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("API 설정: 0 이 아니면 이름만 바꿀 때 min_role 을 보내지 않는다", async () => {
    vi.mocked(oaSvc.updateEndpoint).mockResolvedValue(undefined as never);
    render(<EndpointDialog endpoint={{ ...ep0, min_role: 3 }} onClose={noop} onSaved={noop} />);
    fireEvent.change(screen.getByLabelText("이름"), { target: { value: "엑스2" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(oaSvc.updateEndpoint).toHaveBeenCalledWith(1, expect.not.objectContaining({ min_role: expect.anything() })));
  });

  const app = { idx: 1, path: "/admin", name: "관리자", min_role: 1, team: "FULL", is_active: 1 } as const;

  it("기능 권한: 0 인 기능은 최소 등급 · 팀 · 저장 모두 잠금", () => {
    const f = { idx: 7, app_path: "/admin", feature_key: "openapi_unlimited", name: "API 키 무제한 설정", min_role: 0, team: "FULL" } as const;
    render(<FeatureEditModal app={app} feature={f} onClose={noop} onSaved={noop} />);
    expect(screen.getByLabelText("최소 등급")).toBeDisabled();
    expect(screen.getByLabelText("최소 등급")).toHaveDisplayValue("시스템 관리자만");
    expect(screen.getByLabelText("허용 팀")).toBeDisabled();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("기능 권한: 0 이 아니면 팀만 바꿀 때 team 만 보낸다", async () => {
    const f = { idx: 8, app_path: "/admin", feature_key: "openapi_usage", name: "API 사용 로그", min_role: 1, team: "FULL" } as const;
    vi.mocked(appSvc.updateAppFeature).mockResolvedValue({ ...f, team: "ENGINE" } as never);
    const onSaved = vi.fn();
    render(<FeatureEditModal app={app} feature={f} onClose={noop} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("허용 팀"), { target: { value: "ENGINE" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(appSvc.updateAppFeature).toHaveBeenCalledWith(8, { team: "ENGINE" }));
    expect(onSaved).toHaveBeenCalled();
  });

  it("앱 서랍 기능 표: 줄을 누르면 기능 권한 창", async () => {
    vi.mocked(appSvc.getAppFeatures).mockResolvedValue([
      { idx: 8, app_path: "/admin", feature_key: "openapi_usage", name: "API 사용 로그", min_role: 1, team: "FULL" },
    ] as never);
    render(<AppDrawer app={app} onClose={noop} onEdit={noop} />);
    fireEvent.click(await screen.findByText("API 사용 로그"));
    expect(await screen.findByText("기능 권한 — API 사용 로그")).toBeInTheDocument();
  });
});
