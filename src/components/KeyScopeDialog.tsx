import { ApiScopePicker } from "@common/components/ApiScopePicker";
import { Button } from "@common/components/Button";
import { Modal } from "@common/components/Modal";
import { useThemeStore } from "@common/stores/themeStore";
import { defaultErrorText } from "@common/utils/errorText";
import { type FormEvent, useEffect, useState } from "react";
import { getKeyScope, updateKeyScope } from "../services/openapiService";
import type { ApiKeyAdminItem, KeyScope } from "../types/openapi";
import { MONO, Note } from "./ui";

/**
 * 키 "쓸 수 있는 API" 바꾸기 창 — 키 탭 줄을 누르면 연다 (관리자 폐기한 키는 안 열림).
 * 고를 수 있는 것은 BE 가 내려 준 것: 키 주인 역할 · 팀으로 쓸 수 있는 API + 지금 범위에 있는 것.
 * "권한 밖"(주인이 못 쓰는데 범위에 있는 것)은 빼기만, "꺼짐" 은 API 를 다시 켜면 쓸 수 있다. 저장하면 다음 호출부터 바로 적용.
 */
export function KeyScopeDialog({ apiKey, onClose, onSaved }: { apiKey: ApiKeyAdminItem | null; onClose: () => void; onSaved: () => void }) {
  const { theme } = useThemeStore();
  const [scope, setScope] = useState<KeyScope | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!apiKey) return;
    let alive = true;
    setScope(null);
    setPicked([]);
    setLoadError(null);
    setError(null);
    getKeyScope(apiKey.idx)
      .then((s) => {
        if (!alive) return;
        setScope(s);
        setPicked(s.endpoints);
      })
      .catch((err) => alive && setLoadError(defaultErrorText(err)));
    return () => { alive = false; };
  }, [apiKey]);
  if (!apiKey) return null;

  const ordered = (scope?.choices ?? []).map((c) => c.key).filter((k) => picked.includes(k));
  const dirty = scope !== null && (ordered.length !== scope.endpoints.length || ordered.some((k, i) => k !== scope.endpoints[i]));
  const canSave = dirty && ordered.length > 0 && !busy;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError(null);
    try {
      await updateKeyScope(apiKey.idx, ordered);
      onSaved();
    } catch (err) {
      setError(defaultErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`쓸 수 있는 API — ${apiKey.name}`} maxWidth={640} staticBackdrop>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "14px", width: "min(592px, calc(90vw - 48px))" }}>
        <div style={{ fontSize: theme.fontSize.sm, color: theme.colors.textSecondary }}>
          주인 <b style={{ color: theme.colors.text, fontWeight: 500 }}>{apiKey.owner_name}</b>{" "}
          <span style={{ fontFamily: MONO, color: theme.colors.textMuted }}>{apiKey.owner_id}</span>
          <span style={{ margin: "0 8px", color: theme.colors.border }}>|</span>
          키 <span style={{ fontFamily: MONO }}>{apiKey.key_prefix}…</span>
        </div>
        {loadError ? (
          <Note tone="danger">{loadError}</Note>
        ) : (
          <ApiScopePicker
            choices={scope?.choices ?? []}
            picked={picked}
            onChange={setPicked}
            disabled={scope === null || busy}
            loading={scope === null}
            emptyText="이 키 주인이 쓸 수 있는 공개 API 가 없습니다."
          />
        )}
        <Note>
          저장하면 다음 호출부터 바로 적용됩니다. 키 주인의 역할 · 팀으로 쓸 수 없는 API 는 목록에 없고, "권한 밖" 은 빼기만 할 수 있습니다.
        </Note>
        {error && <Note tone="danger">{error}</Note>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" }}>
          <Button type="button" variant="secondary" onClick={onClose} autoFocus>취소</Button>
          <Button type="submit" disabled={!canSave} busy={busy} busyLabel="저장 중…">저장</Button>
        </div>
      </form>
    </Modal>
  );
}
