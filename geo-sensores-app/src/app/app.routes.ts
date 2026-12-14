import { Routes } from '@angular/router';
import { TabsPage } from './tabs/tabs.page';

export const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      { path: 'ubicacion', loadComponent: () => import('./pages/ubicacion/ubicacion.page').then((m) => m.UbicacionPage) },
      { path: 'mapa', loadComponent: () => import('./pages/mapa/mapa.page').then((m) => m.MapaPage) },
      { path: 'geocerca', loadComponent: () => import('./pages/geocerca/geocerca.page').then((m) => m.GeocercaPage) },
      { path: 'sensores', loadComponent: () => import('./pages/sensores/sensores.page').then((m) => m.SensoresPage) },
      { path: '', redirectTo: 'ubicacion', pathMatch: 'full' },
    ],
  },
  { path: '', redirectTo: 'tabs/ubicacion', pathMatch: 'full' },
  { path: '**', redirectTo: 'tabs/ubicacion' },
];
