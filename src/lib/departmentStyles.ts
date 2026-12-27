import {
  Camera,
  FlaskConical,
  HandHeart,
  Scale,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Department } from '../types/public';

export const DEPARTMENT_ICON_MAP: Record<Department['iconName'], LucideIcon> = {
  camera: Camera,
  'hand-heart': HandHeart,
  flask: FlaskConical,
  users: Users,
  scale: Scale,
};

export const DEPARTMENT_ACCENT_STYLES: Record<
  Department['accent'],
  { iconBg: string; iconText: string; badge: string; borderHover: string }
> = {
  teal: {
    iconBg: 'bg-tealbrand-soft',
    iconText: 'text-tealbrand',
    badge: 'bg-tealbrand-soft text-tealbrand-dark',
    borderHover: 'hover:border-tealbrand/40',
  },
  indigo: {
    iconBg: 'bg-indigoaccent-soft',
    iconText: 'text-indigoaccent',
    badge: 'bg-indigoaccent-soft text-indigoaccent-dark',
    borderHover: 'hover:border-indigoaccent/40',
  },
  gold: {
    iconBg: 'bg-goldaccent-soft',
    iconText: 'text-goldaccent-dark',
    badge: 'bg-goldaccent-soft text-goldaccent-dark',
    borderHover: 'hover:border-goldaccent/50',
  },
  navy: {
    iconBg: 'bg-navy/10',
    iconText: 'text-navy',
    badge: 'bg-navy/10 text-navy',
    borderHover: 'hover:border-navy/30',
  },
};
