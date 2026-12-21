import { Button } from '@common/components/Button';
import { SearchBar } from '@common/components/SearchBar';
import { SearchInput } from '@common/components/SearchInput';
import { SearchSelect } from '@common/components/SearchSelect';
import { ROLE_OPTIONS, TEAM_OPTIONS } from '@common/types/constants';
import { useState } from 'react';

export interface UserSearchFilters {
  team?: string;
  role?: string;
  name?: string;
  id?: string;
  /** 계정 목록은 활성+차단을 함께 본다. 하나만 보려면 ["ACTIVE"] 또는 ["INACTIVE"] (상태 칩) */
  status?: string[];
}

interface UserSearchBarProps {
  onSearch: (filters: UserSearchFilters) => void;
  /** 오른쪽 끝 새로고침 */
  onRefresh?: () => void;
  refreshing?: boolean;
}

/** 계정 · 가입 승인 표 카드 맨 위 검색 줄 — 이름 · 아이디 · 팀 · 역할. 상태는 아래 띠의 칩으로 고른다 */
export function UserSearchBar({ onSearch, onRefresh, refreshing }: UserSearchBarProps) {
  const [team, setTeam] = useState('');
  const [role, setRole] = useState('');
  const [name, setName] = useState('');
  const [id, setId] = useState('');

  const buildFilters = (): UserSearchFilters => {
    const filters: UserSearchFilters = {};
    if (team) filters.team = team;
    if (role) filters.role = role;
    if (name.trim()) filters.name = name.trim();
    if (id.trim()) filters.id = id.trim();
    return filters;
  };

  const handleReset = () => {
    setTeam('');
    setRole('');
    setName('');
    setId('');
    onSearch({});
  };

  return (
    <SearchBar
      inCard
      guide="user-search"
      onSearch={() => onSearch(buildFilters())}
      onReset={handleReset}
      actions={onRefresh && <Button variant="ghost" size="sm" icon="update" onClick={onRefresh} disabled={refreshing}>새로고침</Button>}
    >
      <SearchInput placeholder="이름" value={name} onChange={(e) => setName(e.target.value)} aria-label="이름" style={{ width: '150px' }} />
      <SearchInput placeholder="아이디" value={id} onChange={(e) => setId(e.target.value)} aria-label="아이디" style={{ width: '190px' }} />
      <SearchSelect value={team} onChange={(e) => setTeam(e.target.value)} aria-label="팀" style={{ width: '120px' }}>
        <option value="">팀 전체</option>
        {TEAM_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </SearchSelect>
      <SearchSelect value={role} onChange={(e) => setRole(e.target.value)} aria-label="역할" style={{ width: '130px' }}>
        <option value="">역할 전체</option>
        {ROLE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </SearchSelect>
    </SearchBar>
  );
}
