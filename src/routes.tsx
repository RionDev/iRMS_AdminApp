import { ActiveAppPage } from "./pages/ActiveAppPage";
import { ActiveUserPage } from "./pages/ActiveUserPage";
import { ApprovalPage } from "./pages/ApprovalPage";
import { BlockedAppPage } from "./pages/BlockedAppPage";
import { BlockedUserPage } from "./pages/BlockedUserPage";
import { NoticePage } from "./pages/NoticePage";

export const adminRoutes = {
  userList: <ActiveUserPage />,
  blockedList: <BlockedUserPage />,
  approval: <ApprovalPage />,
  appList: <ActiveAppPage />,
  blockedAppList: <BlockedAppPage />,
  updateNotices: <NoticePage kind={1} />,
  notices: <NoticePage kind={2} />,
};
