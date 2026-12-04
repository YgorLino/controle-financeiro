// src/app/features/settings/pages/settings/settings.component.ts
import {
  Component, ChangeDetectionStrategy, OnInit, inject, signal, computed, DestroyRef, afterNextRender
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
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
import { AccountService } from '../../../../core/services/account.service';
import { CategoryService } from '../../../../core/services/category.service';
import { TransactionService } from '../../../../core/services/transaction.service';
import { RecurringTransactionService } from '../../../../core/services/recurring-transaction.service';
import { LancamentosEventsService } from '../../../../core/services/lancamentos-events.service';
import { Account } from '../../../../core/models/account.model';
import { CATEGORY_PALETTE, categoryColor } from '../../../../shared/utils/category-color.utils';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';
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
  private readonly accountService = inject(AccountService);
  private readonly categoryService = inject(CategoryService);
  private readonly transactionService = inject(TransactionService);
  private readonly recurringService = inject(RecurringTransactionService);
  private readonly events = inject(LancamentosEventsService);
  private readonly route = inject(ActivatedRoute);

  constructor() {
    // Vindo de um link com #contas (ex.: "Gerenciar contas" no painel), rola até a seção.
    afterNextRender(() => {
      const alvo = this.route.snapshot.fragment;
      if (alvo) document.getElementById(alvo)?.scrollIntoView({ block: 'start' });
    });
  }
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  // ── Contas ──────────────────────────────────────────────────────────────
  readonly contas = this.accountService.accounts;
  readonly paleta = CATEGORY_PALETTE;
  readonly categoryColor = categoryColor;
  /** null = formulário fechado; 'nova' = criando; id = editando essa conta. */
  readonly contaEditando = signal<string | null>(null);
  readonly contaNome = signal('');
  readonly contaCor = signal<string>(CATEGORY_PALETTE[0].hex);
  readonly contaSalvando = signal(false);

  // ── Zerar conta ─────────────────────────────────────────────────────────
  readonly PALAVRA_ZERAR = 'ZERAR';
  readonly zerarAberto = signal(false);
  readonly zerarTexto = signal('');
  readonly zerarLiberado = computed(() => this.zerarTexto().trim().toUpperCase() === this.PALAVRA_ZERAR);
  readonly zerando = signal(false);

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
    this.accountService.loadAccounts().catch(() =>
      this.notify.error('Não foi possível carregar suas contas.'));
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

  // ── Contas ──────────────────────────────────────────────────────────────
  novaConta(): void {
    this.contaNome.set('');
    // Sugere a primeira cor ainda não usada.
    const usadas = new Set(this.contas().map(c => c.color.toLowerCase()));
    const livre = CATEGORY_PALETTE.find(p => !usadas.has(p.hex.toLowerCase()));
    this.contaCor.set((livre ?? CATEGORY_PALETTE[0]).hex);
    this.contaEditando.set('nova');
  }

  editarConta(c: Account): void {
    this.contaNome.set(c.name);
    this.contaCor.set(c.color);
    this.contaEditando.set(c.id);
  }

  cancelarConta(): void {
    this.contaEditando.set(null);
  }

  async salvarConta(): Promise<void> {
    const nome = this.contaNome().trim();
    if (!nome) return;
    const editando = this.contaEditando();
    const repetida = this.contas().some(c => c.id !== editando && c.name.toLowerCase() === nome.toLowerCase());
    if (repetida) { this.notify.error(`Você já tem uma conta chamada "${nome}".`); return; }
    this.contaSalvando.set(true);
    try {
      if (editando === 'nova') {
        await this.accountService.createAccount({ name: nome, color: this.contaCor() });
        this.notify.success(`Conta "${nome}" criada.`);
      } else if (editando) {
        await this.accountService.updateAccount(editando, { name: nome, color: this.contaCor() });
        this.notify.success('Conta atualizada.');
      }
      this.contaEditando.set(null);
    } catch (err: any) {
      this.notify.error(err?.message ?? 'Não foi possível salvar a conta. Tente de novo.');
    } finally {
      this.contaSalvando.set(false);
    }
  }

  excluirConta(c: Account): void {
    this.dialog.open(ConfirmDialogComponent, {
      width: '420px', maxWidth: '96vw', panelClass: 'mp-dialog',
      data: {
        title: `Excluir a conta "${c.name}"?`,
        message: 'Os lançamentos dela continuam salvos, só ficam sem conta.',
        confirmLabel: 'Excluir conta',
        danger: true
      }
    }).afterClosed().subscribe(async ok => {
      if (!ok) return;
      try {
        await this.accountService.deleteAccount(c.id);
        if (this.contaEditando() === c.id) this.contaEditando.set(null);
        this.events.changed();
        this.notify.success('Conta excluída.');
      } catch (err: any) {
        this.notify.error(err?.message ?? 'Não foi possível excluir a conta.');
      }
    });
  }

  // ── Zerar conta ─────────────────────────────────────────────────────────
  abrirZerar(): void {
    this.zerarTexto.set('');
    this.zerarAberto.set(true);
  }

  fecharZerar(): void {
    this.zerarAberto.set(false);
    this.zerarTexto.set('');
  }

  async zerarConta(): Promise<void> {
    if (!this.zerarLiberado() || this.zerando()) return;
    this.zerando.set(true);
    try {
      await this.transactionService.resetAllData();
      await Promise.all([
        this.categoryService.loadCategories(),
        this.accountService.loadAccounts(),
        this.recurringService.loadRecurring()
      ]);
      this.events.changed();
      this.fecharZerar();
      this.notify.success('Pronto. Sua conta está zerada e pronta para começar de novo.');
      this.router.navigate(['/dashboard']);
    } catch (err: any) {
      this.notify.error(err?.message ?? 'Não foi possível zerar a conta. Nada foi apagado. Tente de novo.');
    } finally {
      this.zerando.set(false);
    }
  }
}
