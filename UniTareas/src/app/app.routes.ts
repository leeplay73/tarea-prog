import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'inicio', loadComponent: () => import('./pages/inicio/inicio.page').then(m => m.InicioPage) },
  { path: 'tareas', loadComponent: () => import('./pages/tareas/tareas.page').then(m => m.TareasPage) },
  { path: 'conectividad', loadComponent: () => import('./pages/conectividad/conectividad.page').then(m => m.ConectividadPage) },
  { path: 'compartir', loadComponent: () => import('./pages/compartir/compartir.page').then(m => m.CompartirPage) },
  { path: 'material', loadComponent: () => import('./pages/material/material.page').then(m => m.MaterialPage) },
];
