import { Megaphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { formatDateTimeWIB } from '../lib/formatters';
import { supabase } from '../lib/supabase';
import type { DbAnnouncement } from '../types/database';

export function AnnouncementsPage() {
  const [items, setItems] = useState<DbAnnouncement[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('announcements')
      .select('*')
      .eq('visibility', 'public')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .then(({ data }) => {
        setItems((data as DbAnnouncement[] | null) ?? []);
        setLoading(false);
      });
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow="Informasi Resmi"
        title="Pengumuman Publik"
        description="Hanya menampilkan pengumuman yang ditandai untuk masyarakat umum oleh pengurus berwenang."
      />

      <section className="container-page py-12 sm:py-16">
        {loading ? (
          <div className="card-surface p-8 text-center text-sm text-slate-500">
            Memuat pengumuman publik...
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            accent="indigo"
            title="Belum ada pengumuman publik"
            description="Pengumuman resmi untuk publik akan muncul di halaman ini ketika diterbitkan oleh admin. Pengumuman internal pengurus hanya tampil setelah login."
          />
        ) : (
          <div className="space-y-4">
            {items.map((a) => (
              <article key={a.id} className="card-surface p-6">
                <p className="text-xs font-semibold text-tealbrand">
                  {formatDateTimeWIB(a.published_at ?? a.created_at)}
                </p>
                <h2 className="mt-1.5 text-xl font-bold text-navy">{a.title}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {a.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
