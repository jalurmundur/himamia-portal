export interface Department {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  summary: string;
  description: string;
  focusAreas: string[];
  accent: 'teal' | 'indigo' | 'gold' | 'navy';
  iconName: 'camera' | 'hand-heart' | 'flask' | 'users' | 'scale';
}

export type WorkProgramStatus = 'mendatang' | 'sedang_berjalan' | 'selesai';

export interface PublicWorkProgram {
  id: string;
  departmentSlug: string;
  period: string;
  name: string;
  description: string;
  plannedDate?: string;
  location?: string;
  status: WorkProgramStatus;
}

export interface PublicAchievement {
  id: string;
  category: string;
  recipientName: string;
  departmentName?: string;
  period: string;
  rank?: 1 | 2 | 3;
  description: string;
  photoUrl?: string;
}

export interface PublicDocumentation {
  id: string;
  title: string;
  period: string;
  eventDate: string;
  location?: string;
  summary: string;
  coverUrl?: string;
}

export interface PublicAnnouncement {
  id: string;
  title: string;
  summary: string;
  publishedAt: string;
  period: string;
}
