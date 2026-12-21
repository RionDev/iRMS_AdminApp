import { Button } from "@common/components/Button";
import { StatusBadge } from "@common/components/StatusBadge";
import { useThemeStore } from "@common/stores/themeStore";
import { useEffect, useState } from "react";
import { minRoleLabel } from "../constants/minRole";
import { getAppFeatures } from "../services/appService";
import type { AdminApp, AppFeature } from "../types/app";
import { appTeamLabel, FeatureEditModal } from "./AppDialogs";
import { DrawerShell, KV, MONO, Note, SectionTitle } from "./ui";

export function AppStateBadge({ app }: { app: AdminApp }) {
  return app.is_active ? <StatusBadge tone="success">허용</StatusBadge> : <StatusBadge tone="danger">차단</StatusBadge>;
}

/**
 * 앱 보기 서랍(600) — 위에 앱 설정, 아래 기능 권한 표 한 장. 기능 줄을 누르면 작은 창에서 고친다.
 * 앱 고치기 · 지우기는 아래 [고치기] 창.
 */
export function AppDrawer({ app, onClose, onEdit }: { app: AdminApp; onClose: () => void; onEdit: () => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const [features, setFeatures] = useState<AppFeature[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AppFeature | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    setError(null);
    getAppFeatures(app.idx)
      .then((list) => alive && setFeatures(list))
      .catch(() => alive && setError("기능 목록을 불러오지 못했습니다."));
    return () => { alive = false; };
  }, [app.idx, reload]);

  const cell = { padding: "0 12px", height: "40px", borderBottom: `1px solid ${c.borderSubtle}`, textAlign: "left" as const, whiteSpace: "nowrap" as const, overflow: "hidden", textOverflow: "ellipsis" };
  return (
    <DrawerShell
      title={app.name}
      badge={<AppStateBadge app={app} />}
      onClose={onClose}
      footer={
        <>
          <span style={{ flex: 1 }} />
          <Button variant="ghost" onClick={onClose}>닫기</Button>
          <Button onClick={onEdit}>고치기</Button>
        </>
      }
    >
      <KV
        labelWidth={72}
        rows={[
          ["경로", <span style={{ fontFamily: MONO }}>{app.path}</span>],
          ["최소 등급", minRoleLabel(app.min_role)],
          ["허용 팀", appTeamLabel(app.team)],
        ]}
      />
      <SectionTitle title="기능 권한" hint="앱에 들어온 사람 중에서 기능마다 다시 제한합니다 · 줄을 눌러 고침" />
      {error && (
        <Note tone="danger" style={{ marginBottom: "8px" }}>
          {error} <button type="button" onClick={() => setReload((k) => k + 1)} style={{ border: "none", background: "none", color: "inherit", textDecoration: "underline", cursor: "pointer", fontFamily: theme.fontFamily, fontSize: "inherit", padding: 0 }}>다시 시도</button>
        </Note>
      )}
      {!error && features === null && <p style={{ color: c.textMuted, fontSize: theme.fontSize.sm, margin: 0 }}>불러오는 중…</p>}
      {features !== null && features.length === 0 && <p style={{ color: c.textMuted, fontSize: theme.fontSize.sm, margin: 0 }}>이 앱에 등록된 기능이 없습니다.</p>}
      {features !== null && features.length > 0 && (
        <table style={{ width: "100%", tableLayout: "fixed", borderCollapse: "collapse", border: `1px solid ${c.border}`, fontSize: theme.fontSize.base }}>
          <colgroup><col /><col style={{ width: "160px" }} /><col style={{ width: "100px" }} /><col style={{ width: "72px" }} /></colgroup>
          <thead>
            <tr style={{ background: c.tableHead, color: c.textSecondary, fontSize: theme.fontSize.sm }}>
              <th style={{ ...cell, fontWeight: 500 }}>기능</th>
              <th style={{ ...cell, fontWeight: 500 }}>키</th>
              <th style={{ ...cell, fontWeight: 500 }}>최소 등급</th>
              <th style={{ ...cell, fontWeight: 500 }}>허용 팀</th>
            </tr>
          </thead>
          <tbody>
            {features.map((f) => (
              <tr
                key={f.idx}
                className="irms-row irms-row-click"
                aria-selected={editing?.idx === f.idx}
                tabIndex={0}
                onClick={() => setEditing(f)}
                onKeyDown={(e) => { if (e.key === "Enter") setEditing(f); }}
              >
                <td style={cell} title={f.name}>{f.name}</td>
                <td style={{ ...cell, fontFamily: MONO, color: c.textMuted, fontSize: theme.fontSize.sm }} title={f.feature_key}>{f.feature_key}</td>
                <td style={cell}>{minRoleLabel(f.min_role)}</td>
                <td style={cell}>{appTeamLabel(f.team)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p style={{ color: c.textMuted, fontSize: theme.fontSize.sm, margin: "8px 0 0" }}>새로 추가된 기능은 열어 주기 전까지 관리자만 씁니다.</p>
      <FeatureEditModal
        app={app}
        feature={editing}
        onClose={() => setEditing(null)}
        onSaved={(nf) => { setFeatures((prev) => prev?.map((x) => (x.idx === nf.idx ? nf : x)) ?? null); setEditing(null); }}
      />
    </DrawerShell>
  );
}
