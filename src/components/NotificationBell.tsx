'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';

type Notification = {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: string;
  urgent?: boolean;
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Charger les notifications au montage + toutes les 60s
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/notifications');
        const data = await res.json();
        if (res.ok) {
          setNotifications(data.data?.notifications || []);
        }
      } catch {
        // silently fail
      } finally {
        setLoading(false);
      }
    };

    load();
    const interval = setInterval(load, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Fermer le menu quand on clique ailleurs
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.length;
  const urgentCount = notifications.filter((n) => n.urgent).length;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-lg hover:bg-etorf-neutral-100 transition-colors"
        title="Notifications"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-etorf-neutral-600"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>

        {unreadCount > 0 && (
          <span
            className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center text-[10px] font-bold rounded-full text-white ${
              urgentCount > 0 ? 'bg-red-500' : 'bg-etorf-primary'
            }`}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-etorf-neutral-200 rounded-lg shadow-lg z-50 overflow-hidden">
          <div className="p-3 border-b border-etorf-neutral-200 flex justify-between items-center">
            <h3 className="font-semibold text-sm text-etorf-neutral-900">
              Notifications
            </h3>
            {unreadCount > 0 && (
              <span className="text-xs text-etorf-neutral-500">
                {unreadCount} en attente
              </span>
            )}
          </div>

          {loading ? (
            <div className="p-6 text-center text-sm text-etorf-neutral-500">
              Chargement...
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-6 text-center">
              <div className="text-3xl mb-2">✅</div>
              <p className="text-sm text-etorf-neutral-500">
                Tout est à jour
              </p>
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              {notifications.map((n) => (
                <Link
                  key={n.id}
                  href={n.href}
                  onClick={() => setOpen(false)}
                  className={`block p-3 hover:bg-etorf-neutral-50 border-b border-etorf-neutral-100 last:border-b-0 ${
                    n.urgent ? 'border-l-4 border-l-red-500 bg-red-50/50' : ''
                  }`}
                >
                  <div className="flex gap-3">
                    <span className="text-xl flex-shrink-0">{n.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-etorf-neutral-900">
                        {n.title}
                      </p>
                      <p className="text-xs text-etorf-neutral-600 mt-0.5">
                        {n.description}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
