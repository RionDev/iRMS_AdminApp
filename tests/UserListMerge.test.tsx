// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

import type { VUser } from "@common/types/auth";
import { UserSearchBar } from "../src/components/UserSearchBar";
import { UserStatusBadge, useUserColumns } from "../src/components/UserTable";

afterEach(cleanup);

const user = (idx: number, status: string) =>
  ({ idx, id: `u${idx}@irms`, name: `사용자${idx}`, team: "ENGINE", role: "MEMBER", status, last_at: null, created_at: "2026-12-03T18:08:00" }) as unknown as VUser;

describe("계정 목록 — 활성 · 차단 한 표", () => {
  it("상태 배지: INACTIVE 는 차단, ACTIVE 는 활성", () => {
    render(<><UserStatusBadge user={user(1, "ACTIVE")} /><UserStatusBadge user={user(2, "INACTIVE")} /></>);
    expect(screen.getByText("활성")).toBeInTheDocument();
    expect(screen.getByText("차단")).toBeInTheDocument();
  });

  it("목록 칸에는 상태가 있고, 가입 승인 칸에는 상태 대신 신청 시각 · 승인", () => {
    const list = renderHook(() => useUserColumns("list")).result.current.map((c) => c.label);
    expect(list).toEqual(["이름", "아이디", "팀", "역할", "상태"]);
    const approval = renderHook(() => useUserColumns("approval", vi.fn(), null)).result.current.map((c) => c.label);
    expect(approval).toContain("신청 시각");
    expect(approval).not.toContain("상태");
  });

  it("검색 줄에는 상태 선택이 없다 (상태는 아래 칩)", () => {
    render(<UserSearchBar onSearch={vi.fn()} />);
    expect(screen.queryByLabelText("상태")).toBeNull();
  });

  it("검색은 이름 · 아이디 · 팀 · 역할만 보낸다", () => {
    const onSearch = vi.fn();
    render(<UserSearchBar onSearch={onSearch} />);
    fireEvent.change(screen.getByLabelText("팀"), { target: { value: "ENGINE" } });
    fireEvent.click(screen.getByRole("button", { name: "검색" }));
    expect(onSearch).toHaveBeenCalledWith({ team: "ENGINE" });
  });
});
