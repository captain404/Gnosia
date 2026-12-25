import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'lookup' },
  {
    path: 'lookup',
    loadComponent: () => import('./features/lookup/lookup-page.component').then((module) => module.LookupPageComponent),
    title: 'Lookup · Gnosia',
  },
  {
    path: 'library',
    loadComponent: () => import('./features/library/library-page.component').then((module) => module.LibraryPageComponent),
    title: 'Library · Gnosia',
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings/settings-page.component').then((module) => module.SettingsPageComponent),
    title: 'Settings · Gnosia',
  },
  {
    path: 'about',
    loadComponent: () => import('./features/about/about-page.component').then((module) => module.AboutPageComponent),
    title: 'About · Gnosia',
  },
  {
    path: 'debug',
    loadComponent: () => import('./features/debug/debug-page.component').then((module) => module.DebugPageComponent),
    title: 'Debug · Gnosia',
  },
  { path: '**', redirectTo: 'lookup' },
];
