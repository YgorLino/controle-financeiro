// src/app/features/settings/pages/settings/settings.component.ts
import {
  Component, ChangeDetectionStrategy, OnInit, inject, signal, computed, DestroyRef
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators, AbstractControl } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ThemeService, Theme } from '../../../../core/services/theme.service';
import { AccessService } from '../../../../core/services/access.service';
import { forcaSenha, mensagemErroAuth, ROTULO_FORCA } from '../../../auth/pages/auth-errors';

function passwordMatchValidator(control: AbstractControl) {
  const pass = control.get('newPassword')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return pass === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, ReactiveFormsModule, NgTemplateOutlet,
    MatFormFieldModule, MatInputModule, MatButtonModule,
    MatIconModule, MatProgressSpinnerModule
  ],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss'
})
export class SettingsComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly themeService = inject(ThemeService);
  private readonly notify = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  public readonly accessService = inject(AccessService);

  readonly profileLoading = signal(false);
  readonly passwordLoading = signal(false);
  readonly showPwd = signal(false);

  readonly currentTheme = this.themeService.theme;
  readonly temas: { valor: Theme; rotulo: string; icone: string }[] = [
    { valor: 'light', rotulo: 'Claro', icone: 'light_mode' },
    { valor: 'dark', rotulo: 'Escuro', icone: 'dark_mode' },
    { valor: 'system', rotulo: 'Sistema', icone: 'contrast' }
  ];

  readonly profileForm = this.formBuilder.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: [{ value: '', disabled: true }]
  });

  readonly passwordForm = this.formBuilder.group({
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', Validators.required]
  }, { validators: passwordMatchValidator });

  /** Nome salvo; o botão Salvar só acende quando o campo muda. */
  private readonly nomeSalvo = signal('');
  private readonly nomeAtual = signal('');
  readonly perfilAlterado = computed(() => this.nomeAtual().trim() !== this.nomeSalvo().trim() && this.nomeAtual().trim() !== '');

  private readonly senhaAtual = signal('');
  readonly forca = computed(() => forcaSenha(this.senhaAtual()));
  readonly rotuloForca = computed(() => ROTULO_FORCA[this.forca()]);

  readonly plano = computed(() => {
    const s = this.accessService.accessStatus();
    const data = (iso: string | null | undefined) => iso ? format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR }) : '';
    if (this.accessService.isTrial()) {
      return { nome: 'Teste grátis', estado: 'teste', texto: `Seu teste vai até ${data(s?.trial_ends_at)}.`, acao: 'Assinar agora' };
    }
    if (this.accessService.isPaid()) {
      return { nome: 'Assinatura ativa', estado: 'ativo', texto: `Renova ou vence em ${data(s?.subscription_expires_at)}.`, acao: 'Ver planos' };
    }
    return { nome: 'Plano expirado', estado: 'expirado', texto: 'Assine para voltar a lançar e ver seus números.', acao: 'Assinar agora' };
  });

  ngOnInit(): void {
    const profile = this.auth.profile();
    if (profile) {
      this.profileForm.patchValue({ name: profile.name, email: profile.email });
      this.nomeSalvo.set(profile.name ?? '');
      this.nomeAtual.set(profile.name ?? '');
    }
    this.profileForm.controls.name.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(v => this.nomeAtual.set(v ?? ''));
    this.passwordForm.controls.newPassword.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(v => this.senhaAtual.set(v ?? ''));
  }

  userInitial(): string {
    return (this.auth.profile()?.name ?? 'U').charAt(0).toUpperCase();
  }

  userSince(): string {
    const date = this.auth.profile()?.created_at;
    if (!date) return '';
    return new Date(date).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) { this.profileForm.markAllAsTouched(); return; }
    if (!this.perfilAlterado()) return;
    this.profileLoading.set(true);
    try {
      const nome = this.profileForm.value.name!.trim();
      await this.auth.updateProfile({ name: nome });
      this.nomeSalvo.set(nome);
      this.profileForm.markAsPristine();
      this.notify.success('Perfil salvo.');
    } catch (err: any) {
      this.notify.error(err?.message ?? 'Não foi possível salvar o perfil. Tente de novo.');
    } finally {
      this.profileLoading.set(false);
    }
  }

  descartarPerfil(): void {
    this.profileForm.patchValue({ name: this.nomeSalvo() });
    this.profileForm.markAsPristine();
  }

  async savePassword(): Promise<void> {
    if (this.passwordForm.invalid) { this.passwordForm.markAllAsTouched(); return; }
    this.passwordLoading.set(true);
    try {
      await this.auth.updatePassword(this.passwordForm.value.newPassword!);
      this.notify.success('Senha trocada. Use a nova no próximo acesso.');
      this.passwordForm.reset();
    } catch (err: any) {
      this.notify.error(mensagemErroAuth(err, 'Não foi possível trocar a senha. Tente de novo.'));
    } finally {
      this.passwordLoading.set(false);
    }
  }

  setTheme(theme: Theme): void {
    this.themeService.setTheme(theme);
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
  }
}
