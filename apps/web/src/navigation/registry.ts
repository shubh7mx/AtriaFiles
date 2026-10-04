import {
  Home,
  MessageSquare,
  Flame,
  Users,
  ShieldCheck,
  Settings,
  LogOut,
  Plus,
  MessageCircle,
} from 'lucide-react';

export interface NavItemDef {
  id: string;
  label: 'Home' | 'Rooms' | 'Confessions' | 'Collab' | 'Messages' | 'Privacy Center' | 'Settings' | 'Install app' | 'Sign out';
  icon: any;
  route?: string;
  actionId?: 'new' | 'install' | 'logout';
  requiredFlag?: string;
  placement: Array<'sidebar' | 'rail' | 'drawer' | 'bottomNav'>;
  order: number;
}

export const PRIMARY_NAV_ITEMS: NavItemDef[] = [
  {
    id: 'home',
    label: 'Home',
    icon: Home,
    route: '/home',
    placement: ['sidebar', 'rail', 'drawer', 'bottomNav'],
    order: 1,
  },
  {
    id: 'rooms',
    label: 'Rooms',
    icon: MessageSquare,
    route: '/rooms',
    placement: ['sidebar', 'rail', 'drawer', 'bottomNav'],
    order: 2,
  },
  {
    id: 'new',
    label: 'Home',
    icon: Plus,
    actionId: 'new',
    placement: ['bottomNav'],
    order: 3,
  },
  {
    id: 'confessions',
    label: 'Confessions',
    icon: Flame,
    route: '/confessions',
    placement: ['sidebar', 'rail', 'drawer', 'bottomNav'],
    order: 4,
  },
  {
    id: 'collab',
    label: 'Collab',
    icon: Users,
    route: '/collab',
    placement: ['sidebar', 'rail', 'drawer', 'bottomNav'],
    order: 5,
  },
  {
    id: 'messages',
    label: 'Messages',
    icon: MessageCircle,
    route: '/messages',
    placement: ['sidebar', 'rail', 'drawer', 'bottomNav'],
    order: 6,
  },
];

export const FOOTER_NAV_ITEMS: NavItemDef[] = [
  {
    id: 'privacy-center',
    label: 'Privacy Center',
    icon: ShieldCheck,
    route: '/privacy-center',
    placement: ['sidebar', 'rail', 'drawer'],
    order: 10,
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    route: '/settings',
    placement: ['sidebar', 'rail', 'drawer'],
    order: 11,
  },
  {
    id: 'logout',
    label: 'Sign out',
    icon: LogOut,
    actionId: 'logout',
    placement: ['sidebar', 'drawer'],
    order: 12,
  },
];
