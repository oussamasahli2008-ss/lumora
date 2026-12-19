import { CheckCheck, Trash2, X } from 'lucide-react';
import { WorkspaceNotification } from '../lib/usage';
import { WorkspaceView } from './Sidebar';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: WorkspaceNotification[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onNavigate?: (view: WorkspaceView) => void;
}

export function NotificationsDrawer({
  open,
  onClose,
  notifications,
  onMarkAllRead,
  onClearAll,
  onNavigate,
}: NotificationsDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-ink/20 backdrop-blur-[1px]" aria-hidden="true" onClick={onClose} />
      <aside
        aria-label="Activity and approvals"
        className="relative z-10 flex h-full w-full max-w-[360px] flex-col border-s border-line bg-surface shadow-xl"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
          <h2 className="font-display text-[14.5px] font-semibold text-ink">Activity & alerts</h2>
          <div className="flex items-center gap-1">
            {notifications.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="rounded-md p-1.5 text-ink-muted hover:bg-hover hover:text-ink"
                  aria-label="Mark all read"
                  title="Mark all read"
                >
                  <CheckCheck className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onClearAll}
                  className="rounded-md p-1.5 text-ink-muted hover:bg-hover hover:text-status-err"
                  aria-label="Clear notifications"
                  title="Clear notifications"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-ink-muted hover:bg-hover hover:text-ink"
              aria-label="Close drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {notifications.length === 0 ? (
            <p className="py-12 text-center text-[13px] text-ink-muted">
              No recent tasks, approvals, or errors.
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  if (n.sourceView && onNavigate) {
                    onNavigate(n.sourceView as WorkspaceView);
                    onClose();
                  }
                }}
                role={n.sourceView ? 'button' : undefined}
                tabIndex={n.sourceView ? 0 : undefined}
                className={`rounded-lg border p-3 ${
                  n.read ? 'border-line bg-canvas' : 'border-accent/40 bg-accent-soft/30'
                } ${n.sourceView ? 'cursor-pointer hover:bg-hover' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10.5px] uppercase font-medium ${
                      n.level === 'error'
                        ? 'text-status-err'
                        : n.level === 'warning' || n.level === 'approval'
                          ? 'text-accent'
                          : 'text-ink-muted'
                    }`}
                  >
                    {n.level}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                    {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="mt-1 text-[13px] font-medium text-ink">{n.title}</p>
                {n.body && <p className="mt-0.5 text-[12px] text-ink-secondary">{n.body}</p>}
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
