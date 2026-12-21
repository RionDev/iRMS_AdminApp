// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

vi.mock("../src/services/noticeService", () => ({ createNotice: vi.fn(), updateNotice: vi.fn(), deleteNotice: vi.fn() }));

import { isLocked, NoticeDrawer, NoticeFormModal } from "../src/components/NoticeDialogs";
import * as svc from "../src/services/noticeService";
import type { NoticeItem } from "../src/types/notice";

const APPS = [
  { path: "/sample", name: "샘플" },
  { path: "/build", name: "빌드" },
];
const noop = () => undefined;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function fill(title: string, body: string) {
  fireEvent.change(screen.getByLabelText("제목"), { target: { value: title } });
  fireEvent.change(screen.getByLabelText("본문"), { target: { value: body } });
}
const open = (kind: 1 | 2, notice: NoticeItem | null = null, onSaved = vi.fn()) =>
  render(<NoticeFormModal kind={kind} apps={APPS} notice={notice} open onClose={noop} onSaved={onSaved} />);

describe("NoticeFormModal", () => {
  it("업데이트는 대상 앱 하나만 고른다", () => {
    open(1);
    expect(screen.getByLabelText("대상 앱")).toBeInstanceOf(HTMLSelectElement);
    expect(screen.queryByLabelText("전체")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("업데이트 등록은 앱 하나를 보낸다", async () => {
    vi.mocked(svc.createNotice).mockResolvedValue(undefined as never);
    const onSaved = vi.fn();
    open(1, null, onSaved);
    fill("통계 메뉴 추가", "본문");
    fireEvent.change(screen.getByLabelText("대상 앱"), { target: { value: "/build" } });
    fireEvent.click(screen.getByRole("button", { name: "등록" }));
    await waitFor(() => expect(svc.createNotice).toHaveBeenCalledWith({
      kind: 1, title: "통계 메뉴 추가", body: "본문", target: 2, target_team: null, apps: ["/build"],
    }));
    expect(onSaved).toHaveBeenCalled();
  });

  it("공지 팀 대상은 팀을 골라야 한다", () => {
    open(2);
    fill("점검", "본문");
    fireEvent.click(screen.getByLabelText("팀"));
    fireEvent.click(screen.getByRole("button", { name: "등록" }));
    expect(svc.createNotice).not.toHaveBeenCalled();
    expect(screen.getByText("팀을 고르세요.")).toBeInTheDocument();
  });

  it("공지 받는 사람은 전체 · 팀뿐 (앱 없음)", () => {
    open(2);
    expect(screen.getByLabelText("전체")).toBeInTheDocument();
    expect(screen.getByLabelText("팀")).toBeInTheDocument();
    expect(screen.queryByLabelText("대상 앱")).toBeNull();
  });

  it("공지 팀 대상은 팀을 보낸다 (제목 앞뒤 공백 제거)", async () => {
    vi.mocked(svc.createNotice).mockResolvedValue(undefined as never);
    open(2);
    fill(" 회의 안내 ", "금요일");
    fireEvent.click(screen.getByLabelText("팀"));
    fireEvent.change(screen.getByLabelText("받는 팀"), { target: { value: "ENGINE" } });
    fireEvent.click(screen.getByRole("button", { name: "등록" }));
    await waitFor(() => expect(svc.createNotice).toHaveBeenCalledWith({
      kind: 2, title: "회의 안내", body: "금요일", target: 3, target_team: "ENGINE", apps: [],
    }));
  });

  it("공지 기본 받는 사람은 전체", async () => {
    vi.mocked(svc.createNotice).mockResolvedValue(undefined as never);
    open(2);
    fill("전체 공지", "b");
    fireEvent.click(screen.getByRole("button", { name: "등록" }));
    await waitFor(() => expect(svc.createNotice).toHaveBeenCalledWith({
      kind: 2, title: "전체 공지", body: "b", target: 1, target_team: null, apps: [],
    }));
  });

  it("제목 · 본문 필수", () => {
    open(2);
    fireEvent.click(screen.getByRole("button", { name: "등록" }));
    expect(svc.createNotice).not.toHaveBeenCalled();
    expect(screen.getByText("제목과 본문을 입력하세요.")).toBeInTheDocument();
  });

  it("저장 실패는 창 안에 남는다", async () => {
    vi.mocked(svc.createNotice).mockRejectedValue(new Error("x"));
    const onSaved = vi.fn();
    open(2, null, onSaved);
    fill("a", "b");
    fireEvent.click(screen.getByRole("button", { name: "등록" }));
    await waitFor(() => expect(svc.createNotice).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "등록" })).toBeInTheDocument();
  });

  it("본문은 16000자까지", () => {
    open(2);
    expect(screen.getByLabelText("본문")).toHaveAttribute("maxLength", "16000");
  });
});

describe("대상 앱이 차단된 업데이트 글", () => {
  const old: NoticeItem = {
    idx: 9, kind: 1, title: "옛 글", body: "본문", target: 2, target_team: null,
    apps: ["/old"], app_names: ["옛 앱"], author_name: null, created_at: "", updated_at: "",
  };

  it("고칠 수 없고 지우기만 된다", () => {
    expect(isLocked(old, APPS)).toBe(true);
    const onDelete = vi.fn();
    render(<NoticeDrawer notice={old} locked onClose={noop} onEdit={vi.fn()} onDelete={onDelete} />);
    expect(screen.getByText(/대상 앱이 차단되어 이 글은 고칠 수 없습니다/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "고치기" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    expect(onDelete).toHaveBeenCalled();
  });

  it("허용된 앱의 글은 고칠 수 있다", () => {
    expect(isLocked({ ...old, apps: ["/sample"] }, APPS)).toBe(false);
  });
});
