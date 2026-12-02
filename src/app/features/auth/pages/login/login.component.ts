// src/app/features/auth/pages/login/login.component.ts
import {
  Component, ChangeDetectionStrategy, inject, signal, ElementRef, viewChild, afterNextRender
} from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../../core/services/auth.service';
import { mensagemErroAuth } from '../auth-errors';

@Component({
  selector: 'app-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, ReactiveFormsModule,
    MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule
  ],
  templateUrl: './login.component.html'
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  private readonly emailInput = viewChild<ElementRef<HTMLInputElement>>('emailInput');

  readonly loading = signal(false);
  readonly showPassword = signal(false);
  readonly erro = signal<string | null>(null);

  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  constructor() {
    afterNextRender(() => this.emailInput()?.nativeElement.focus());
  }

  async onSubmit(): Promise<void> {
    this.erro.set(null);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    try {
      await this.auth.signIn(this.form.value.email!, this.form.value.password!);
      this.router.navigate(['/dashboard']);
    } catch (err: any) {
      this.erro.set(mensagemErroAuth(err, 'Não foi possível entrar. Tente de novo em instantes.'));
    } finally {
      this.loading.set(false);
    }
  }
}
