// src/app/features/auth/pages/reset-password/reset-password.component.ts
import {
  Component, ChangeDetectionStrategy, inject, signal, DestroyRef,
  ElementRef, viewChild, afterNextRender
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { createCooldown } from '../../../../shared/utils/cooldown';
import { mensagemErroAuth } from '../auth-errors';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, ReactiveFormsModule,
    MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule
  ],
  templateUrl: './reset-password.component.html'
})
export class ResetPasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly fb = inject(FormBuilder);
  private readonly emailInput = viewChild<ElementRef<HTMLInputElement>>('emailInput');

  readonly loading = signal(false);
  readonly sent = signal(false);
  readonly erro = signal<string | null>(null);
  readonly cooldown = createCooldown(inject(DestroyRef));

  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]]
  });

  constructor() {
    afterNextRender(() => this.emailInput()?.nativeElement.focus());
  }

  async onSubmit(): Promise<void> {
    this.erro.set(null);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    try {
      await this.auth.resetPassword(this.form.value.email!);
      this.sent.set(true);
      this.cooldown.iniciar(60);
    } catch (err: any) {
      this.erro.set(mensagemErroAuth(err, 'Não foi possível enviar o link agora. Tente de novo em instantes.'));
    } finally {
      this.loading.set(false);
    }
  }

  async reenviar(): Promise<void> {
    if (this.cooldown.restante() > 0) return;
    this.loading.set(true);
    try {
      await this.auth.resetPassword(this.form.value.email!);
      this.notify.success('Link reenviado.');
      this.cooldown.iniciar(60);
    } catch (err: any) {
      this.notify.error(mensagemErroAuth(err, 'Não foi possível reenviar agora. Tente em instantes.'));
    } finally {
      this.loading.set(false);
    }
  }
}
