// src/app/shared/utils/cooldown.ts
import { DestroyRef, signal } from '@angular/core';

/** Contador regressivo (em segundos) para liberar "Reenviar". */
export function createCooldown(destroyRef: DestroyRef) {
  const restante = signal(0);
  let timer: ReturnType<typeof setInterval> | null = null;
  const parar = () => { if (timer) { clearInterval(timer); timer = null; } };
  destroyRef.onDestroy(parar);
  return {
    restante: restante.asReadonly(),
    iniciar(segundos = 60) {
      parar();
      restante.set(segundos);
      timer = setInterval(() => {
        restante.update(s => s - 1);
        if (restante() <= 0) parar();
      }, 1000);
    }
  };
}
