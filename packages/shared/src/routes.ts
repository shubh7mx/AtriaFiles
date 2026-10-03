/**
 * Canonical Application Route Definitions & Type-Safe Route Helpers.
 * All navigation calls, links, and redirects must use these helpers.
 */

export const APP_ROUTES = {
  landing: '/',
  login: '/login',
  home: '/home',
  rooms: '/rooms',
  room: (slug: string) => `/rooms/${slug}`,
  legacyRoom: (slug: string) => `/r/${slug}`,
  confessions: '/confessions',
  collab: '/collab',
  messages: '/messages',
  me: '/me',
  profile: (handle: string) => `/me?handle=${encodeURIComponent(handle)}`,
  settings: '/settings',
  admin: '/admin',
  adminLaunch: '/admin/launch',
  adminDiagnostics: '/admin/diagnostics',
  rules: '/rules',
  privacy: '/privacy',
  privacyCenter: '/privacy-center',
  transparency: '/transparency',
  verify: '/verify',
  terms: '/terms',
  grievance: '/grievance',
  security: '/security',
  design: '/design',
} as const;

export const KNOWN_PUBLIC_ROUTES = [
  '/',
  '/login',
  '/rules',
  '/privacy',
  '/privacy-center',
  '/transparency',
  '/verify',
  '/terms',
  '/grievance',
  '/security',
  '/design',
] as const;

export const KNOWN_AUTH_ROUTES = [
  '/home',
  '/rooms',
  '/confessions',
  '/collab',
  '/messages',
  '/me',
  '/settings',
  '/admin',
] as const;

export type AppRouteKey = keyof typeof APP_ROUTES;
