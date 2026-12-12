import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { notifications as notificationsApi, getErrorMessage } from '../api';
import { formatDateTime } from '../utils/format';
import { useToast } from '../hooks/useToast';
import './NotificationBell.css';

export default function NotificationBell({ user }) {
  const showToast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const socket = io({ withCredentials: true });

    socket.on('connect', () => {
      notificationsApi.unread()
        .then((unread) => {
          setNotifications((current) => {
            const byId = new Map([...unread, ...current].map((notification) => [notification._id, notification]));
            return [...byId.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
          });
          setError('');
        })
        .catch((err) => setError(getErrorMessage(err)));
    });

    socket.on('notification', (notification) => {
      setNotifications((current) =>
        current.some((item) => item._id === notification._id) ? current : [notification, ...current]
      );
      showToast(notification.message);
    });

    return () => socket.disconnect();
  }, [showToast, user.id]);

  async function markRead(notificationIds) {
    if (!notificationIds.length) return;
    try {
      await notificationsApi.markRead(notificationIds);
      const ids = new Set(notificationIds);
      setNotifications((current) => current.filter((notification) => !ids.has(notification._id)));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  return (
    <div className="notification-menu">
      <button
        type="button"
        className={`notification-bell${open ? ' is-open' : ''}`}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>

      {open && (
        <div className="notification-panel">
          <div className="notification-panel-header">
            <strong>Notifications</strong>
            {unreadCount > 0 && (
              <button type="button" onClick={() => markRead(notifications.map((item) => item._id))}>
                Mark all read
              </button>
            )}
          </div>
          {error && <div className="notification-error">{error}</div>}
          {notifications.length === 0 ? (
            <div className="notification-empty">You’re all caught up.</div>
          ) : (
            <ul>
              {notifications.map((notification) => (
                <li key={notification._id} className={!notification.readAt ? 'unread' : ''}>
                  <button type="button" onClick={() => markRead([notification._id])}>
                    <span>{notification.message}</span>
                    <time>{formatDateTime(notification.createdAt)}</time>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
