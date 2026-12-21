import { useThemeStore } from "@common/stores/themeStore";

export type ApiTab = "endpoints" | "keys" | "logs";
export const API_TABS_H = 40;

/** API 관리 카드 맨 위 탭 — API n · 키 n · 사용 로그 (업데이트 앱 로그 탭과 같은 모양) */
export function ApiTabs({ tab, onChange, counts, showLogs }: { tab: ApiTab; onChange: (t: ApiTab) => void; counts: { endpoints?: number; keys?: number }; showLogs: boolean }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const items: { key: ApiTab; label: string; count?: number }[] = [
    { key: "endpoints", label: "API", count: counts.endpoints },
    { key: "keys", label: "키", count: counts.keys },
    ...(showLogs ? [{ key: "logs" as const, label: "사용 로그" }] : []),
  ];
  return (
    <div role="tablist" data-guide="api-tabs" style={{ flex: `0 0 ${API_TABS_H}px`, display: "flex", gap: "4px", padding: "0 12px", borderBottom: `1px solid ${c.border}` }}>
      {items.map((t) => {
        const on = t.key === tab;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            style={{
              height: `${API_TABS_H}px`,
              padding: "0 12px",
              border: "none",
              borderBottom: `2px solid ${on ? c.primary : "transparent"}`,
              marginBottom: "-1px",
              background: "none",
              color: on ? c.primarySoftText : c.textSecondary,
              fontWeight: on ? 600 : 400,
              fontFamily: theme.fontFamily,
              fontSize: theme.fontSize.base,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            {t.label}
            {t.count !== undefined && <span style={{ color: c.textMuted, fontVariantNumeric: "tabular-nums", fontWeight: 400 }}>{t.count.toLocaleString("ko-KR")}</span>}
          </button>
        );
      })}
    </div>
  );
}
