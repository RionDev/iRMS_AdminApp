import { useThemeStore } from "@common/stores/themeStore";
import type { ReactNode } from "react";

export type BadgeTone = "primary" | "success" | "warning" | "danger" | "muted";

/** 작은 둥근 배지 — 테마 색 토큰에 옅은 배경 (라이트 · 다크 공통) */
export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  const { theme } = useThemeStore();
  const color = tone === "muted" ? theme.colors.textMuted : theme.colors[tone];
  return (
    <span
      data-badge
      style={{
        display: "inline-block",
        padding: "1px 8px",
        borderRadius: "999px",
        fontSize: theme.fontSize.sm,
        lineHeight: 1.6,
        whiteSpace: "nowrap",
        color,
        // 토큰 hex 에 알파(약 12%)를 붙여 옅은 배경
        backgroundColor: `${color}1f`,
      }}
    >
      {children}
    </span>
  );
}
