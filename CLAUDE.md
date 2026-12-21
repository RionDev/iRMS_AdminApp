# iRMS Admin App

관리자 앱. 계정(user-service) · 앱 권한(app-service) · 공지(notice-service) · 공개 API(openapi-service) 관리를 담당한다.

## 책임

- 회원 목록 조회 (`GET /api/user/users`)
- 회원 상세 수정 (`PUT /api/user/users/:idx`)
- 회원 삭제 (`DELETE /api/user/users/:idx`)
- 가입 승인 (`POST /api/user/approve`)
- 회원 등록 (`POST /api/user/register`)

## 공통 규칙

- 계층 분리: pages / components / services / types
- common 모듈은 `@common/` alias로 import
- API 호출은 services 파일에서만
- 인증 상태는 `useAuth` 훅으로만 접근
- 컴포넌트는 props 기반 순수 UI

## 고유 규칙

- 모든 페이지에 `useAppAccess("/admin")` 적용 — `apps` 테이블의 `/admin` 레코드 `min_role` 기준으로 접근 제어
- 메뉴·버튼은 기능 권한(`useFeatures("/admin")`, 키는 `src/features.ts`)으로 숨긴다 — 역할을 코드에 고정하지 않는다.
  `user_view`(계정 목록 — 활성·차단 함께, 상태 검색), `user_approve`(가입 승인), `user_manage`(계정 저장·삭제), `app_manage`(앱 관리), `notice_manage`(공지 — 업데이트 내용·공지사항, BE notice-service), `openapi_manage`(앱 관리 → API 관리 — 공개 API 엔드포인트·전체 키, BE openapi-service), `openapi_unlimited`(무제한 API 키 만들기 — 이 앱 화면에는 없음. 프로필 → API 키 관리(common `ApiKeyModal`)의 "무제한" 체크로, 기본 시스템 관리자만. API 관리 키 탭은 "한도" 칸에 무제한 배지만 보이고 바꿀 수 없다. "쓸 수 있는 API" 칸은 키 범위 — 모두면 "전체". 키 줄을 누르면 바꾸기 창(`KeyScopeDialog`, 관리자 폐기한 키는 안 열림)), `openapi_usage`(API 관리 → 사용 로그 탭). "앱 관리" 그룹은 메뉴가 하나라도 있으면 보인다. 실제 차단은 BE
- BE `user-service` (포트 8005) 엔드포인트만 대응
- 독립 실행 시 Vite dev server 포트 3002 사용
- 시스템 관리자(SYSTEM, role 0)는 DB 에서만 준다 — 계정 목록에 회색 칩 + 자물쇠로 보이고 서랍은 보기만(고치기 · 삭제 없음). 역할 선택지에 없음. 최소 등급 0("시스템 관리자만")은 표시만 하고 잠금, 저장 때 바뀐 칸만 보낸다 (`src/constants/minRole.ts`)
- 그래프는 echarts(패턴·샘플 앱과 같은 `EChart` 래퍼), 사용 로그 탭은 lazy 로 따로 받는다

## 화면 구성 (2026-12 개편)

| 메뉴 | 경로 | 화면 |
| ---- | ---- | ---- |
| 계정 관리 → 계정 목록 | `/users` | 숫자 칸 4개(전체 · 활성 · 승인 대기 · 차단) + 표 카드(검색 줄 · 상태 칩 전체/활성/차단). 줄 → 보기 서랍 → [고치기] 창 · 삭제는 빨간 확인 창 |
| 계정 관리 → 가입 승인 | `/approval` | 표 카드, 줄마다 [승인] (신청한 팀 · 역할 그대로) |
| 앱 관리 → 앱 목록 | `/apps` | 앱 허용 · 앱 차단을 합친 한 화면. 상태 칩 전체/허용/차단, [앱 등록]. 줄 → 서랍(600, 기능 권한 표) → 기능 줄 → 작은 창. `/apps-blocked` 는 `/apps` 로 보낸다 |
| 앱 관리 → API 관리 | `/apis` | 카드 안 탭 API n · 키 n · 사용 로그. API 줄 → 설정 창. 키 줄 → 쓸 수 있는 API 창(묶음별 고르기, 하나 이상). 사용 로그는 거르기 / 일별 호출 · 키별 합계 / 호출 기록 (화면 스크롤 없음) |
| 공지 → 업데이트 내용 · 공지사항 | `/notices/updates` · `/notices/notices` | 표 카드. 줄 → 보기 서랍(본문 그대로) → [고치기] 창(lg). 대상 앱이 차단된 업데이트 글은 지우기만 |

- 보기는 서랍, 고치기 · 등록은 창(Modal). 창의 첫 단추는 취소, 실패하면 창 안 빨간 상자로 남기고 닫지 않는다. 지우기 · 폐기는 빨간 확인 창(`ConfirmModal danger`), 브라우저 `confirm()` 쓰지 않는다
- 상태 말은 허용/차단(앱), 활성/차단/승인 대기(계정), 켜짐/꺼짐(API)으로 통일
- 앱 안 공통 조각은 `src/components/ui.tsx` (숫자 칸 · 띠 · 서랍 껍데기 · KV · Note · Field · RadioRow)

## 상세 정책

| 정책           | 경로                        | 내용                      |
| -------------- | --------------------------- | ------------------------- |
| 컴포넌트       | `common/docs/components.md` | 공통 UI 컴포넌트 사용법   |
| 인증           | `common/docs/auth.md`       | 토큰 관리, 인증 훅 사용법 |
| API 클라이언트 | `common/docs/api-client.md` | Axios 인스턴스, 인터셉터  |
| 상태 관리      | `common/docs/stores.md`     | Zustand store 규칙        |

## BE API 대응

| 서비스 함수   | 엔드포인트             | 메서드 | 권한       | BE 대응                      |
| ------------- | ---------------------- | ------ | ---------- | ---------------------------- |
| `register`    | `/api/user/register`   | POST   | 공개       | `service.py → register_user` |
| `approveUser` | `/api/user/approve`    | POST   | Lead/Admin | `service.py → approve_user`  |
| `getUsers`    | `/api/user/users`      | GET    | Lead/Admin | `service.py → get_users`     |
| `updateUser`  | `/api/user/users/:idx` | PUT    | Lead/Admin | `service.py → update_user`   |
| `deleteUser`  | `/api/user/users/:idx` | DELETE | Lead/Admin | `service.py → delete_user`   |
| `getAppFeatures`   | `/api/app/apps/:idx/features` | GET | Admin | app-service `list_app_features` — 앱 서랍 "기능 권한" 표 |
| `updateAppFeature` | `/api/app/features/:idx`      | PUT | Admin | app-service `update_feature` — 최소 등급·허용 팀만 |
| `getNotices`       | `/api/notice/notices?kind=`   | GET | notice_manage | notice-service — 업데이트 내용(1)·공지사항(2) 목록 |
| `createNotice` / `updateNotice` / `deleteNotice` | `/api/notice/notices[/:idx]` | POST/PUT/DELETE | notice_manage | notice-service — 받는 사람: 업데이트=앱 1개, 공지=전체/팀 |
| `getEndpoints` / `updateEndpoint` | `/api/openapi/endpoints[/:idx]` | GET/PUT | openapi_manage | openapi-service — 켜기·최소 등급·팀·이름·검색 최대 건수(업무 상한 없음, DB INT UNSIGNED 까지). 표는 메서드·전체 주소(접속 주소 기준) |
| `getKeys` / `revokeKey` | `/api/openapi/keys[/:idx]` | GET/DELETE | openapi_manage | openapi-service — 전체 키(`q` 검색, cursor, 한도·오늘 사용·무제한·쓸 수 있는 API `endpoints`/`endpoints_all`), 관리자 폐기 |
| `getKeyScope` / `updateKeyScope` | `/api/openapi/keys/:idx/scope` | GET/PUT | openapi_manage | 키 범위 — 고를 수 있는 것(주인 권한 안 + 지금 범위, note 꺼짐 · 권한 밖) · 통째로 바꾸기 |
| `getUsageLogs` / `exportUsageLogsCsv` | `/api/openapi/usage/logs[.csv]` | GET | openapi_usage | 호출 기록 cursor 50줄 / CSV 최대 10,000줄 (BOM 없으면 FE 가 붙임) |
| `getUsageDaily` / `getUsageKeys` | `/api/openapi/usage/daily`, `/usage/keys` | GET | openapi_usage | 일별 합계(그래프·CSV는 FE 에서 BOM) / 기간 키별 합계 |
