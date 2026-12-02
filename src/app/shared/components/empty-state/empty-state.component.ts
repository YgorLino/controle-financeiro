// src/app/shared/components/empty-state/empty-state.component.ts
import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

/** Estado vazio com o tom da marca: "Nenhum prego solto por aqui." + ação. */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, MatButtonModule],
  template: `
    <div class="vazio">
      <img src="/assets/brand/meuspregos-mono.svg" alt="" width="48" height="48" class="marca" />
      <h3>{{ title }}</h3>
      @if (message) { <p>{{ message }}</p> }
      @if (actionLabel) {
        <button mat-flat-button color="primary" type="button" (click)="action.emit()">
          <mat-icon>{{ actionIcon }}</mat-icon>{{ actionLabel }}
        </button>
      }
    </div>
  `,
  styles: [`
    .vazio {
      display: flex; flex-direction: column; align-items: center; text-align: center;
      gap: var(--space-2); padding: var(--space-12) var(--space-6);
      background: var(--superficie); border: 1px dashed var(--borda-forte);
      border-radius: var(--radius-lg);
    }
    .marca { opacity: .35; margin-bottom: var(--space-2); }
    :host-context([data-theme="dark"]) .marca { filter: invert(1); }
    h3 { font-family: var(--font-display); font-size: 22px; line-height: 1.2; font-weight: 700; color: var(--grafite); }
    p { max-width: 420px; color: var(--aco); }
    button { margin-top: var(--space-3); }
  `]
})
export class EmptyStateComponent {
  @Input() icon = 'inbox';
  @Input() title = 'Nenhum prego solto por aqui.';
  @Input() message = '';
  @Input() actionLabel = '';
  @Input() actionIcon = 'add';
  @Output() action = new EventEmitter<void>();
}
