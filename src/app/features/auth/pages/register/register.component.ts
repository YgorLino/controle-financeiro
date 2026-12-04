// src/app/features/auth/pages/register/register.component.ts
import {
  Component, ChangeDetectionStrategy, inject, signal, computed, DestroyRef,
  ElementRef, viewChild, afterNextRender
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators, AbstractControl } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { createCooldown } from '../../../../shared/utils/cooldown';
import { forcaSenha, mensagemErroAuth, ROTULO_FORCA } from '../auth-errors';

function passwordMatch(control: AbstractControl) {
  const password = control.get('password')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return password === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-register',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, ReactiveFormsModule,
    MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule
  ],
  templateUrl: './register.component.html'
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);
  private readonly fb = inject(FormBuilder);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  readonly loading = signal(false);
  readonly showPwd = signal(false);
  readonly erro = signal<string | null>(null);
  readonly enviadoPara = signal<string | null>(null);
  readonly cooldown = createCooldown(inject(DestroyRef));

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]]
  }, { validators: passwordMatch });

  private readonly senha = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  readonly forca = computed(() => forcaSenha(this.senha() ?? ''));
  readonly rotuloForca = computed(() => ROTULO_FORCA[this.forca()]);

  constructor() {
    afterNextRender(() => this.nameInput()?.nativeElement.focus());
  }

  confirmacaoInvalida(): boolean {
    const c = this.form.get('confirmPassword');
    return !!c?.touched && this.form.hasError('passwordMismatch') && !c.hasError('required');
  }

  async onSubmit(): Promise<void> {
    this.erro.set(null);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    try {
      const { session } = await this.cadastrar();
      if (session) {
        // Confirmação de e-mail desligada no Supabase: a conta já vem logada.
        this.router.navigate(['/dashboard']);
        return;
      }
      this.enviadoPara.set(this.form.value.email!);
      this.cooldown.iniciar(60);
    } catch (err: any) {
      this.erro.set(mensagemErroAuth(err, 'Não foi possível criar sua conta. Tente de novo em instantes.'));
    } finally {
      this.loading.set(false);
    }
  }

  /** Reenvia o e-mail de confirmação repetindo o cadastro (o Supabase reenvia para contas não confirmadas). */
  async reenviar(): Promise<void> {
    if (this.cooldown.restante() > 0) return;
    this.loading.set(true);
    try {
      await this.cadastrar();
      this.notify.success('Enviamos o e-mail de novo.');
      this.cooldown.iniciar(60);
    } catch (err: any) {
      this.notify.error(mensagemErroAuth(err, 'Não foi possível reenviar agora. Tente em instantes.'));
    } finally {
      this.loading.set(false);
    }
  }

  private cadastrar() {
    return this.auth.signUp(this.form.value.email!, this.form.value.password!, this.form.value.name!);
  }
}
