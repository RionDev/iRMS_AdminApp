import { BaseTable, type TableColumn } from "@common/components/BaseTable";
import { TEAM_LABEL, type TeamType } from "@common/types/constants";
import { useMemo } from "react";
import { minRoleLabel } from "../constants/minRole";
import { TEAM_FULL, type AdminApp } from "../types/app";

interface AppTableProps {
  apps: AdminApp[];
  onSelect?: (app: AdminApp) => void;
}

export function AppTable({ apps, onSelect }: AppTableProps) {
  const columns = useMemo<TableColumn<AdminApp>[]>(
    () => [
      { key: "name", label: "이름" },
      { key: "path", label: "경로" },
      {
        key: "min_role",
        label: "최소 등급",
        render: (a) => minRoleLabel(a.min_role),
      },
      {
        key: "team",
        label: "허용 팀",
        render: (a) =>
          a.team === TEAM_FULL ? "전체" : TEAM_LABEL[a.team as TeamType],
      },
    ],
    [],
  );

  return (
    <BaseTable
      items={apps}
      columns={columns}
      rowKey={(a) => a.idx}
      onRowClick={onSelect}
    />
  );
}
