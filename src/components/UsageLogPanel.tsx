import { BaseTable, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { PagedTable } from "@common/components/PagedTable";
import { SearchSelect } from "@common/components/SearchSelect";
import { Chip, StatusBadge } from "@common/components/StatusBadge";
import { TableBlock } from "@common/components/TableBlock";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import { defaultErrorText } from "@common/utils/errorText";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { exportUsageLogsCsv, getUsageDaily, getUsageKeys, getUsageLogs } from "../services/openapiService";
import type { OpenapiEndpoint, UsageDailyItem, UsageFilters, UsageKeyItem, UsageLogItem, UsageResult } from "../types/openapi";
import { downloadBlob, downloadCsv, toCsv, withBom } from "../utils/csv";
import { EChart, stackedBarOption } from "./EChart";
import { MONO, None, Note } from "./ui";

/** 처음 보는 기간 — 오늘까지 7일 */
const DEFAULT_DAYS = 7;
const LOG_PAGE_SIZE = 50;
/** 그래프 · 키별 합계 카드 높이 */
const SUMMARY_H = 214;
const CHART_H = SUMMARY_H - 2 - 44 - 8;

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

/** 카드 머리 줄 — 제목 · 작은 설명 | 오른쪽 단추 */
function CardHead({ title, hint, actions }: { title: string; hint?: ReactNode; actions?: ReactNode }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  return (
    <div style={{ flex: "0 0 44px", display: "flex", alignItems: "center", gap: "10px", padding: "0 16px", borderBottom: `1px solid ${c.border}`, minWidth: 0 }}>
      <b style={{ fontWeight: 600, color: c.text, whiteSpace: "nowrap" }}>{title}</b>
      {hint && <span style={{ color: c.textMuted, fontSize: theme.fontSize.sm, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{hint}</span>}
      <span style={{ flex: 1 }} />
      {actions}
    </div>
  );
}

/** 결과 칸 — 2xx·3xx 성공(초록), 429 한도 초과(빨강), 그 밖은 오류(주황) */
function ResultBadge({ status, code }: { status: number; code: string | null }) {
  const text = code ? `${status} ${code}` : String(status);
  const tone = status < 400 ? "success" : status === 429 ? "danger" : "warning";
  return <StatusBadge tone={tone}>{text}</StatusBadge>;
}

/**
 * 앱 관리 → API 관리 → 사용 로그 — 카드(탭 · 거르기) / 일별 호출 | 키별 합계 / 호출 기록.
 * 화면 전체는 스크롤하지 않고 호출 기록 표가 남는 높이를 채운다 (BE openapi-service /api/openapi/usage/*)
 */
export function UsageLogPanel({ endpoints, tabs }: { endpoints: OpenapiEndpoint[]; tabs: ReactNode }) {
  const { theme, isDarkMode } = useThemeStore();
  const c = theme.colors;
  const [range] = useState(defaultRange);
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const [keyIdx, setKeyIdx] = useState("");
  const [endpointKey, setEndpointKey] = useState("");
  const [result, setResult] = useState<"" | UsageResult>("");
  const [reload, setReload] = useState(0);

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
  }, [from, to, filters.key_idx, filters.endpoint_key, rangeOk, reload]);

  useEffect(() => {
    if (!rangeOk) return undefined;
    let alive = true;
    getUsageKeys({ from, to, endpoint_key: filters.endpoint_key })
      .then((items) => alive && setKeyTotals(items))
      .catch(() => alive && setLoadError("사용 로그를 불러오지 못했습니다."));
    return () => {
      alive = false;
    };
  }, [from, to, filters.endpoint_key, rangeOk, reload]);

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
        { name: "성공", color: c.success, data: pick("ok") },
        { name: "오류", color: c.warning, data: pick("err") },
        { name: "한도 초과", color: c.danger, data: pick("limited") },
      ],
    );
  }, [daily, days, theme, c]);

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
      setCsvError(`CSV 를 받지 못했습니다 — ${defaultErrorText(e)}`);
    } finally {
      setCsvBusy(false);
    }
  };

  // ── 표 ──
  const tabular: CSSProperties = { fontVariantNumeric: "tabular-nums" };
  const keyColumns = useMemo<TableColumn<UsageKeyItem>[]>(
    () => [
      { key: "key_name", label: "키", render: (k) => keyLabel(k.key_idx, k.key_name) },
      { key: "owner_id", label: "주인", width: "120px", render: (k) => (k.owner_id ? <span title={k.owner_name ?? undefined} style={{ fontFamily: MONO, fontSize: theme.fontSize.sm }}>{k.owner_id}</span> : <None />) },
      { key: "total", label: "호출", width: "64px", align: "right", render: (k) => <span style={tabular}>{num(k.total)}</span> },
      { key: "ok", label: "성공", width: "64px", align: "right", render: (k) => <span style={tabular}>{num(k.ok)}</span> },
      { key: "err", label: "오류", width: "56px", align: "right", render: (k) => <span style={tabular}>{num(k.err)}</span> },
      { key: "limited", label: "한도 초과", width: "80px", align: "right", render: (k) => <span style={tabular}>{num(k.limited)}</span> },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme],
  );
  const logColumns = useMemo<TableColumn<UsageLogItem>[]>(
    () => [
      { key: "called_at", label: "시각", width: "160px", muted: true, render: (r) => r.called_at.slice(0, 19).replace("T", " ") },
      { key: "key_name", label: "키", width: "170px", render: (r) => keyLabel(r.key_idx, r.key_name) },
      // 호출 줄은 키 주인, 설정 줄은 바꾼 사람
      { key: "user_id", label: "사용자", width: "80px", render: (r) => r.user_id ?? <None /> },
      { key: "method", label: "메서드", width: "70px", render: (r) => (r.kind === 1 ? <Chip>설정</Chip> : <span style={{ fontFamily: MONO, fontSize: theme.fontSize.sm }}>{r.method}</span>) },
      {
        key: "path",
        label: "엔드포인트",
        render: (r) => (r.kind === 1 ? r.note ?? r.path : <span style={{ fontFamily: MONO, fontSize: theme.fontSize.sm }}>{r.path}</span>),
      },
      { key: "status", label: "결과", width: "130px", render: (r) => (r.kind === 1 ? <None /> : <ResultBadge status={r.status} code={r.code} />) },
      { key: "duration_ms", label: "걸린 시간", width: "84px", align: "right", render: (r) => <span style={tabular}>{(r.duration_ms / 1000).toFixed(2)}s</span> },
      { key: "ip", label: "요청 IP", width: "116px", render: (r) => <span style={{ fontFamily: MONO, fontSize: theme.fontSize.sm }}>{r.ip}</span> },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme],
  );

  const legend = (
    <span style={{ display: "inline-flex", gap: "10px", fontSize: theme.fontSize.sm, color: c.textSecondary }}>
      {[
        ["성공", c.success],
        ["오류", c.warning],
        ["한도 초과", c.danger],
      ].map(([label, color]) => (
        <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
          <span style={{ width: "10px", height: "10px", borderRadius: "2px", backgroundColor: color }} />
          {label}
        </span>
      ))}
    </span>
  );
  const dateStyle: CSSProperties = {
    height: "36px",
    padding: "0 8px",
    boxSizing: "border-box",
    borderRadius: theme.radius.sm,
    border: `1px solid ${c.border}`,
    fontFamily: theme.fontFamily,
    fontSize: theme.fontSize.base,
    color: c.text,
    backgroundColor: c.surface,
    colorScheme: isDarkMode ? "dark" : "light",
  };
  const refreshAll = () => {
    setReload((k) => k + 1);
    void nav.refresh();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1, minHeight: 0, minWidth: 0 }}>
      <TableBlock style={{ flex: "none" }}>
        {tabs}
        <div data-guide="api-usage-filter" style={{ height: "56px", display: "flex", alignItems: "center", gap: "8px", padding: "0 16px" }}>
          <input type="date" aria-label="시작일" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} style={dateStyle} />
          <span style={{ color: c.textMuted }}>~</span>
          <input type="date" aria-label="종료일" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} style={dateStyle} />
          <SearchSelect aria-label="키" value={keyIdx} onChange={(e) => setKeyIdx(e.target.value)} style={{ width: "180px" }}>
            <option value="">키 전체</option>
            {(keyTotals ?? []).map((k) => (
              <option key={k.key_idx} value={k.key_idx}>
                {keyLabel(k.key_idx, k.key_name)}{k.owner_id ? ` (${k.owner_id})` : ""}
              </option>
            ))}
          </SearchSelect>
          <SearchSelect aria-label="엔드포인트" value={endpointKey} onChange={(e) => setEndpointKey(e.target.value)} style={{ width: "180px" }}>
            <option value="">엔드포인트 전체</option>
            {endpoints.map((ep) => (
              <option key={ep.endpoint_key} value={ep.endpoint_key}>{ep.name}</option>
            ))}
          </SearchSelect>
          <SearchSelect aria-label="결과" value={result} onChange={(e) => setResult(e.target.value as "" | UsageResult)} style={{ width: "140px" }}>
            <option value="">결과 전체</option>
            {RESULT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </SearchSelect>
          {!rangeOk && <span style={{ color: c.danger, fontSize: theme.fontSize.sm }}>시작일이 종료일보다 늦습니다.</span>}
          {loadError && <span style={{ color: c.danger, fontSize: theme.fontSize.sm }}>{loadError}</span>}
          <span style={{ flex: 1 }} />
          <Button variant="ghost" size="sm" icon="update" onClick={refreshAll} disabled={nav.loading}>새로고침</Button>
        </div>
      </TableBlock>

      <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: "16px", flex: `0 0 ${SUMMARY_H}px`, minWidth: 0 }}>
        <TableBlock guide="api-usage-chart" style={{ minWidth: 0 }}>
          <CardHead
            title="일별 호출"
            hint="일별 합계는 90일보다 오래 남습니다"
            actions={<>{legend}<Button variant="secondary" size="sm" onClick={downloadDaily} disabled={daily === null}>CSV</Button></>}
          />
          <div style={{ padding: "4px 8px 0" }}>
            <EChart option={option} height={CHART_H} />
          </div>
        </TableBlock>
        <TableBlock guide="api-usage-keys" style={{ minWidth: 0 }}>
          <CardHead title="키별 합계" hint="기간 안" />
          <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
            <BaseTable items={keyTotals ?? []} columns={keyColumns} rowKey={(k) => k.key_idx} stickyHeader />
            {keyTotals !== null && keyTotals.length === 0 && (
              <p style={{ margin: 0, padding: "24px 16px", textAlign: "center", color: c.textMuted, fontSize: theme.fontSize.sm }}>이 기간에 호출이 없습니다.</p>
            )}
          </div>
        </TableBlock>
      </div>

      <PagedTable
        guide="api-usage-logs"
        nav={nav}
        columns={logColumns}
        rowKey={(r) => r.idx}
        error={nav.error}
        onRetry={() => void nav.refresh()}
        empty="호출 기록이 없습니다."
        emptyHint="기간을 넓히거나 거르기를 풀어 보세요."
        dense
        toolbar={
          <>
            <CardHead
              title="호출 기록"
              hint={'최신순 · 50줄씩 · 90일 보관 · 설정 바꾼 일도 "설정" 줄로'}
              actions={<Button variant="secondary" size="sm" onClick={() => void downloadLogs()} disabled={csvBusy || !rangeOk} busy={csvBusy} busyLabel="받는 중…">CSV</Button>}
            />
            {csvError && <Note tone="danger" style={{ margin: "8px 16px", flex: "none" }}>{csvError}</Note>}
          </>
        }
      />
    </div>
  );
}

export default UsageLogPanel;
