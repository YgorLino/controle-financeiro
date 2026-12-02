// src/app/layout/auth-layout/auth-layout.component.ts
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthShellComponent } from '../auth-shell/auth-shell.component';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [RouterOutlet, AuthShellComponent],
  template: `<app-auth-shell><router-outlet /></app-auth-shell>`
})
export class AuthLayoutComponent {}
