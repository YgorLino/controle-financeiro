// src/app/features/public/pages/landing/landing.component.ts
import { Component, inject, OnInit, signal, HostListener } from '@angular/core';
import { RouterModule } from '@angular/router';
import { Title, Meta } from '@angular/platform-browser';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../../../core/services/auth.service';
import { PixIconComponent } from '../../../../shared/components/pix-icon/pix-icon.component';
import { LogoComponent } from '../../../../shared/components/logo/logo.component';
import { ProductMockupComponent } from '../../components/product-mockup/product-mockup.component';
import { SITE_TITLE } from '../../../../core/title/page-title.strategy';
import { MatDialog } from '@angular/material/dialog';
import { InstallService } from '../../../../core/services/install.service';
import { abrirInstalacao } from '../../../../shared/components/install-dialog/install-dialog.component';

const DESCRICAO = 'Controle suas entradas, saídas, contas e parcelas num painel simples. Cada real no seu lugar. Teste grátis por 3 dias.';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterModule, MatIconModule, LogoComponent, ProductMockupComponent, PixIconComponent],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss'
})
export class LandingPageComponent implements OnInit {
  private titleService = inject(Title);
  private metaService = inject(Meta);
  public auth = inject(AuthService);
  readonly install = inject(InstallService);
  private readonly dialog = inject(MatDialog);

  baixarApp(): void {
    this.fecharMenu();
    abrirInstalacao(this.install, this.dialog);
  }

  readonly currentYear = new Date().getFullYear();
  readonly isScrolled = signal(false);
  readonly menuAberto = signal(false);

  readonly faq = [
    { p: 'Preciso cadastrar cartão para testar?', r: 'Não. O teste grátis dura 3 dias e não pede cartão. Você só paga, via PIX, se decidir continuar.' },
    { p: 'Vou receber alguma cobrança automática?', r: 'Não. No fim do teste você escolhe se quer assinar e paga via PIX. Não guardamos dados de cartão nem de conta bancária.' },
    { p: 'O que acontece depois dos 3 dias?', r: 'O acesso fica pausado, mas seus dados continuam salvos. Quando assinar, você continua exatamente de onde parou.' },
    { p: 'Funciona no celular?', r: 'Sim. O Meus Pregos foi pensado para o celular e para o computador, com a mesma conta e os mesmos dados.' },
    { p: 'O que está incluído?', r: 'Painel do mês, movimentações, categorias, recorrências, compras parceladas, contas a pagar e exportação em CSV. Tudo em todos os planos.' },
    { p: 'Como funciona o pagamento?', r: 'Por PIX, pelo Mercado Pago. A confirmação costuma levar segundos e o acesso é liberado na hora.' }
  ];

  ngOnInit() {
    this.titleService.setTitle(SITE_TITLE);
    this.metaService.updateTag({ name: 'description', content: DESCRICAO });
    this.metaService.updateTag({ property: 'og:title', content: SITE_TITLE });
    this.metaService.updateTag({ property: 'og:description', content: DESCRICAO });
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.isScrolled.set(window.scrollY > 8);
  }

  @HostListener('document:keydown.escape')
  fecharMenu(): void {
    this.menuAberto.set(false);
  }

  toggleMenu(): void {
    this.menuAberto.update(v => !v);
  }
}
