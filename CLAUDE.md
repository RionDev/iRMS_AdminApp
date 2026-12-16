# iRMS Admin App

관리자 앱. BE user-service 대응. 회원 목록 조회, 상세 수정/삭제, 가입 승인을 담당한다.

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
  `user_view`(계정 목록 — 활성·차단 함께, 상태 검색), `user_approve`(가입 승인), `user_manage`(계정 저장·삭제), `app_manage`(앱 관리), `notice_manage`(공지 — 업데이트 내용·공지사항, BE notice-service), `openapi_manage`(앱 관리 → API 관리 — 공개 API 엔드포인트·전체 키, BE openapi-service), `openapi_unlimited`(키 무제한 스위치 — 기본 시스템 관리자만, 없으면 흐리게·툴팁), `openapi_usage`(API 관리 → 사용 로그 탭). "앱 관리" 그룹은 메뉴가 하나라도 있으면 보인다. 실제 차단은 BE
- BE `user-service` (포트 8005) 엔드포인트만 대응
- 독립 실행 시 Vite dev server 포트 3002 사용
- 시스템 관리자(SYSTEM, role 0)는 DB 에서만 준다 — 계정 목록에 배지로 보이고 상세는 보기만(저장·삭제 없음). 역할 선택지에 없음. 최소 등급 0("시스템 관리자만")은 표시만 하고 잠금, 저장 때 바뀐 칸만 보낸다 (`src/constants/minRole.ts`)
- 그래프는 echarts(패턴·샘플 앱과 같은 `EChart` 래퍼), 사용 로그 탭은 lazy 로 따로 받는다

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
| `getAppFeatures`   | `/api/app/apps/:idx/features` | GET | Admin | app-service `list_app_features` — 앱 상세 "기능 권한" |
| `updateAppFeature` | `/api/app/features/:idx`      | PUT | Admin | app-service `update_feature` — 최소 등급·허용 팀만 |
| `getNotices`       | `/api/notice/notices?kind=`   | GET | notice_manage | notice-service — 업데이트 내용(1)·공지사항(2) 목록 |
| `createNotice` / `updateNotice` / `deleteNotice` | `/api/notice/notices[/:idx]` | POST/PUT/DELETE | notice_manage | notice-service — 받는 사람: 업데이트=앱 1개, 공지=전체/팀 |
| `getEndpoints` / `updateEndpoint` | `/api/openapi/endpoints[/:idx]` | GET/PUT | openapi_manage | openapi-service — 켜기·최소 등급·팀·이름·검색 최대 건수(업무 상한 없음, DB INT UNSIGNED 까지). 표는 메서드·전체 주소(접속 주소 기준) |
| `getKeys` / `revokeKey` | `/api/openapi/keys[/:idx]` | GET/DELETE | openapi_manage | openapi-service — 전체 키(`q` 검색, cursor, 한도·오늘 사용·무제한), 관리자 폐기 |
| `setKeyUnlimited` | `/api/openapi/keys/:idx/unlimited` | PUT `{on}` | openapi_unlimited | openapi-service — 무제한 켜기·끄기 (폐기 키 409) |
| `getUsageLogs` / `exportUsageLogsCsv` | `/api/openapi/usage/logs[.csv]` | GET | openapi_usage | 호출 기록 cursor 50줄 / CSV 최대 10,000줄 (BOM 없으면 FE 가 붙임) |
| `getUsageDaily` / `getUsageKeys` | `/api/openapi/usage/daily`, `/usage/keys` | GET | openapi_usage | 일별 합계(그래프·CSV는 FE 에서 BOM) / 기간 키별 합계 |
