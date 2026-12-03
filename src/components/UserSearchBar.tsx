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
  /** 계정 목록은 활성+차단을 함께 본다. 하나만 보려면 ["ACTIVE"] 또는 ["INACTIVE"] */
  status?: string[];
}

interface UserSearchBarProps {
  onSearch: (filters: UserSearchFilters) => void;
  /** 상태(활성/차단) 선택 — 계정 목록에서만. 가입 승인 화면은 대기 상태 고정이라 숨긴다 */
  showStatus?: boolean;
}

export function UserSearchBar({ onSearch, showStatus = false }: UserSearchBarProps) {
  const [team, setTeam] = useState('');
  const [role, setRole] = useState('');
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [status, setStatus] = useState('');

  const buildFilters = (): UserSearchFilters => {
    const filters: UserSearchFilters = {};
    if (team) filters.team = team;
    if (role) filters.role = role;
    const trimmedName = name.trim();
    if (trimmedName) filters.name = trimmedName;
    const trimmedId = id.trim();
    if (trimmedId) filters.id = trimmedId;
    if (showStatus && status) filters.status = [status];
    return filters;
  };

  const handleSearch = () => {
    const filters = buildFilters();
    if (Object.keys(filters).length === 0) return;
    onSearch(filters);
  };

  const handleReset = () => {
    setTeam('');
    setRole('');
    setName('');
    setId('');
    setStatus('');
    onSearch({});
  };

  return (
    <SearchBar guide="user-search" onSearch={handleSearch} onReset={handleReset}>
      {showStatus && (
        <SearchSelect
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="상태"
        >
          <option value="">상태 전체</option>
          <option value="ACTIVE">활성</option>
          <option value="INACTIVE">차단</option>
        </SearchSelect>
      )}
      <SearchSelect
        value={team}
        onChange={(e) => setTeam(e.target.value)}
        aria-label="팀"
      >
        <option value="">팀 전체</option>
        {TEAM_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </SearchSelect>
      <SearchSelect
        value={role}
        onChange={(e) => setRole(e.target.value)}
        aria-label="역할"
      >
        <option value="">역할 전체</option>
        {ROLE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </SearchSelect>
      <SearchInput
        placeholder="이름"
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label="이름"
        style={{ flex: 1 }}
      />
      <SearchInput
        placeholder="아이디"
        value={id}
        onChange={(e) => setId(e.target.value)}
        aria-label="아이디"
        style={{ flex: 1 }}
      />
    </SearchBar>
  );
}
