// src/app/core/services/app-update.service.ts
import { Injectable, inject } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { MatSnackBar } from '@angular/material/snack-bar';

/**
 * Com o service worker, o app abre do cache do celular e a versão nova baixa em segundo plano.
 * Quando ela fica pronta, avisamos e a pessoa atualiza com um toque.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly sw = inject(SwUpdate);
  private readonly snackBar = inject(MatSnackBar);
  private avisado = false;

  iniciar(): void {
    if (!this.sw.isEnabled) return;

    this.sw.versionUpdates.subscribe((evento) => {
      if (evento.type === 'VERSION_READY') this.avisar();
    });
    // Cache corrompido ou apagado pelo sistema: recarrega do servidor.
    this.sw.unrecoverable.subscribe(() => document.location.reload());

    // App instalado fica aberto por dias: confere de novo ao voltar para ele.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.sw.checkForUpdate().catch(() => {});
    });
  }

  private avisar(): void {
    if (this.avisado) return;
    this.avisado = true;
    this.snackBar
      .open('Nova versão do Meus Pregos disponível.', 'Atualizar', { duration: 0, panelClass: ['snack-info'] })
      .onAction()
      .subscribe(() => document.location.reload());
  }
}
