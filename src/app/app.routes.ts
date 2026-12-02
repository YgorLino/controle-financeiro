// src/app/app.routes.ts
import { Routes } from '@angular/router';
import { authGuard, guestGuard, subscriptionGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/public/pages/landing/landing.component')
      .then(m => m.LandingPageComponent),
    canActivate: [guestGuard],
    pathMatch: 'full'
  },
  {
    path: 'subscription',
    title: 'Assinatura',
    loadComponent: () => import('./features/subscription/pages/subscription/subscription.component')
      .then(m => m.SubscriptionComponent),
    canActivate: [authGuard]
  },
  {
    // Link do e-mail de recuperação: o usuário chega com a sessão de recuperação,
    // por isso fica fora do guestGuard (de /auth) e do subscriptionGuard.
    path: 'auth/update-password',
    title: 'Nova senha',
    loadComponent: () => import('./features/auth/pages/update-password/update-password.component')
      .then(m => m.UpdatePasswordComponent)
  },
  {
    path: 'auth',
    loadComponent: () => import('./layout/auth-layout/auth-layout.component')
      .then(m => m.AuthLayoutComponent),
    canActivate: [guestGuard],
    children: [
      {
        path: 'login',
        title: 'Entrar',
        loadComponent: () => import('./features/auth/pages/login/login.component')
          .then(m => m.LoginComponent)
      },
      {
        path: 'register',
        title: 'Criar conta',
        loadComponent: () => import('./features/auth/pages/register/register.component')
          .then(m => m.RegisterComponent)
      },
      {
        path: 'reset-password',
        title: 'Recuperar senha',
        loadComponent: () => import('./features/auth/pages/reset-password/reset-password.component')
          .then(m => m.ResetPasswordComponent)
      },
      {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full'
      }
    ]
  },
  {
    path: '',
    loadComponent: () => import('./layout/main-layout/main-layout.component')
      .then(m => m.MainLayoutComponent),
    canActivate: [authGuard, subscriptionGuard],
    children: [
      {
        path: 'dashboard',
        title: 'Início',
        loadComponent: () => import('./features/dashboard/pages/dashboard/dashboard.component')
          .then(m => m.DashboardComponent)
      },
      {
        path: 'transactions',
        title: 'Movimentações',
        loadComponent: () => import('./features/transactions/pages/transactions/transactions.component')
          .then(m => m.TransactionsComponent)
      },
      {
        path: 'categories',
        title: 'Categorias',
        loadComponent: () => import('./features/categories/pages/categories/categories.component')
          .then(m => m.CategoriesComponent)
      },
      {
        path: 'recurring',
        title: 'Recorrências',
        loadComponent: () => import('./features/recurring-transactions/pages/recurring-transactions.component')
          .then(m => m.RecurringTransactionsComponent)
      },
      {
        path: 'settings',
        title: 'Configurações',
        loadComponent: () => import('./features/settings/pages/settings/settings.component')
          .then(m => m.SettingsComponent)
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
