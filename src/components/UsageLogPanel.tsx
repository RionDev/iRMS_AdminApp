import { BaseTable, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { Pagination } from "@common/components/Pagination";
import { SearchSelect } from "@common/components/SearchSelect";
import { TableEmptyState } from "@common/components/TableEmptyState";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import axios from "axios";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { exportUsageLogsCsv, getUsageDaily, getUsageKeys, getUsageLogs } from "../services/openapiService";
import type { OpenapiEndpoint, UsageDailyItem, UsageFilters, UsageKeyItem, UsageLogItem, UsageResult } from "../types/openapi";
import { downloadBlob, downloadCsv, toCsv, withBom } from "../utils/csv";
import { Badge } from "./Badge";
import { EChart, stackedBarOption } from "./EChart";

/** 처음 보는 기간 — 오늘까지 7일 */
const DEFAULT_DAYS = 7;
const LOG_PAGE_SIZE = 50;
const CHART_H = 180;

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const num = (n: number) => n.toLocaleString("ko-KR");

export function defaultRange(today = new Date()): { from: string; to: string } {
  const from = new Date(today);
  from.setDate(from.getDate() - (DEFAULT_DAYS - 1));
  return { from: ymd(from), to: ymd(today) };
}

/** from~to 의 모든 날짜 (YYYY-MM-DD). 빈 날도 0 막대로 보이게 */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const d = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isNaN(d.getTime()) || Number.isNaN(end.getTime())) return out;
  while (d <= end && out.length < 1000) {
    out.push(ymd(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/** 키 이름 — 모르는 키(key_idx null · 0), 지워진 키(이름 null) */
const keyLabel = (idx: number | null, name: string | null) => name ?? (idx ? `지워진 키 #${idx}` : "모르는 키");

const RESULT_OPTIONS: ReadonlyArray<{ value: UsageResult; label: string }> = [
  { value: "ok", label: "성공" },
  { value: "error", label: "오류(4xx · 5xx)" },
  { value: "limited", label: "한도 초과(429)" },
];

function Card({ title, actions, children, guide }: { title: string; actions?: ReactNode; children: ReactNode; guide?: string }) {
  const { theme } = useThemeStore();
  return (
    <section
      data-guide={guide}
      style={{
        backgroundColor: theme.colors.surface,
        border: `1px solid ${theme.colors.border}`,
        borderRadius: theme.radius.md,
        boxShadow: theme.shadow.card,
        padding: "16px 20px",
        marginBottom: "16px",
        color: theme.colors.text,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px" }}>
        <h3 style={{ margin: 0, fontSize: theme.fontSize.base, fontWeight: 700, flex: 1 }}>{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  );
}

function errorText(e: unknown, fallback: string): string {
  if (axios.isAxiosError(e)) {
    const detail = e.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }
  return fallback;
}

/** 결과 칸 — 2xx·3xx 성공, 429 한도 초과, 그 밖은 오류 */
function ResultBadge({ status, code }: { status: number; code: string | null }) {
  const text = code ? `${status} ${code}` : String(status);
  const tone = status < 400 ? "success" : status === 429 ? "danger" : "warning";
  return <Badge tone={tone}>{text}</Badge>;
}

/** 앱 관리 → API 관리 → 사용 로그 — 일별 그래프 · 키별 합계 · 호출 기록 (BE openapi-service /api/openapi/usage/*) */
export function UsageLogPanel({ endpoints }: { endpoints: OpenapiEndpoint[] }) {
  const { theme, isDarkMode } = useThemeStore();
  const [range] = useState(defaultRange);
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const [keyIdx, setKeyIdx] = useState("");
  const [endpointKey, setEndpointKey] = useState("");
  const [result, setResult] = useState<"" | UsageResult>("");

  const filters = useMemo<UsageFilters>(
    () => ({
      from,
      to,
      key_idx: keyIdx ? Number(keyIdx) : undefined,
      endpoint_key: endpointKey || undefined,
      result: result || undefined,
    }),
    [from, to, keyIdx, endpointKey, result],
  );
  const filterKey = JSON.stringify(filters);
  const rangeOk = from !== "" && to !== "" && from <= to;

  // ── 일별 · 키별 ──
  const [daily, setDaily] = useState<UsageDailyItem[] | null>(null);
  const [keyTotals, setKeyTotals] = useState<UsageKeyItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);

  useEffect(() => {
    if (!rangeOk) return undefined;
    let alive = true;
    // 일별 그래프는 성공 · 오류 · 한도 초과를 다 보여 주므로 결과 거르기는 쓰지 않는다
    getUsageDaily({ from, to, key_idx: filters.key_idx, endpoint_key: filters.endpoint_key })
      .then((items) => alive && (setDaily(items), setLoadError(null)))
      .catch(() => alive && setLoadError("사용 로그를 불러오지 못했습니다."));
    return () => {
      alive = false;
    };
  }, [from, to, filters.key_idx, filters.endpoint_key, rangeOk]);

  useEffect(() => {
    if (!rangeOk) return undefined;
    let alive = true;
    getUsageKeys({ from, to, endpoint_key: filters.endpoint_key })
      .then((items) => alive && setKeyTotals(items))
      .catch(() => alive && setLoadError("사용 로그를 불러오지 못했습니다."));
    return () => {
      alive = false;
    };
  }, [from, to, filters.endpoint_key, rangeOk]);

  // ── 호출 기록 ──
  const fetcher = useCallback(
    (cursor: string | undefined, snapshotIdx: number | undefined, size: number) => getUsageLogs(filters, cursor, snapshotIdx, size),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey],
  );
  const nav = usePagedNav<UsageLogItem>({ fetcher, size: LOG_PAGE_SIZE, deps: [filterKey] });

  // ── 그래프 ──
  const days = useMemo(() => daysBetween(from, to), [from, to]);
  const option = useMemo(() => {
    const byDay = new Map((daily ?? []).map((d) => [d.day.slice(0, 10), d]));
    const pick = (k: "ok" | "err" | "limited") => days.map((d) => byDay.get(d)?.[k] ?? 0);
    return stackedBarOption(
      theme,
      days.map((d) => d.slice(5)),
      [
        { name: "성공", color: theme.colors.success, data: pick("ok") },
        { name: "오류", color: theme.colors.warning, data: pick("err") },
        { name: "한도 초과", color: theme.colors.danger, data: pick("limited") },
      ],
    );
  }, [daily, days, theme]);

  const downloadDaily = () => {
    const byDay = new Map((daily ?? []).map((d) => [d.day.slice(0, 10), d]));
    const rows = days.map((d) => {
      const r = byDay.get(d);
      return [d, r?.ok ?? 0, r?.err ?? 0, r?.limited ?? 0];
    });
    downloadCsv(`api-usage-daily-${from}-${to}.csv`, toCsv(["날짜", "성공", "오류", "한도 초과"], rows));
  };

  const downloadLogs = async () => {
    setCsvBusy(true);
    setCsvError(null);
    try {
      const { blob, filename } = await exportUsageLogsCsv(filters);
      downloadBlob(filename, await withBom(blob));
    } catch (e) {
      setCsvError(errorText(e, "CSV 를 받지 못했습니다. 잠시 후 다시 시도하세요."));
    } finally {
      setCsvBusy(false);
    }
  };

  // ── 표 ──
  const keyColumns = useMemo<TableColumn<UsageKeyItem>[]>(
    () => [
      { key: "key_name", label: "키", render: (k) => keyLabel(k.key_idx, k.key_name) },
      { key: "owner_id", label: "주인", render: (k) => k.owner_id ?? "-" },
      { key: "total", label: "호출", render: (k) => num(k.total) },
      { key: "ok", label: "성공", render: (k) => num(k.ok) },
      { key: "err", label: "오류", render: (k) => num(k.err) },
      { key: "limited", label: "한도 초과", render: (k) => num(k.limited) },
    ],
    [],
  );
  const mono: CSSProperties = { fontFamily: "ui-monospace, Menlo, monospace", fontSize: theme.fontSize.sm };
  const logColumns = useMemo<TableColumn<UsageLogItem>[]>(
    () => [
      { key: "called_at", label: "시각", render: (r) => r.called_at.slice(5, 19).replace("T", " ") },
      { key: "key_name", label: "키", render: (r) => keyLabel(r.key_idx, r.key_name) },
      // 호출 줄은 키 주인, 설정 줄은 바꾼 사람
      { key: "user_id", label: "사용자", render: (r) => r.user_id ?? "-" },
      { key: "method", label: "메서드", render: (r) => (r.kind === 1 ? <Badge tone="primary">설정</Badge> : r.method) },
      {
        key: "path",
        label: "엔드포인트",
        render: (r) => (r.kind === 1 ? r.note ?? r.path : <span style={mono}>{r.path}</span>),
      },
      { key: "status", label: "결과", render: (r) => <ResultBadge status={r.status} code={r.code} /> },
      { key: "duration_ms", label: "걸린 시간", render: (r) => `${(r.duration_ms / 1000).toFixed(2)}s` },
      { key: "ip", label: "요청 IP" },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme],
  );

  const legend = (
    <div style={{ display: "flex", gap: "12px", fontSize: theme.fontSize.sm, color: theme.colors.textMuted }}>
      {[
        ["성공", theme.colors.success],
        ["오류", theme.colors.warning],
        ["한도 초과", theme.colors.danger],
      ].map(([label, color]) => (
        <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
          <span style={{ width: "10px", height: "10px", borderRadius: "2px", backgroundColor: color }} />
          {label}
        </span>
      ))}
    </div>
  );
  const dateStyle: CSSProperties = {
    padding: "7px 8px",
    borderRadius: theme.radius.sm,
    border: `1px solid ${theme.colors.border}`,
    fontFamily: theme.fontFamily,
    fontSize: theme.fontSize.base,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
    colorScheme: isDarkMode ? "dark" : "light",
  };
  const note: CSSProperties = { margin: "8px 0 0", fontSize: theme.fontSize.sm, color: theme.colors.textMuted };

  return (
    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      <Card title="일별 호출" actions={<>{legend}<Button type="button" variant="secondary" style={{ padding: "4px 12px", fontSize: theme.fontSize.sm }} onClick={downloadDaily} disabled={daily === null}>CSV</Button></>} guide="api-usage-chart">
        <div data-guide="api-usage-filter" style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", marginBottom: "12px" }}>
          <input type="date" aria-label="시작일" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} style={dateStyle} />
          <span style={{ color: theme.colors.textMuted }}>~</span>
          <input type="date" aria-label="종료일" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} style={dateStyle} />
          <SearchSelect aria-label="키" value={keyIdx} onChange={(e) => setKeyIdx(e.target.value)}>
            <option value="">키 전체</option>
            {(keyTotals ?? []).map((k) => (
              <option key={k.key_idx} value={k.key_idx}>
                {keyLabel(k.key_idx, k.key_name)}{k.owner_id ? ` (${k.owner_id})` : ""}
              </option>
            ))}
          </SearchSelect>
          <SearchSelect aria-label="엔드포인트" value={endpointKey} onChange={(e) => setEndpointKey(e.target.value)}>
            <option value="">엔드포인트 전체</option>
            {endpoints.map((ep) => (
              <option key={ep.endpoint_key} value={ep.endpoint_key}>
                {ep.name}
              </option>
            ))}
          </SearchSelect>
          <SearchSelect aria-label="결과" value={result} onChange={(e) => setResult(e.target.value as "" | UsageResult)}>
            <option value="">결과 전체</option>
            {RESULT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SearchSelect>
        </div>
        {!rangeOk && <p style={{ ...note, color: theme.colors.danger }}>시작일이 종료일보다 늦습니다.</p>}
        {loadError && <p style={{ ...note, color: theme.colors.danger }}>{loadError}</p>}
        <EChart option={option} height={CHART_H} />
        <p style={note}>일별 합계는 90일보다 오래 남습니다. 호출 하나하나는 90일 보관합니다.</p>
      </Card>

      <Card title="키별 합계 (기간)" guide="api-usage-keys">
        <BaseTable items={keyTotals ?? []} columns={keyColumns} rowKey={(k) => k.key_idx} />
        {keyTotals !== null && keyTotals.length === 0 && <TableEmptyState>이 기간에 호출이 없습니다.</TableEmptyState>}
      </Card>

      <Card
        title="호출 기록"
        guide="api-usage-logs"
        actions={
          <Button type="button" variant="secondary" style={{ padding: "4px 12px", fontSize: theme.fontSize.sm }} onClick={() => void downloadLogs()} disabled={csvBusy || !rangeOk}>
            {csvBusy ? "받는 중..." : "CSV"}
          </Button>
        }
      >
        {csvError && <p style={{ ...note, margin: "0 0 8px", color: theme.colors.danger }}>{csvError}</p>}
        <BaseTable items={nav.items} columns={logColumns} rowKey={(r) => r.idx} />
        {nav.loading && nav.items.length === 0 && <TableEmptyState>로딩 중...</TableEmptyState>}
        {!nav.loading && nav.items.length === 0 && <TableEmptyState>호출 기록이 없습니다.</TableEmptyState>}
        <Pagination
          page={nav.page}
          totalPages={nav.totalPages}
          total={nav.total}
          totalCapped={nav.totalCapped}
          hasPrev={nav.hasPrev}
          hasNext={nav.hasNext}
          onPrev={nav.prev}
          onNext={nav.next}
          loading={nav.loading}
        />
        <p style={note}>최신순 · 50줄씩. CSV 는 지금 거르기 그대로 최신 10,000줄까지입니다. 설정 변경(무제한 켜기 · 끄기, 폐기)도 같은 기록에 "설정" 줄로 남습니다(결과로 거르면 빠짐).</p>
      </Card>
    </div>
  );
}

export default UsageLogPanel;
