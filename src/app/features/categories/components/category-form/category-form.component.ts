// src/app/features/categories/components/category-form/category-form.component.ts
import {
  Component, ChangeDetectionStrategy, inject, signal, OnInit
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CategoryService } from '../../../../core/services/category.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { Category, CategoryFormData, CategoryTransactionType } from '../../../../core/models/category.model';
import { CATEGORY_PALETTE, categoryColorIndex } from '../../../../shared/utils/category-color.utils';

const PRESET_ICONS: { icone: string; rotulo: string }[] = [
  { icone: 'sell', rotulo: 'Etiqueta' }, { icone: 'payments', rotulo: 'Dinheiro' },
  { icone: 'work', rotulo: 'Trabalho' }, { icone: 'savings', rotulo: 'Cofrinho' },
  { icone: 'home', rotulo: 'Casa' }, { icone: 'bolt', rotulo: 'Energia' },
  { icone: 'water_drop', rotulo: 'Água' }, { icone: 'wifi', rotulo: 'Internet' },
  { icone: 'shopping_cart', rotulo: 'Mercado' }, { icone: 'restaurant', rotulo: 'Restaurante' },
  { icone: 'local_cafe', rotulo: 'Café' }, { icone: 'directions_car', rotulo: 'Carro' },
  { icone: 'local_gas_station', rotulo: 'Combustível' }, { icone: 'directions_bus', rotulo: 'Transporte' },
  { icone: 'local_hospital', rotulo: 'Saúde' }, { icone: 'medication', rotulo: 'Farmácia' },
  { icone: 'school', rotulo: 'Educação' }, { icone: 'fitness_center', rotulo: 'Academia' },
  { icone: 'pets', rotulo: 'Pets' }, { icone: 'child_care', rotulo: 'Filhos' },
  { icone: 'checkroom', rotulo: 'Roupas' }, { icone: 'movie', rotulo: 'Lazer' },
  { icone: 'flight', rotulo: 'Viagem' }, { icone: 'card_giftcard', rotulo: 'Presentes' }
];

@Component({
  selector: 'app-category-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule, MatDialogModule,
    MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule
  ],
  templateUrl: './category-form.component.html',
  styleUrl: './category-form.component.scss'
})
export class CategoryFormComponent implements OnInit {
  private readonly dialogRef = inject(MatDialogRef<CategoryFormComponent>);
  private readonly categoryService = inject(CategoryService);
  private readonly notify = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly data: { category?: Category; defaultType?: CategoryTransactionType } = inject(MAT_DIALOG_DATA) ?? {};
  readonly loading = signal(false);
  readonly colors = CATEGORY_PALETTE;
  readonly icons = PRESET_ICONS;

  get isEdit(): boolean { return !!this.data.category; }

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(30)]],
    transaction_type: [(this.data.defaultType ?? 'expense') as CategoryTransactionType, Validators.required],
    color: [CATEGORY_PALETTE[0].hex as string, Validators.required],
    icon: [PRESET_ICONS[0].icone, Validators.required]
  });

  readonly tipo = toSignal(this.form.controls.transaction_type.valueChanges, { initialValue: this.form.controls.transaction_type.value });
  readonly corIdx = toSignal(this.form.controls.color.valueChanges, { initialValue: this.form.controls.color.value });
  readonly icone = toSignal(this.form.controls.icon.valueChanges, { initialValue: this.form.controls.icon.value });

  /** Índice da cor selecionada na paleta (cores antigas caem na mais próxima). */
  corSelecionada(): number {
    return categoryColorIndex(this.corIdx());
  }

  setTipo(tipo: CategoryTransactionType): void {
    this.form.patchValue({ transaction_type: tipo });
  }

  ngOnInit(): void {
    if (this.data.category) {
      this.form.patchValue({
        name: this.data.category.name,
        transaction_type: this.data.category.transaction_type,
        color: this.data.category.color,
        icon: this.data.category.icon || 'sell'
      });
    }
  }

  selectColor(index: number): void {
    this.form.patchValue({ color: CATEGORY_PALETTE[index].hex });
  }

  selectIcon(icon: string): void {
    this.form.patchValue({ icon });
  }

  async onSave(): Promise<void> {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    try {
      const formData = this.form.value as CategoryFormData;
      if (this.isEdit && this.data.category) {
        const updated = await this.categoryService.updateCategory(this.data.category.id, formData);
        this.notify.success('Categoria atualizada.');
        this.dialogRef.close(updated.id);
      } else {
        const created = await this.categoryService.createCategory(formData);
        this.notify.success('Categoria criada.');
        this.dialogRef.close(created.id);
      }
    } catch (err: any) {
      this.notify.error(err?.message ?? 'Não foi possível salvar a categoria. Tente de novo.');
    } finally {
      this.loading.set(false);
    }
  }
}
