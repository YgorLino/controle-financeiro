import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Title, Meta } from '@angular/platform-browser';
import { AuthService } from '../../../../core/services/auth.service';
import { LogoComponent } from '../../../../shared/components/logo/logo.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [LogoComponent, CommonModule, RouterModule],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss'
})
export class LandingPageComponent implements OnInit {
  private titleService = inject(Title);
  private metaService = inject(Meta);
  public auth = inject(AuthService);
  
  currentYear = new Date().getFullYear();
  isScrolled = false;
  isMobileMenuOpen = false;
  activeDemoTab: 'visao' | 'movimentacoes' | 'recorrencias' | 'categorias' = 'visao';

  ngOnInit() {
    this.titleService.setTitle('Meus Pregos — Cada real no seu lugar');
    this.metaService.updateTag({ name: 'description', content: 'Controle suas entradas, saídas, contas e parcelas num painel simples. Cada real no seu lugar. Teste grátis por 3 dias.' });
    this.metaService.updateTag({ property: 'og:title', content: 'Meus Pregos — Cada real no seu lugar' });
    this.metaService.updateTag({ property: 'og:description', content: 'Controle suas entradas, saídas, contas e parcelas num painel simples. Cada real no seu lugar. Teste grátis por 3 dias.' });

    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', () => {
        this.isScrolled = window.scrollY > 20;
      });
    }
  }

  toggleMobileMenu() {
    this.isMobileMenuOpen = !this.isMobileMenuOpen;
  }

  setDemoTab(tab: 'visao' | 'movimentacoes' | 'recorrencias' | 'categorias') {
    this.activeDemoTab = tab;
  }
}
