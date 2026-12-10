/**
 * Settings 模块路由
 *
 * 从原 infra/routes.ts 抽离（2026-07-08 增量-12）。
 */

import { lazy } from 'react';

const Settings = lazy(() => import('./pages/Settings'));
const AboutRedirect = lazy(() => import('./pages/About').then((m) => ({ default: m.AboutRedirect })));

export const settingsRoutes = [
  { path: 'about', element: AboutRedirect },
  { path: 'settings', element: Settings },
];
