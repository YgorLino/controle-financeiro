// src/app/core/services/notification.service.ts
import { Injectable, inject } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

/** Toasts curtos, em português. O MatSnackBar já anuncia via aria-live (role="status"). */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  private defaultConfig: MatSnackBarConfig = {
    duration: 4000,
    horizontalPosition: 'center',
    verticalPosition: 'bottom',
    politeness: 'polite'
  };

  success(message: string): void {
    this.snackBar.open(message, 'Fechar', { ...this.defaultConfig, panelClass: ['snack-success'] });
  }

  error(message: string): void {
    this.snackBar.open(message, 'Fechar', {
      ...this.defaultConfig,
      duration: 6000,
      politeness: 'assertive',
      panelClass: ['snack-error']
    });
  }

  info(message: string): void {
    this.snackBar.open(message, 'Fechar', { ...this.defaultConfig, panelClass: ['snack-info'] });
  }

  /** Toast com ação "Desfazer" (ex.: marcar como pago). */
  withUndo(message: string, onUndo: () => void | Promise<void>): void {
    const ref = this.snackBar.open(message, 'Desfazer', {
      ...this.defaultConfig,
      duration: 6000,
      panelClass: ['snack-success']
    });
    ref.onAction().subscribe(() => void onUndo());
  }
}
