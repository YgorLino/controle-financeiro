// src/app/features/auth/pages/update-password/update-password.component.ts
import {
  Component, ChangeDetectionStrategy, inject, signal, computed, OnInit, DestroyRef, effect
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../../core/services/auth.service';
import { AuthShellComponent } from '../../../../layout/auth-shell/auth-shell.component';
import { forcaSenha, mensagemErroAuth, ROTULO_FORCA } from '../auth-errors';

type Estado = 'verificando' | 'invalido' | 'formulario' | 'concluido';

function passwordMatch(control: AbstractControl) {
  return control.get('password')?.value === control.get('confirmPassword')?.value ? null : { passwordMismatch: true };
}

/**
 * Definir nova senha (link do e-mail de recuperação).
 * Fica fora do guestGuard/subscriptionGuard: quem chega aqui já tem a sessão
 * de recuperação do Supabase. Sem sessão, o link é inválido ou expirou.
 */
@Component({
  selector: 'app-update-password',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, ReactiveFormsModule,
    MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule,
    AuthShellComponent
  ],
  templateUrl: './update-password.component.html'
})
export class UpdatePasswordComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly estado = signal<Estado>('verificando');
  readonly loading = signal(false);
  readonly showPwd = signal(false);
  readonly erro = signal<string | null>(null);

  readonly form = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]]
  }, { validators: passwordMatch });

  private readonly senha = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  readonly forca = computed(() => forcaSenha(this.senha() ?? ''));
  readonly rotuloForca = computed(() => ROTULO_FORCA[this.forca()]);

  private espera: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // A sessão de recuperação pode chegar logo depois (evento PASSWORD_RECOVERY).
    effect(() => {
      if (this.auth.isAuthenticated() && this.estado() === 'verificando') {
        this.estado.set('formulario');
      }
    }, { allowSignalWrites: true });
    this.destroyRef.onDestroy(() => { if (this.espera) clearTimeout(this.espera); });
  }

  async ngOnInit(): Promise<void> {
    await this.auth.waitUntilReady();
    if (this.auth.isAuthenticated()) { this.estado.set('formulario'); return; }
    // Sem token na URL não há o que esperar; com token, dá um tempo para o Supabase processar.
    const temToken = /access_token|code=|type=recovery/.test(window.location.href);
    this.espera = setTimeout(() => {
      if (this.estado() === 'verificando') this.estado.set('invalido');
    }, temToken ? 4000 : 600);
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
      await this.auth.updatePassword(this.form.value.password!);
      this.estado.set('concluido');
      setTimeout(() => this.irParaPainel(), 2500);
    } catch (err: any) {
      this.erro.set(mensagemErroAuth(err, 'Não foi possível salvar a nova senha. Peça um novo link e tente de novo.'));
    } finally {
      this.loading.set(false);
    }
  }

  irParaPainel(): void {
    if (this.router.url.startsWith('/auth/update-password')) {
      void this.router.navigate(['/dashboard']);
    }
  }
}
