import {
  AudioLines,
  BarChart3,
  BookOpen,
  Bug,
  CalendarDays,
  Camera,
  CloudSun,
  FlaskConical,
  Home,
  Settings,
  Sprout,
  type LucideIcon,
} from 'lucide-react';
import type { StringKey } from '@/i18n/strings';

export interface NavItem {
  to: string;
  key: StringKey;
  icon: LucideIcon;
  ready: boolean;
}

export const NAV: NavItem[] = [
  { to: '/', key: 'nav.dashboard', icon: Home, ready: true },
  { to: '/scan', key: 'nav.scan', icon: Camera, ready: true },
  { to: '/pests', key: 'nav.pests', icon: Bug, ready: true },
  { to: '/treatment', key: 'nav.treatment', icon: FlaskConical, ready: true },
  { to: '/farm', key: 'nav.farm', icon: Sprout, ready: true },
  { to: '/tasks', key: 'nav.tasks', icon: CalendarDays, ready: false },
  { to: '/weather', key: 'nav.weather', icon: CloudSun, ready: false },
  { to: '/expenses', key: 'nav.expenses', icon: BarChart3, ready: false },
  { to: '/knowledge', key: 'nav.knowledge', icon: BookOpen, ready: false },
  { to: '/assistant', key: 'nav.assistant', icon: AudioLines, ready: true },
];

// Settings opens the farmer's profile (edit details, log out)
export const SETTINGS_ITEM: NavItem = { to: '/profile', key: 'nav.settings', icon: Settings, ready: true };
