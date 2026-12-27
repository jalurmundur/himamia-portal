import { BookOpenCheck, Layers, Shield, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionHeading } from '../components/ui/SectionHeading';
import {
  APP_IDENTITY,
  FIXED_DEPARTMENTS,
  VISUAL_PALETTE,
} from '../config/constants';

export function AboutPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Profil Organisasi"
        title={`Tentang ${APP_IDENTITY.orgShortName}`}
        description={`${APP_IDENTITY.orgFullName} ${APP_IDENTITY.universityName} hadir sebagai wadah pengembangan akademik, kepemimpinan, kepedulian sosial, dan advokasi mahasiswa Pendidikan Kimia.`}
      />

      <section className="container-page py-14 sm:py-16">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="card-surface p-7 sm:p-8 lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-tealbrand">
              Identitas Organisasi
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-navy">
              Mewujudkan Tata Kelola Organisasi yang Tertib dan Berkelanjutan
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Portal resmi ini dirancang dengan dua fungsi utama: memperkenalkan
              HIMAMIA kepada masyarakat umum secara transparan, serta membantu pengurus
              menjaga kualitas pengelolaan organisasi dari tahun ke tahun tanpa harus
              membangun ulang sistem setiap pergantian periode.
            </p>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-surface p-4">
                <Target className="h-5 w-5 text-tealbrand" aria-hidden="true" />
                <h3 className="mt-2.5 text-sm font-bold text-navy">Profesional</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Menyajikan profil bidang, program kerja, dokumentasi, dan prestasi
                  secara resmi dan mudah diakses.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-surface p-4">
                <Layers className="h-5 w-5 text-indigoaccent" aria-hidden="true" />
                <h3 className="mt-2.5 text-sm font-bold text-navy">Berkelanjutan</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Mendukung riwayat kegiatan dan arsip publik dari satu periode
                  kepengurusan ke periode berikutnya.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-surface p-4">
                <Shield className="h-5 w-5 text-goldaccent-dark" aria-hidden="true" />
                <h3 className="mt-2.5 text-sm font-bold text-navy">Privasi Terjaga</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Memisahkan informasi publik dari data internal organisasi sehingga
                  aman bagi pengurus dan masyarakat.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-surface p-4">
                <BookOpenCheck className="h-5 w-5 text-navy" aria-hidden="true" />
                <h3 className="mt-2.5 text-sm font-bold text-navy">Berorientasi Ilmu</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Mendorong semangat keilmuan Pendidikan Kimia melalui program akademik,
                  kaderisasi, dan pengabdian.
                </p>
              </div>
            </div>
          </div>

          <div className="card-surface flex flex-col justify-between p-7 sm:p-8 lg:col-span-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-goldaccent-dark">
                Logo Resmi
              </p>
              <h3 className="mt-2 text-lg font-extrabold text-navy">
                Identitas HIMAMIA & UMC
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Logo HIMAMIA UMC menjadi identitas utama, didampingi oleh logo
                Universitas Muhammadiyah Cirebon dengan bentuk, warna, dan proporsi
                asli.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-surface p-4 text-center">
                  <img
                    src={APP_IDENTITY.logos.himamia}
                    alt="Logo HIMAMIA UMC"
                    className="h-24 w-24 object-contain"
                  />
                  <span className="mt-3 text-xs font-semibold text-navy">
                    Logo HIMAMIA UMC
                  </span>
                </div>
                <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-surface p-4 text-center">
                  <img
                    src={APP_IDENTITY.logos.umc}
                    alt="Logo Universitas Muhammadiyah Cirebon"
                    className="h-24 w-24 object-contain"
                  />
                  <span className="mt-3 text-xs font-semibold text-navy">Logo UMC</span>
                </div>
              </div>
            </div>

            <div className="mt-7 border-t border-slate-200 pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Palet Identitas Visual
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                {VISUAL_PALETTE.map((c) => (
                  <div
                    key={c.hex}
                    className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white p-2"
                    title={c.role}
                  >
                    <span
                      className="h-5 w-5 shrink-0 rounded-md border border-slate-200"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="truncate text-[10px] font-semibold text-slate-700">
                      {c.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-14 sm:py-16">
        <div className="container-page">
          <SectionHeading
            eyebrow="Struktur Tetap"
            title="Lima Bidang Penggerak Organisasi"
            description="Pelajari peran masing-masing bidang tetap HIMAMIA UMC."
          />
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FIXED_DEPARTMENTS.map((dept, i) => (
              <li key={dept.id}>
                <Link
                  to={`/bidang/${dept.slug}`}
                  className="flex h-full flex-col rounded-2xl border border-surface-border bg-surface/60 p-5 transition hover:border-tealbrand/40 hover:bg-white hover:shadow-soft"
                >
                  <span className="text-xs font-bold text-tealbrand">
                    0{i + 1} • {dept.shortName}
                  </span>
                  <h3 className="mt-2 text-sm font-bold leading-snug text-navy">
                    {dept.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {dept.summary}
                  </p>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
