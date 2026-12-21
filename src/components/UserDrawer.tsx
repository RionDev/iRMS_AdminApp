import { ChangePasswordModal } from "@common/components/AppLayout";
import { Button } from "@common/components/Button";
import { useAuth } from "@common/hooks/useAuth";
import type { VUser } from "@common/types/auth";
import { Role } from "@common/types/constants";
import { useState } from "react";
import { BlockReasonPanel } from "./BlockReasonPanel";
import { DrawerShell, fmtTime, KV, MONO, Note } from "./ui";
import { RoleCell, teamText, UserStatusBadge } from "./UserTable";

interface UserDrawerProps {
  user: VUser;
  onClose: () => void;
  /** 고치기 창 열기 (없으면 단추를 안 보임 — user_manage 없음) */
  onEdit?: () => void;
}

/** 계정 보기 서랍 — 보기만. 고치기 · 지우기는 창(UserEditModal) */
export function UserDrawer({ user, onClose, onEdit }: UserDrawerProps) {
  const { user: me } = useAuth();
  const [pwOpen, setPwOpen] = useState(false);
  const isSystem = user.role === Role.SYSTEM;
  const isSelf = me?.sub === user.idx;
  return (
    <DrawerShell
      title={user.name}
      badge={<UserStatusBadge user={user} />}
      onClose={onClose}
      footer={
        <>
          {isSelf && <Button variant="secondary" onClick={() => setPwOpen(true)}>비밀번호 변경</Button>}
          <span style={{ flex: 1 }} />
          <Button variant="ghost" onClick={onClose}>닫기</Button>
          {onEdit && !isSystem && <Button onClick={onEdit}>고치기</Button>}
        </>
      }
    >
      {user.blocked_reason && user.status === "INACTIVE" && <BlockReasonPanel raw={user.blocked_reason} />}
      <KV
        rows={[
          ["아이디", <span style={{ fontFamily: MONO }}>{user.id}</span>],
          ["팀", teamText(user.team)],
          ["역할", <RoleCell user={user} />],
          ["가입", fmtTime(user.created_at)],
          ["고친 때", fmtTime(user.updated_at)],
          ["마지막 접속", fmtTime(user.last_at)],
        ]}
      />
      {isSystem && <Note>시스템 관리자는 웹에서 바꾸거나 지울 수 없습니다. 바꿀 일이 있으면 DB 에서 합니다.</Note>}
      <ChangePasswordModal isOpen={pwOpen} onClose={() => setPwOpen(false)} />
    </DrawerShell>
  );
}
