import { Component, ChangeDetectionStrategy, inject, signal, computed, OnDestroy } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { SubscriptionService, PixPaymentResponse } from '../../../../core/services/subscription.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { AuthService } from '../../../../core/services/auth.service';
import { AccessService } from '../../../../core/services/access.service';
import { PixIconComponent } from '../../../../shared/components/pix-icon/pix-icon.component';
import { AuthShellComponent, AuthBeneficio } from '../../../../layout/auth-shell/auth-shell.component';

@Component({
  selector: 'app-subscription',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AuthShellComponent,
    PixIconComponent,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './subscription.component.html',
  styleUrl: './subscription.component.scss'
})
export class SubscriptionComponent implements OnDestroy {
  private readonly subService = inject(SubscriptionService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);
  public readonly accessService = inject(AccessService);

  readonly loading = signal(false);
  readonly pixData = signal<PixPaymentResponse | null>(null);
  readonly planoEscolhido = signal<'monthly' | 'annual' | null>(null);
  readonly confirmado = signal(false);
  readonly copiado = signal(false);

  readonly beneficios: AuthBeneficio[] = [
    { icon: 'pix', texto: 'Pagamento via PIX, liberação imediata' },
    { icon: 'block', texto: 'Sem cobrança automática nem fidelidade' },
    { icon: 'lock', texto: 'Seus dados continuam salvos' }
  ];

  readonly incluso = [
    'Lançamentos, categorias e recorrências sem limite',
    'Contas a pagar, parcelas e renda comprometida',
    'Gráficos do mês e evolução de 6 meses',
    'Exportação em CSV e tema escuro'
  ];

  /** Dias inteiros restantes de acesso (teste ou assinatura). */
  readonly diasRestantes = computed(() => Math.ceil(this.accessService.remainingTimeMs() / 86_400_000));

  readonly aviso = computed<{ tipo: 'info' | 'alerta' | 'perigo'; texto: string } | null>(() => {
    const dias = this.diasRestantes();
    const plural = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
    if (this.accessService.isExpired()) {
      const s = this.accessService.accessStatus();
      return {
        tipo: 'perigo',
        texto: s?.subscription_expires_at ? 'Sua assinatura venceu. Seus dados continuam salvos.' : 'Seu teste grátis terminou. Seus dados continuam salvos.'
      };
    }
    if (this.accessService.isTrial()) {
      return { tipo: dias <= 1 ? 'alerta' : 'info', texto: dias <= 1 ? 'Seu teste grátis termina hoje.' : `Seu teste grátis termina em ${plural(dias)}.` };
    }
    if (this.accessService.isPaid()) {
      return { tipo: dias <= 7 ? 'alerta' : 'info', texto: `Sua assinatura vence em ${plural(dias)}. Renovando agora, o novo período é somado ao atual.` };
    }
    return null;
  });
  
  private pollingInterval: ReturnType<typeof setInterval> | null = null;
  private pollingInProgress = false;

  async selectPlan(plan: 'monthly' | 'annual') {
    this.planoEscolhido.set(plan);
    this.loading.set(true);
    try {
      const data = await this.subService.createPixPayment(plan);
      this.pixData.set(data);
      this.startPolling();
    } catch (err: any) {
      this.notify.error(err.message || 'Erro ao gerar o PIX');
    } finally {
      this.loading.set(false);
    }
  }

  async copyPix() {
    const data = this.pixData();
    if (data?.qr_code) {
      await navigator.clipboard.writeText(data.qr_code);
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 3000);
      this.notify.success('Código PIX copiado.');
    }
  }

  cancelPayment() {
    this.stopPolling();
    this.pixData.set(null);
  }

  async logout() {
    this.stopPolling();
    await this.auth.signOut();
  }

  private startPolling() {
    this.stopPolling();
    void this.checkPaymentStatus();
    this.pollingInterval = setInterval(() => void this.checkPaymentStatus(), 5000);
  }

  private async checkPaymentStatus(): Promise<void> {
    if (this.pollingInProgress) return;
    this.pollingInProgress = true;

    try {
      await this.accessService.refreshAccessStatus();
      if (!this.accessService.isPaid()) return;

      await this.auth.reloadProfile();
      this.stopPolling();
      this.confirmado.set(true);
      this.notify.success('Pagamento confirmado. Tudo pregado no lugar ✓');
      await new Promise(r => setTimeout(r, 1800));
      this.pixData.set(null);
      await this.router.navigate(['/dashboard']);
    } catch (error) {
      console.error('Error checking payment status:', error);
    } finally {
      this.pollingInProgress = false;
    }
  }

  private stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  ngOnDestroy() {
    this.stopPolling();
  }
}
