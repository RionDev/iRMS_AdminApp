/**
 * 관리자 앱 기능 키 — BE user_service / app_service src/features.py 와 같은 값.
 * 관리자가 admin 앱 → 앱 상세 → 기능 권한에서 기능별 최소 등급·허용 팀을 정한다.
 * 화면은 useFeatures(ADMIN_APP).can(키) 로 메뉴·버튼을 숨기고, 실제 차단은 BE 가 한다.
 */
export const ADMIN_APP = "/admin";

export const AdminFeature = {
  USER_VIEW: "user_view",
  USER_APPROVE: "user_approve",
  USER_MANAGE: "user_manage",
  APP_MANAGE: "app_manage",
  /** 공지사항·업데이트 내용 작성 — BE notice_service (기본 Admin 전용) */
  NOTICE_MANAGE: "notice_manage",
  /** 공개 API 엔드포인트·전체 키 관리 — BE openapi_service (기본 Admin 전용) */
  OPENAPI_MANAGE: "openapi_manage",
  /** 무제한 API 키 만들기 — 프로필 → API 키 관리(common ApiKeyModal)에서 체크로, BE auth_service 가 확인 (등록은 openapi_service, 기본 시스템 관리자만, min_role 0). 이 앱 화면에서는 쓰지 않는다 */
  OPENAPI_UNLIMITED: "openapi_unlimited",
  /** API 사용 로그 보기 (일별 · 키별 · 호출 기록 · CSV) — BE openapi_service (기본 Admin 이상) */
  OPENAPI_USAGE: "openapi_usage",
} as const;
