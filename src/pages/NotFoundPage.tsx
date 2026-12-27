import { ArrowLeft, FileQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigoaccent-soft text-indigoaccent">
        <FileQuestion className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-indigoaccent">
        404
      </p>
      <h1 className="mt-1.5 text-2xl font-extrabold text-navy sm:text-3xl">
        Halaman Tidak Ditemukan
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
        Alamat yang Anda buka tidak tersedia atau telah dipindahkan. Silakan kembali ke
        beranda website resmi HIMAMIA UMC.
      </p>
      <Link to="/" className="btn-primary mt-6">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Beranda
      </Link>
    </div>
  );
}
