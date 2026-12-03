import { BaseTable, type TableColumn } from "@common/components/BaseTable";
import { TEAM_LABEL } from "@common/types/constants";
import { useMemo } from "react";
import type { OpenapiEndpoint } from "../types/openapi";
import { MIN_ROLE_LABEL } from "./EndpointForm";

export function EndpointTable({ endpoints, onSelect }: { endpoints: OpenapiEndpoint[]; onSelect: (e: OpenapiEndpoint) => void }) {
  const columns = useMemo<TableColumn<OpenapiEndpoint>[]>(
    () => [
      { key: "name", label: "이름" },
      { key: "path", label: "경로", render: (e) => `${e.method} ${e.path}` },
      { key: "min_role", label: "최소 등급", render: (e) => MIN_ROLE_LABEL[e.min_role] ?? e.min_role },
      { key: "team", label: "허용 팀", render: (e) => (e.team ? TEAM_LABEL[e.team] : "전체") },
      { key: "max_results", label: "최대 건수", render: (e) => (e.max_results === null ? "-" : `${e.max_results.toLocaleString("ko-KR")}건`) },
      { key: "is_active", label: "상태", render: (e) => (e.is_active ? "켜짐" : "꺼짐") },
    ],
    [],
  );
  return <BaseTable items={endpoints} columns={columns} rowKey={(e) => e.idx} onRowClick={onSelect} />;
}
