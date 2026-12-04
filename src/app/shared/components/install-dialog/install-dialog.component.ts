// src/app/shared/components/install-dialog/install-dialog.component.ts
import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { InstallService } from '../../../core/services/install.service';

/** Passo a passo para pôr o Meus Pregos na tela inicial quando o navegador não tem o botão de instalar. */
@Component({
  selector: 'app-install-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './install-dialog.component.html',
  styleUrl: './install-dialog.component.scss'
})
export class InstallDialogComponent {
  readonly install = inject(InstallService);
  private readonly dialogRef = inject(MatDialogRef<InstallDialogComponent>);

  fechar(): void { this.dialogRef.close(); }
}

/** "Instalar app": usa o pedido do navegador quando existe; senão mostra o passo a passo. */
export async function abrirInstalacao(install: InstallService, dialog: MatDialog): Promise<void> {
  const usouPedido = await install.pedirInstalacao();
  if (!usouPedido) dialog.open(InstallDialogComponent, { autoFocus: 'dialog' });
}
