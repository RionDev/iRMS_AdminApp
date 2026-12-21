import { Button } from "@common/components/Button";
import { SearchBar } from "@common/components/SearchBar";
import { SearchInput } from "@common/components/SearchInput";
import { SearchSelect } from "@common/components/SearchSelect";
import { TEAM_OPTIONS } from "@common/types/constants";
import { useState } from "react";
import { MIN_ROLE_OPTIONS } from "../constants/minRole";
import { TEAM_FULL } from "../types/app";

export interface AppSearchFilters {
  min_role?: number;
  team?: string;
  name?: string;
  path?: string;
}

/** 앱 목록 표 카드 맨 위 검색 줄 — 이름 · 경로 · 최소 등급 · 허용 팀 | 앱 등록 */
export function AppSearchBar({ onSearch, onCreate }: { onSearch: (f: AppSearchFilters) => void; onCreate?: () => void }) {
  const [minRole, setMinRole] = useState("");
  const [team, setTeam] = useState("");
  const [name, setName] = useState("");
  const [path, setPath] = useState("");

  const build = (): AppSearchFilters => {
    const f: AppSearchFilters = {};
    if (minRole) f.min_role = Number(minRole);
    if (team) f.team = team;
    if (name.trim()) f.name = name.trim();
    if (path.trim()) f.path = path.trim();
    return f;
  };

  return (
    <SearchBar
      inCard
      guide="app-search"
      onSearch={() => onSearch(build())}
      onReset={() => { setMinRole(""); setTeam(""); setName(""); setPath(""); onSearch({}); }}
      actions={onCreate && <Button icon="plus" onClick={onCreate}>앱 등록</Button>}
    >
      <SearchInput placeholder="이름" value={name} onChange={(e) => setName(e.target.value)} aria-label="이름" style={{ width: "180px" }} />
      <SearchInput placeholder="경로" value={path} onChange={(e) => setPath(e.target.value)} aria-label="경로" style={{ width: "180px" }} />
      <SearchSelect value={minRole} onChange={(e) => setMinRole(e.target.value)} aria-label="최소 등급" style={{ width: "150px" }}>
        <option value="">최소 등급 전체</option>
        {MIN_ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </SearchSelect>
      <SearchSelect value={team} onChange={(e) => setTeam(e.target.value)} aria-label="허용 팀" style={{ width: "140px" }}>
        <option value="">허용 팀 전체</option>
        <option value={TEAM_FULL}>팀 제한 없음</option>
        {TEAM_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </SearchSelect>
    </SearchBar>
  );
}
