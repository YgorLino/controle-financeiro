// src/app/shared/components/pix-icon/pix-icon.component.ts
import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Ícone do PIX (traço, herda a cor do texto). A fonte de ícones não tem esse símbolo. */
@Component({
  selector: 'app-pix-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path d="M6.2 6.6 10.1 2.7a2.7 2.7 0 0 1 3.8 0l3.9 3.9M6.2 17.4l3.9 3.9a2.7 2.7 0 0 0 3.8 0l3.9-3.9"
            fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M2.7 10.1 5 7.8h1.6c.9 0 1.7.4 2.3 1l2 2c.6.6 1.6.6 2.2 0l2-2c.6-.6 1.4-1 2.3-1H19l2.3 2.3a2.7 2.7 0 0 1 0 3.8L19 16.2h-1.6c-.9 0-1.7-.4-2.3-1l-2-2a1.6 1.6 0 0 0-2.2 0l-2 2c-.6.6-1.4 1-2.3 1H5l-2.3-2.3a2.7 2.7 0 0 1 0-3.8Z"
            fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
    </svg>
  `,
  styles: [`:host { display: inline-flex; width: 20px; height: 20px; flex: none; } svg { display: block; }`]
})
export class PixIconComponent {}
