// src/app/features/public/components/product-mockup/product-mockup.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Recortes do produto desenhados com o próprio design system (dados fictícios),
 * usados no site de vendas no lugar de prints. Decorativos: aria-hidden.
 */
@Component({
  selector: 'app-product-mockup',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './product-mockup.component.html',
  styleUrl: './product-mockup.component.scss',
  host: { 'aria-hidden': 'true' }
})
export class ProductMockupComponent {
  readonly variant = input<'hero' | 'mes' | 'contas' | 'plano'>('hero');
}
