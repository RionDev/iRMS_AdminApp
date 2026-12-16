/**
 * 최소 등급(min_role idx) — 앱 · 기능 · 공개 API 공통.
 * 0:시스템 관리자 전용(DB 시드로만), 1:ADMIN, 2:LEAD, 3:MEMBER, 4:GUEST(=전체).
 * 웹에서 고를 수 있는 값은 1~4 뿐이다 (BE 검증도 ge=1). 0 은 보여 주기만 하고 바꾸지 않는다.
 */
export const SYSTEM_MIN_ROLE = 0;

export const MIN_ROLE_LABEL: Record<number, string> = {
  0: "시스템 관리자만",
  1: "관리자 이상",
  2: "리드 이상",
  3: "멤버 이상",
  4: "전체",
};

/** 웹에서 고를 수 있는 최소 등급 (0 없음) */
export const MIN_ROLE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [1, 2, 3, 4].map((v) => ({
  value: String(v),
  label: MIN_ROLE_LABEL[v],
}));

export const minRoleLabel = (v: number): string => MIN_ROLE_LABEL[v] ?? String(v);

/** 0(시스템 관리자 전용)이면 웹에서 바꾸지 않는다 */
export const isSystemOnly = (v: number | string): boolean => Number(v) === SYSTEM_MIN_ROLE;
