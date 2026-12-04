// src/app/layout/main-layout/main-layout.component.ts
import {
  Component, ChangeDetectionStrategy, inject, signal, computed, HostListener
} from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDividerModule } from '@angular/material/divider';
import { format, parseISO } from 'date-fns';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService, Theme } from '../../core/services/theme.service';
import { AccessService } from '../../core/services/access.service';
import { MonthStateService } from '../../core/services/month-state.service';
import { LancamentoDialogService } from '../../core/services/lancamento-dialog.service';
import { LogoComponent } from '../../shared/components/logo/logo.component';
import { MatDialog } from '@angular/material/dialog';
import { InstallService } from '../../core/services/install.service';
import { abrirInstalacao } from '../../shared/components/install-dialog/install-dialog.component';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  /** Leva o ?mes junto (telas com seletor de mês). */
  mes?: boolean;
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive,
    MatSidenavModule, MatIconModule, MatButtonModule,
    MatMenuModule, MatTooltipModule, MatDividerModule,
    LogoComponent
  ],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss'
})
export class MainLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly themeService = inject(ThemeService);
  private readonly monthState = inject(MonthStateService);
  private readonly lancamento = inject(LancamentoDialogService);
  public readonly accessService = inject(AccessService);
  readonly install = inject(InstallService);
  private readonly dialog = inject(MatDialog);

  /** Faixa "Sem internet": o app abre pelo cache, mas o banco só responde online. */
  readonly online = signal(navigator.onLine);

  readonly isMobile = signal(window.innerWidth < 768);

  readonly navItems: NavItem[] = [
    { path: '/dashboard',    label: 'Início',        icon: 'home', mes: true },
    { path: '/transactions', label: 'Movimentações', icon: 'receipt_long', mes: true },
    { path: '/categories',   label: 'Categorias',    icon: 'sell' },
    { path: '/recurring',    label: 'Recorrências',  icon: 'event_repeat', mes: true },
    { path: '/settings',     label: 'Configurações', icon: 'settings' }
  ];

  readonly mesParams = computed(() => {
    this.monthState.month();
    return this.monthState.queryParams();
  });

  @HostListener('window:online')
  @HostListener('window:offline')
  onConexao(): void { this.online.set(navigator.onLine); }

  instalarApp(): Promise<void> { return abrirInstalacao(this.install, this.dialog); }

  @HostListener('window:resize')
  onResize(): void {
    this.isMobile.set(window.innerWidth < 768);
  }

  /** Atalho N abre o lançamento rápido (fora de campos de texto e diálogos). */
  @HostListener('document:keydown', ['$event'])
  onKeydown(e: KeyboardEvent): void {
    if (e.key !== 'n' && e.key !== 'N') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (document.querySelector('.cdk-overlay-container .mat-mdc-dialog-container, .cdk-overlay-container .mat-mdc-menu-panel')) return;
    e.preventDefault();
    this.novoLancamento();
  }

  readonly userName = computed(() => this.auth.profile()?.name ?? 'Você');
  readonly userEmail = computed(() => this.auth.profile()?.email ?? this.auth.currentUser()?.email ?? '');
  readonly userInitial = computed(() => (this.auth.profile()?.name ?? this.userEmail() ?? 'U').charAt(0).toUpperCase());
  readonly isDark = this.themeService.isDark;
  readonly theme = this.themeService.theme;

  /** Linha de status do plano no cartão do usuário. */
  readonly planoStatus = computed(() => {
    const s = this.accessService.accessStatus();
    if (!s) return '';
    const data = (iso: string | null) => iso ? format(parseISO(iso), 'dd/MM/yyyy') : '';
    if (this.accessService.isTrial()) return `Teste grátis · até ${data(s.trial_ends_at)}`;
    if (this.accessService.isPaid()) return `Assinatura ativa · até ${data(s.subscription_expires_at)}`;
    return 'Plano expirado';
  });

  readonly isTrial = this.accessService.isTrial;

  readonly trialTimeRemaining = computed(() => {
    const ms = this.accessService.remainingTimeMs();
    if (ms <= 0) return 'nenhum tempo';
    const days = Math.floor(ms / 86_400_000);
    const hours = Math.floor((ms % 86_400_000) / 3_600_000);
    const minutes = Math.max(1, Math.floor((ms % 3_600_000) / 60_000));
    if (days > 0) return `${days} ${days === 1 ? 'dia' : 'dias'} e ${hours}h`;
    if (hours > 0) return `${hours}h e ${minutes}min`;
    return `${minutes} min`;
  });

  readonly isTrialWarning = computed(() => {
    const ms = this.accessService.remainingTimeMs();
    return ms > 0 && ms <= 86_400_000;
  });

  novoLancamento(): void {
    this.lancamento.openRapido({
      defaultMonth: format(this.monthState.month(), 'yyyy-MM-01')
    }).subscribe();
  }

  setTheme(theme: Theme): void {
    this.themeService.setTheme(theme);
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
  }
}
