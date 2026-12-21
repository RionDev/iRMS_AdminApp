import { type TableColumn } from '@common/components/BaseTable';
import { Button } from '@common/components/Button';
import { Chip, StatusBadge } from '@common/components/StatusBadge';
import type { VUser } from '@common/types/auth';
import { ROLE_LABEL, Role, TEAM_LABEL, type TeamType } from '@common/types/constants';
import { useMemo } from 'react';
import { fmtTime, LockMark, MONO, None } from './ui';

export function teamText(team: string | null | undefined) {
  return team ? (TEAM_LABEL[team as TeamType] ?? team) : null;
}

export function RoleCell({ user }: { user: VUser }) {
  if (user.role === Role.SYSTEM) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center' }}>
        <Chip>{ROLE_LABEL[Role.SYSTEM]}</Chip>
        <LockMark title="웹에서 바꿀 수 없음 — DB 에서만" />
      </span>
    );
  }
  return <>{ROLE_LABEL[user.role] ?? user.role ?? '-'}</>;
}

export function UserStatusBadge({ user }: { user: VUser }) {
  if (user.status === 'INACTIVE') return <StatusBadge tone="danger">차단</StatusBadge>;
  if (user.status === 'PENDING') return <StatusBadge tone="warning">승인 대기</StatusBadge>;
  return <StatusBadge tone="success">활성</StatusBadge>;
}

/**
 * 계정 표 칸 — 이름 · 아이디(고정폭) · 팀 · 역할 · 상태(계정 목록) 또는 신청 시각 + 승인 단추(가입 승인)
 */
export function useUserColumns(mode: 'list' | 'approval', onApprove?: (u: VUser) => void, approving?: number | null): TableColumn<VUser>[] {
  return useMemo<TableColumn<VUser>[]>(() => {
    const cols: TableColumn<VUser>[] = [
      { key: 'name', label: '이름', width: '170px', render: (u) => <b style={{ fontWeight: 500 }}>{u.name}</b> },
      { key: 'id', label: '아이디', render: (u) => <span style={{ fontFamily: MONO }}>{u.id}</span> },
      { key: 'team', label: '팀', width: '130px', render: (u) => teamText(u.team) ?? <None /> },
      { key: 'role', label: '역할', width: mode === 'list' ? '170px' : '130px', render: (u) => <RoleCell user={u} /> },
    ];
    if (mode === 'list') {
      cols.push({ key: 'status', label: '상태', width: '110px', render: (u) => <UserStatusBadge user={u} /> });
    } else {
      cols.push({ key: 'created_at', label: '신청 시각', width: '170px', muted: true, render: (u) => fmtTime(u.created_at) ?? <None /> });
      cols.push({
        key: 'actions',
        label: '',
        width: '110px',
        align: 'right',
        render: (u) => (
          <Button
            variant="secondary"
            size="sm"
            icon="check"
            busy={approving === u.idx}
            busyLabel="승인 중…"
            onClick={(e) => {
              e.stopPropagation();
              onApprove?.(u);
            }}
          >
            승인
          </Button>
        ),
      });
    }
    return cols;
  }, [mode, onApprove, approving]);
}
