import type { Department } from '../types/public';

export const APP_IDENTITY = {
  appName: 'HIMAMIA Portal',
  orgShortName: 'HIMAMIA UMC',
  orgFullName: 'Himpunan Mahasiswa Kimia',
  universityName: 'Universitas Muhammadiyah Cirebon',
  defaultPeriod: '2026/2027',
  timezone: 'Asia/Jakarta',
  tagline: 'Bersinergi, Berintegritas, dan Berkontribusi untuk Kimia UMC.',
  logos: {
    himamia: '/assets/logos/logo-himamia.png',
    umc: '/assets/logos/logo-umc.png',
  },
} as const;

export const PERIOD_OPTIONS = ['2026/2027', '2025/2026'] as const;

export const FIXED_DEPARTMENTS: Department[] = [
  {
    id: 'dept-pdd',
    slug: 'publikasi-dekorasi-dokumentasi',
    name: 'Bidang Publikasi, Dekorasi dan Dokumentasi',
    shortName: 'PDD',
    summary:
      'Mengelola identitas visual, informasi publik, publikasi kegiatan, serta dokumentasi organisasi.',
    description:
      'Bidang Publikasi, Dekorasi dan Dokumentasi berperan sebagai pusat komunikasi visual dan dokumentasi HIMAMIA UMC agar setiap program dan prestasi terdokumentasi rapi serta tersampaikan secara profesional.',
    focusAreas: [
      'Desain publikasi dan identitas visual kegiatan',
      'Dokumentasi foto dan video resmi organisasi',
      'Pengelolaan konten media informasi publik',
      'Dekorasi dan penataan suasana acara',
    ],
    accent: 'indigo',
    iconName: 'camera',
  },
  {
    id: 'dept-pengmas',
    slug: 'pengabdian-masyarakat',
    name: 'Bidang Pengabdian Masyarakat',
    shortName: 'Pengmas',
    summary:
      'Menghadirkan kontribusi nyata keilmuan kimia dan kepedulian sosial bagi masyarakat sekitar.',
    description:
      'Bidang Pengabdian Masyarakat menjembatani semangat kepedulian mahasiswa kimia melalui program sosial, edukasi sains, dan aksi kemasyarakatan yang berdampak berkelanjutan.',
    focusAreas: [
      'Aksi sosial dan kepedulian lingkungan',
      'Edukasi sains dan kimia terapan untuk masyarakat',
      'Kolaborasi kegiatan pengabdian lintas komunitas',
      'Tanggap darurat dan kegiatan kemanusiaan',
    ],
    accent: 'teal',
    iconName: 'hand-heart',
  },
  {
    id: 'dept-profesi',
    slug: 'pembinaan-pengembangan-profesi',
    name: 'Bidang Pembinaan dan Pengembangan Profesi',
    shortName: 'P3',
    summary:
      'Mendorong kompetensi akademik, riset, literasi kimia, serta kesiapan profesi mahasiswa.',
    description:
      'Bidang Pembinaan dan Pengembangan Profesi berfokus pada peningkatan kualitas akademik, keterampilan laboratorium, kompetisi ilmiah, dan pengembangan karier mahasiswa Pendidikan Kimia.',
    focusAreas: [
      'Pelatihan akademik dan peningkatan kompetensi profesi',
      'Pendampingan karya tulis dan kompetisi ilmiah',
      'Diskusi, seminar, dan workshop keilmuan kimia',
      'Persiapan dunia kerja dan kependidikan',
    ],
    accent: 'navy',
    iconName: 'flask',
  },
  {
    id: 'dept-pao',
    slug: 'pengembangan-aparat-organisasi',
    name: 'Bidang Pengembangan Aparat dan Organisasi',
    shortName: 'PAO',
    summary:
      'Menjaga kaderisasi, tata kelola internal, soliditas pengurus, dan keberlanjutan organisasi.',
    description:
      'Bidang Pengembangan Aparat dan Organisasi bertanggung jawab membangun kualitas sumber daya pengurus, kaderisasi anggota, serta menjaga iklim organisasi yang sehat dan disiplin.',
    focusAreas: [
      'Kaderisasi dan pembinaan anggota baru',
      'Evaluasi kinerja dan soliditas internal pengurus',
      'Penguatan tata kelola dan budaya organisasi',
      'Pelatihan kepemimpinan mahasiswa',
    ],
    accent: 'gold',
    iconName: 'users',
  },
  {
    id: 'dept-advokasi',
    slug: 'strategi-kebijakan-advokasi',
    name: 'Bidang Strategi Kebijakan dan Advokasi Mahasiswa Pendidikan Kimia',
    shortName: 'SKAMPK',
    summary:
      'Menampung aspirasi, mengkaji isu strategis, dan mengadvokasi kepentingan mahasiswa Pendidikan Kimia.',
    description:
      'Bidang Strategi Kebijakan dan Advokasi Mahasiswa Pendidikan Kimia menjadi ruang penyerap aspirasi, perumus kajian kebijakan, serta jembatan komunikasi konstruktif antara mahasiswa dan pemangku kepentingan kampus.',
    focusAreas: [
      'Penjaringan aspirasi mahasiswa Pendidikan Kimia',
      'Kajian isu strategis kampus dan pendidikan',
      'Advokasi akademik dan kesejahteraan mahasiswa',
      'Komunikasi dan penyampaian sikap organisasi',
    ],
    accent: 'indigo',
    iconName: 'scale',
  },
];

export const PUBLIC_NAV_LINKS = [
  { label: 'Beranda', to: '/' },
  { label: 'Tentang HIMAMIA', to: '/tentang' },
  { label: 'Bidang & Anggota', to: '/bidang' },
  { label: 'Program Kerja', to: '/program-kerja' },
  { label: 'Prestasi', to: '/prestasi' },
  { label: 'Dokumentasi', to: '/dokumentasi' },
] as const;

export const VISUAL_PALETTE = [
  { name: 'Navy Gelap', hex: '#102C3A', role: 'Hero, aksen gelap, teks utama' },
  { name: 'Toska Utama', hex: '#087F8C', role: 'Aksi utama & tautan aktif' },
  { name: 'Ungu Aksen', hex: '#6553C6', role: 'Aksen sekunder & penanda kategori' },
  { name: 'Emas Lembut', hex: '#C6A35A', role: 'Prestasi & HIMAMIA Awards' },
  { name: 'Latar Terang', hex: '#F4F7FA', role: 'Latar area konten nyaman dibaca' },
  { name: 'Putih', hex: '#FFFFFF', role: 'Permukaan kartu & formulir' },
] as const;
