import { BaseTable, type TableColumn } from "@common/components/BaseTable";
import { TEAM_LABEL } from "@common/types/constants";
import { useMemo } from "react";
import type { OpenapiEndpoint } from "../types/openapi";
import { minRoleLabel } from "../constants/minRole";
import { endpointUrl } from "./EndpointForm";

export function EndpointTable({ endpoints, onSelect }: { endpoints: OpenapiEndpoint[]; onSelect: (e: OpenapiEndpoint) => void }) {
  const columns = useMemo<TableColumn<OpenapiEndpoint>[]>(
    () => [
      { key: "name", label: "이름" },
      { key: "method", label: "메서드" },
      { key: "path", label: "주소", render: (e) => endpointUrl(e) },
      { key: "min_role", label: "최소 등급", render: (e) => minRoleLabel(e.min_role) },
      { key: "team", label: "허용 팀", render: (e) => (e.team ? TEAM_LABEL[e.team] : "전체") },
      { key: "is_active", label: "상태", render: (e) => (e.is_active ? "켜짐" : "꺼짐") },
    ],
    [],
  );
  return <BaseTable items={endpoints} columns={columns} rowKey={(e) => e.idx} onRowClick={onSelect} />;
}
