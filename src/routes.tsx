import { ActiveAppPage } from "./pages/ActiveAppPage";
import { ApiManagePage } from "./pages/ApiManagePage";
import { ActiveUserPage } from "./pages/ActiveUserPage";
import { ApprovalPage } from "./pages/ApprovalPage";
import { NoticePage } from "./pages/NoticePage";

export const adminRoutes = {
  userList: <ActiveUserPage />,
  approval: <ApprovalPage />,
  appList: <ActiveAppPage />,
  updateNotices: <NoticePage kind={1} />,
  notices: <NoticePage kind={2} />,
  apis: <ApiManagePage />,
};
