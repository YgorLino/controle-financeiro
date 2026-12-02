// src/app/layout/auth-shell/auth-shell.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { PixIconComponent } from '../../shared/components/pix-icon/pix-icon.component';
import { LogoComponent } from '../../shared/components/logo/logo.component';

export interface AuthBeneficio { icon: string; texto: string; }

const PADRAO: AuthBeneficio[] = [
  { icon: 'calendar_month', texto: 'O mês inteiro num painel só' },
  { icon: 'notifications', texto: 'Contas, parcelas e recorrências no lugar' },
  { icon: 'lock', texto: 'Seus dados são só seus' }
];

/**
 * Casca das telas de autenticação e da assinatura: painel ferro à esquerda
 * (45%) com padrão de "cabeças de prego" e conteúdo à direita.
 * No celular, só o conteúdo, com a assinatura no topo.
 */
@Component({
  selector: 'app-auth-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatIconModule, LogoComponent, PixIconComponent],
  template: `
    <div class="auth">
      <aside class="painel" aria-label="Meus Pregos">
        <a routerLink="/" class="painel-marca" aria-label="Meus Pregos, página inicial">
          <app-logo variant="escuro" [size]="36" />
        </a>
        <div class="painel-conteudo">
          <img class="simbolo-grande" src="/assets/brand/meuspregos-simbolo-escuro.svg" alt="" width="120" height="120" />
          <p class="slogan">Cada real no seu lugar.</p>
          <ul class="beneficios">
            @for (b of beneficios(); track b.texto) {
              <li>@if (b.icon === 'pix') { <app-pix-icon /> } @else { <mat-icon aria-hidden="true">{{ b.icon }}</mat-icon> }<span>{{ b.texto }}</span></li>
            }
          </ul>
        </div>
      </aside>

      <main class="area" [class.larga]="largo()">
        <a routerLink="/" class="marca-mobile" aria-label="Meus Pregos, página inicial">
          <app-logo [size]="32" />
        </a>
        <div class="miolo">
          <ng-content />
        </div>
      </main>
    </div>
  `,
  styleUrl: './auth-shell.component.scss'
})
export class AuthShellComponent {
  readonly beneficios = input<AuthBeneficio[]>(PADRAO);
  /** Conteúdo mais largo (ex.: planos da assinatura). */
  readonly largo = input(false);
}
