// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
import { UserTable } from "../src/components/UserTable";

afterEach(cleanup);

const user = (idx: number, status: string) =>
  ({ idx, id: `u${idx}@irms`, name: `사용자${idx}`, team: "ENGINE", role: "MEMBER", status, last_at: null, created_at: null }) as unknown as VUser;

describe("계정 목록 — 차단 계정 합침", () => {
  it("UserTable shows 차단 badge for INACTIVE", () => {
    render(<UserTable users={[user(1, "ACTIVE"), user(2, "INACTIVE")]} onSelect={vi.fn()} showStatus dateColumn="none" />);
    expect(screen.getByText("상태")).toBeInTheDocument();
    expect(screen.getByText("활성")).toBeInTheDocument();
    expect(screen.getByText("차단")).toBeInTheDocument();
  });

  it("UserTable hides status column by default", () => {
    render(<UserTable users={[user(1, "ACTIVE")]} onSelect={vi.fn()} dateColumn="none" />);
    expect(screen.queryByText("상태")).toBeNull();
  });

  it("UserSearchBar hides status select by default (가입 승인 화면)", () => {
    render(<UserSearchBar onSearch={vi.fn()} />);
    expect(screen.queryByLabelText("상태")).toBeNull();
  });

  it("UserSearchBar 차단 selects INACTIVE only", () => {
    const onSearch = vi.fn();
    render(<UserSearchBar onSearch={onSearch} showStatus />);
    fireEvent.change(screen.getByLabelText("상태"), { target: { value: "INACTIVE" } });
    fireEvent.click(screen.getByRole("button", { name: "검색" }));
    expect(onSearch).toHaveBeenCalledWith({ status: ["INACTIVE"] });
  });
});
