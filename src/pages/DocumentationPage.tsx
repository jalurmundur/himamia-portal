import { Camera, Search } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { APP_IDENTITY, PERIOD_OPTIONS } from '../config/constants';

export function DocumentationPage() {
  const [period, setPeriod] = useState<string>(APP_IDENTITY.defaultPeriod);
  const [search, setSearch] = useState('');

  return (
    <div>
      <PageHeader
        eyebrow="Galeri & Rekam Jejak"
        title="Dokumentasi Kegiatan"
        description="Kumpulan foto dan ringkasan kegiatan resmi HIMAMIA UMC yang telah dipublikasikan berdasarkan periode kepengurusan."
      />

      <section className="container-page py-12 sm:py-16">
        <div className="card-surface flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="doc-search"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Cari kegiatan
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="doc-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul dokumentasi..."
                className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm text-navy placeholder:text-slate-400 focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
              />
            </div>
          </div>

          <div className="sm:w-56">
            <label
              htmlFor="doc-period"
              className="mb-1.5 block text-xs font-semibold text-slate-600"
            >
              Periode
            </label>
            <select
              id="doc-period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm text-navy focus:border-tealbrand focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand/15"
            >
              {PERIOD_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  Periode {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-8">
          <EmptyState
            icon={Camera}
            accent="indigo"
            title={`Belum ada dokumentasi untuk periode ${period}`}
            description="Galeri foto dan ringkasan laporan kegiatan akan muncul setelah diunggah dan dipublikasikan oleh bidang terkait."
          />
        </div>
      </section>
    </div>
  );
}
