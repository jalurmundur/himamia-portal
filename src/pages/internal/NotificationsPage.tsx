import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTimeWIB } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import type { DbNotification } from '../../types/database';

export function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<DbNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!supabase || !user) return;
    setLoading(true);
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100);
    setItems((data as DbNotification[] | null) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function markAsRead(id: string) {
    if (!supabase) return;
    await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', id);
    await loadData();
  }

  async function markAllRead() {
    if (!supabase || !user) return;
    await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .eq('is_read', false);
    await loadData();
  }

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Notifikasi Internal</h1>
          <p className="mt-1 text-sm text-slate-600">
            {unreadCount > 0
              ? `Anda memiliki ${unreadCount} notifikasi belum dibaca.`
              : 'Semua notifikasi sudah dibaca.'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button type="button" onClick={() => void markAllRead()} className="btn-secondary">
            <CheckCheck className="h-4 w-4 text-tealbrand" aria-hidden="true" />
            Tandai Semua Dibaca
          </button>
        )}
      </div>

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Memuat notifikasi...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Belum ada notifikasi"
          description="Notifikasi persetujuan akun, izin, tagihan kas, pembayaran, penugasan panitia, dan pengumuman akan masuk ke sini."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <div
              key={n.id}
              className={`card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                n.is_read ? 'opacity-80' : 'border-l-4 border-l-tealbrand bg-tealbrand-soft/20'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.is_read && (
                    <span className="h-2 w-2 rounded-full bg-tealbrand" aria-hidden="true" />
                  )}
                  <h2 className="text-sm font-bold text-navy">{n.title}</h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {formatDateTimeWIB(n.created_at)}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Link
                  to={n.link_path || '/dashboard'}
                  onClick={() => {
                    if (!n.is_read) void markAsRead(n.id);
                  }}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Buka
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => void markAsRead(n.id)}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-tealbrand hover:bg-tealbrand-soft"
                  >
                    Tandai Dibaca
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
