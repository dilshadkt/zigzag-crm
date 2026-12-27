import Header from "../../components/shared/header";
import { useGetUnreadNotificationCount } from "../../api/hooks";
import Inbox from "../../features/notifications/components/Inbox";

/**
 * All notifications: the same inbox as the bell panel (things to act on
 * pinned on top, category tabs, grouped by day), with room to read.
 */
const NotificationsPage = () => {
  const { data } = useGetUnreadNotificationCount();
  const unreadCount = data?.count || 0;

  return (
    <section className="flex flex-col gap-y-4 w-full h-full">
      <Header>Notifications</Header>
      <div className="bg-white rounded-2xl flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center gap-x-3 px-5 pt-5 pb-2">
          <h2 className="font-semibold text-gray-900">All notifications</h2>
          {unreadCount > 0 && (
            <span className="bg-red-500 text-white text-xs rounded-full px-2.5 py-0.5 font-medium">{unreadCount} unread</span>
          )}
        </div>
        <div className="flex-1 flex flex-col min-h-0 max-w-4xl w-full">
          <Inbox pageSize={40} />
        </div>
      </div>
    </section>
  );
};

export default NotificationsPage;
