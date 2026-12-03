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

import { NoticeForm } from "../src/components/NoticeForm";

const APPS = [
  { path: "/sample", name: "샘플" },
  { path: "/build", name: "빌드" },
];

afterEach(cleanup);

function fill(title: string, body: string) {
  fireEvent.change(screen.getByLabelText("제목"), { target: { value: title } });
  fireEvent.change(screen.getByLabelText("본문"), { target: { value: body } });
}

describe("NoticeForm", () => {
  it("update kind shows single app select only", () => {
    render(<NoticeForm kind={1} apps={APPS} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("대상 앱")).toBeInstanceOf(HTMLSelectElement);
    expect(screen.queryByLabelText("전체")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("update submit sends one app", () => {
    const onSubmit = vi.fn();
    render(<NoticeForm kind={1} apps={APPS} onSubmit={onSubmit} />);
    fill("통계 메뉴 추가", "본문");
    fireEvent.change(screen.getByLabelText("대상 앱"), { target: { value: "/build" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSubmit).toHaveBeenCalledWith({
      kind: 1, title: "통계 메뉴 추가", body: "본문", target: 2, target_team: null, apps: ["/build"],
    });
  });

  it("notice kind team target requires team", () => {
    const onSubmit = vi.fn();
    render(<NoticeForm kind={2} apps={APPS} onSubmit={onSubmit} />);
    fill("점검", "본문");
    fireEvent.click(screen.getByLabelText("팀"));
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("팀을 선택하세요.")).toBeInTheDocument();
  });

  it("notice targets are everyone or team only (no app target)", () => {
    render(<NoticeForm kind={2} apps={APPS} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("전체")).toBeInTheDocument();
    expect(screen.getByLabelText("팀")).toBeInTheDocument();
    expect(screen.queryByLabelText("앱")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("notice team target sends the team", () => {
    const onSubmit = vi.fn();
    render(<NoticeForm kind={2} apps={APPS} onSubmit={onSubmit} />);
    fill(" 회의 안내 ", "금요일");
    fireEvent.click(screen.getByLabelText("팀"));
    fireEvent.click(screen.getByLabelText("Engine"));
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSubmit).toHaveBeenCalledWith({
      kind: 2, title: "회의 안내", body: "금요일", target: 3, target_team: "ENGINE", apps: [],
    });
  });

  it("notice default target is everyone", () => {
    const onSubmit = vi.fn();
    render(<NoticeForm kind={2} apps={APPS} onSubmit={onSubmit} />);
    fill("전체 공지", "b");
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSubmit).toHaveBeenCalledWith({
      kind: 2, title: "전체 공지", body: "b", target: 1, target_team: null, apps: [],
    });
  });

  it("requires title and body", () => {
    const onSubmit = vi.fn();
    render(<NoticeForm kind={2} apps={APPS} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("제목과 본문을 입력하세요.")).toBeInTheDocument();
  });

  it("update whose app is inactive is read-only but deletable", () => {
    const initial = {
      idx: 9, kind: 1 as const, title: "옛 글", body: "본문", target: 2 as const, target_team: null,
      apps: ["/old"], app_names: ["옛 앱"], author_name: null, created_at: "", updated_at: "",
    };
    const onDelete = vi.fn();
    render(<NoticeForm kind={1} apps={APPS} initial={initial} onSubmit={vi.fn()} onDelete={onDelete} />);
    expect(screen.getByText(/비활성 앱의 업데이트 내용은 수정할 수 없습니다/)).toBeInTheDocument();
    expect(screen.getByLabelText("제목")).toBeDisabled();
    expect(screen.getByLabelText("본문")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "저장" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    expect(onDelete).toHaveBeenCalled();
  });

  it("body is limited to 16000 characters", () => {
    render(<NoticeForm kind={2} apps={APPS} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("본문")).toHaveAttribute("maxLength", "16000");
  });
});
