// src/app/features/transactions/components/quick-entry/quick-entry.component.ts
import {
  Component, ChangeDetectionStrategy, inject, signal, computed, OnInit, ElementRef, viewChild,
  Injector, afterNextRender
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { format, isToday, isYesterday, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { TransactionService } from '../../../../core/services/transaction.service';
import { CategoryService } from '../../../../core/services/category.service';
import { AccountService } from '../../../../core/services/account.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { SupabaseService } from '../../../../core/services/supabase.service';
import { LancamentosEventsService } from '../../../../core/services/lancamentos-events.service';
import { TransactionType } from '../../../../core/models/transaction.model';
import { categoryColor, CATEGORY_PALETTE } from '../../../../shared/utils/category-color.utils';
import { CategoryFormComponent } from '../../../categories/components/category-form/category-form.component';
import { formatBRL } from '../../../../shared/components/money/money.component';

const FORMATO = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const CHAVE_ULTIMA_CONTA = 'mp:lancamento-rapido:conta';
/** Quantas categorias aparecem antes do "Ver todas". */
const CATEGORIAS_VISIVEIS = 6;

export interface QuickEntryDialogData {
  defaultType?: TransactionType;
}

/** O que o diálogo devolve ao fechar. */
export interface QuickEntryResult {
  /** Quantos lançamentos foram salvos enquanto ele esteve aberto. */
  salvos: number;
  /** Pediu para abrir o formulário completo. */
  abrirCompleto?: { tipo: TransactionType };
}

@Component({
  selector: 'app-quick-entry',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatDialogModule, MatButtonModule, MatIconModule, MatFormFieldModule,
    MatInputModule, MatDatepickerModule, MatNativeDateModule, MatProgressSpinnerModule
  ],
  templateUrl: './quick-entry.component.html',
  styleUrl: './quick-entry.component.scss'
})
export class QuickEntryComponent implements OnInit {
  private readonly dialogRef = inject(MatDialogRef<QuickEntryComponent, QuickEntryResult>);
  private readonly transactionService = inject(TransactionService);
  private readonly categoryService = inject(CategoryService);
  private readonly accountService = inject(AccountService);
  private readonly supabase = inject(SupabaseService);
  private readonly notify = inject(NotificationService);
  private readonly events = inject(LancamentosEventsService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly data: QuickEntryDialogData = inject(MAT_DIALOG_DATA, { optional: true }) ?? {};

  private readonly valorInput = viewChild<ElementRef<HTMLInputElement>>('valorInput');

  readonly categoryColor = categoryColor;

  readonly tipo = signal<TransactionType>(this.data.defaultType ?? 'expense');
  readonly valor = signal<number | null>(null);
  readonly valorTexto = signal('');
  readonly valorTocado = signal(false);
  readonly contaId = signal<string | null>(null);
  readonly categoriaId = signal<string | null>(null);
  readonly descricao = signal('');
  readonly data_ = signal<Date>(new Date());
  readonly mudandoData = signal(false);
  readonly verTodasCategorias = signal(false);
  readonly salvando = signal(false);
  readonly salvos = signal(0);
  readonly ultimoSalvo = signal<string | null>(null);

  // Conta nova criada ali mesmo, sem sair do lançamento.
  readonly criandoConta = signal(false);
  readonly novaContaNome = signal('');
  readonly salvandoConta = signal(false);
  private readonly novaContaInput = viewChild<ElementRef<HTMLInputElement>>('novaContaInput');

  /** Contagem de uso de cada categoria nos lançamentos recentes. */
  private readonly usoCategorias = signal<Map<string, number>>(new Map());

  readonly contas = this.accountService.accounts;

  readonly categorias = computed(() => {
    const lista = this.tipo() === 'income'
      ? this.categoryService.incomeCategories()
      : this.categoryService.expenseCategories();
    const uso = this.usoCategorias();
    return [...lista].sort((a, b) =>
      (uso.get(b.id) ?? 0) - (uso.get(a.id) ?? 0) || a.name.localeCompare(b.name, 'pt-BR'));
  });

  readonly categoriasVisiveis = computed(() => {
    const todas = this.categorias();
    if (this.verTodasCategorias() || todas.length <= CATEGORIAS_VISIVEIS + 1) return todas;
    const topo = todas.slice(0, CATEGORIAS_VISIVEIS);
    // A escolhida nunca some da tela.
    const escolhida = todas.find(c => c.id === this.categoriaId());
    return escolhida && !topo.includes(escolhida) ? [...topo, escolhida] : topo;
  });

  readonly categoriasEscondidas = computed(() => this.categorias().length - this.categoriasVisiveis().length);

  readonly valorValido = computed(() => (this.valor() ?? 0) > 0);

  readonly rotuloData = computed(() => {
    const d = this.data_();
    if (isToday(d)) return 'Hoje';
    if (isYesterday(d)) return 'Ontem';
    return format(d, "EEE, d 'de' MMM", { locale: ptBR });
  });

  readonly hoje = new Date();

  async ngOnInit(): Promise<void> {
    try {
      await Promise.all([
        this.categoryService.loadCategories(),
        this.accountService.loadAccounts(),
        this.carregarUsoCategorias()
      ]);
    } catch {
      this.notify.error('Não foi possível carregar categorias e contas.');
    }
    const ultima = localStorage.getItem(CHAVE_ULTIMA_CONTA);
    if (ultima && this.accountService.getById(ultima)) {
      this.contaId.set(ultima);
    } else if (this.contas().length === 1) {
      this.contaId.set(this.contas()[0].id);
    }
  }

  private async carregarUsoCategorias(): Promise<void> {
    const { data } = await this.supabase.client
      .from('transactions')
      .select('category_id')
      .not('category_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(300);
    const mapa = new Map<string, number>();
    for (const t of data ?? []) {
      if (t.category_id) mapa.set(t.category_id, (mapa.get(t.category_id) ?? 0) + 1);
    }
    this.usoCategorias.set(mapa);
  }

  setTipo(tipo: TransactionType): void {
    if (this.tipo() === tipo) return;
    this.tipo.set(tipo);
    // A categoria de saída não serve para entrada (e vice-versa).
    const cat = this.categoryService.getCategoryById(this.categoriaId());
    if (cat && cat.transaction_type !== 'both' && cat.transaction_type !== tipo) this.categoriaId.set(null);
    this.verTodasCategorias.set(false);
  }

  /** Máscara de moeda: os dígitos digitados viram centavos. */
  onValorInput(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    const digitos = el.value.replace(/\D/g, '').slice(0, 11);
    const numero = digitos ? Number(digitos) / 100 : null;
    this.valor.set(numero);
    const texto = numero === null ? '' : FORMATO.format(numero);
    this.valorTexto.set(texto);
    el.value = texto;
  }

  escolherConta(id: string): void {
    this.contaId.set(this.contaId() === id ? null : id);
  }

  escolherCategoria(id: string): void {
    this.categoriaId.set(this.categoriaId() === id ? null : id);
  }

  onDataEscolhida(d: Date | null): void {
    if (d) this.data_.set(d);
    this.mudandoData.set(false);
  }

  voltarParaHoje(): void {
    this.data_.set(new Date());
    this.mudandoData.set(false);
  }

  abrirCompleto(): void {
    this.dialogRef.close({ salvos: this.salvos(), abrirCompleto: { tipo: this.tipo() } });
  }

  fechar(): void {
    this.dialogRef.close({ salvos: this.salvos() });
  }

  async lancar(fazerOutro: boolean): Promise<void> {
    this.valorTocado.set(true);
    if (!this.valorValido() || this.salvando()) {
      this.valorInput()?.nativeElement.focus();
      return;
    }
    this.salvando.set(true);
    const tipo = this.tipo();
    const valor = this.valor()!;
    const categoria = this.categoryService.getCategoryById(this.categoriaId());
    const conta = this.accountService.getById(this.contaId());
    const dia = format(this.data_(), 'yyyy-MM-dd');
    const descricao = this.descricao().trim()
      || categoria?.name
      || (tipo === 'income' ? 'Entrada' : 'Saída') + (conta ? ` · ${conta.name}` : '');

    try {
      await this.transactionService.createTransaction({
        description: descricao,
        transaction_type: tipo,
        amount: valor,
        category_id: categoria?.id ?? null,
        account_id: conta?.id ?? null,
        reference_month: format(startOfMonth(this.data_()), 'yyyy-MM-01'),
        due_date: dia,
        status: 'paid',
        payment_date: dia,
        notes: null,
        is_recurring: false
      });
      if (conta) localStorage.setItem(CHAVE_ULTIMA_CONTA, conta.id);
      else localStorage.removeItem(CHAVE_ULTIMA_CONTA);
      this.salvos.update(n => n + 1);
      this.events.changed();

      const resumo = `${tipo === 'income' ? 'Entrada' : 'Saída'} de ${formatBRL(valor)}${conta ? ' no ' + conta.name : ''}`;
      if (fazerOutro) {
        this.ultimoSalvo.set(`${resumo} lançada.`);
        // Mantém tipo, conta e data; limpa o resto para o próximo.
        this.valor.set(null);
        this.valorTexto.set('');
        this.valorTocado.set(false);
        this.descricao.set('');
        this.categoriaId.set(null);
        const el = this.valorInput()?.nativeElement;
        if (el) { el.value = ''; el.focus(); }
      } else {
        this.notify.success(`${resumo} lançada.`);
        this.dialogRef.close({ salvos: this.salvos() });
      }
    } catch (err: any) {
      this.notify.error(err?.message ?? 'Não foi possível lançar. Tente de novo.');
    } finally {
      this.salvando.set(false);
    }
  }

  // ── Criar categoria e conta sem sair do lançamento ─────────────────────
  novaCategoria(): void {
    this.dialog.open(CategoryFormComponent, {
      width: '440px',
      maxWidth: '96vw',
      panelClass: 'mp-dialog',
      data: { defaultType: this.tipo() }
    }).afterClosed().subscribe((id: string | undefined) => {
      // O serviço já colocou a categoria na lista; aqui só deixa ela escolhida.
      if (id) this.categoriaId.set(id);
    });
  }

  abrirNovaConta(): void {
    this.novaContaNome.set('');
    this.criandoConta.set(true);
    // O botão clicado some da tela; foca o campo assim que ele aparecer.
    afterNextRender(() => this.novaContaInput()?.nativeElement.focus(), { injector: this.injector });
  }

  cancelarNovaConta(): void {
    this.criandoConta.set(false);
  }

  async salvarNovaConta(): Promise<void> {
    const nome = this.novaContaNome().trim();
    if (!nome || this.salvandoConta()) return;
    const existente = this.contas().find(c => c.name.toLowerCase() === nome.toLowerCase());
    if (existente) {
      this.contaId.set(existente.id);
      this.criandoConta.set(false);
      return;
    }
    this.salvandoConta.set(true);
    try {
      const usadas = new Set(this.contas().map(c => c.color.toLowerCase()));
      const cor = (CATEGORY_PALETTE.find(p => !usadas.has(p.hex.toLowerCase())) ?? CATEGORY_PALETTE[0]).hex;
      const conta = await this.accountService.createAccount({ name: nome, color: cor });
      this.contaId.set(conta.id);
      this.criandoConta.set(false);
    } catch (err: any) {
      this.notify.error(err?.message ?? 'Não foi possível criar a conta. Tente de novo.');
    } finally {
      this.salvandoConta.set(false);
    }
  }
}
