import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from './shared/ui/icon.component';
import { SessionStoreService } from './core/services/session-store.service';
import { SettingsService } from './core/services/settings.service';
import { PipelineStore } from './core/services/pipeline-store.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, DatePipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  readonly sessions = inject(SessionStoreService);
  readonly settings = inject(SettingsService);
  readonly store = inject(PipelineStore);
  private readonly router = inject(Router);

  themeIsDark(): boolean {
    return typeof document !== 'undefined' && document.documentElement.dataset['theme'] === 'dark';
  }

  toggleTheme(): void {
    this.settings.toggleTheme();
  }

  newLookup(): void {
    this.store.reset();
    this.sessions.startNewSession();
    void this.router.navigate(['/lookup']);
  }

  openSession(id: string): void {
    this.store.reset();
    void this.sessions.selectSession(id).then(() => {
      const latest = this.sessions.currentLookups()[0];
      if (latest) this.store.showStored(latest.result);
      void this.router.navigate(['/lookup']);
    });
  }

  @HostListener('document:keydown', ['$event'])
  handleShortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
    if (event.key.toLowerCase() === 'n' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      this.newLookup();
    }
  }

  openStoredLatest(id: string): void {
    void this.sessions.selectSession(id);
  }

  protected readonly navItems = [
    { path: '/lookup', label: 'Lookup', icon: 'search' },
    { path: '/library', label: 'Library', icon: 'library' },
    { path: '/settings', label: 'Settings', icon: 'settings' },
    { path: '/about', label: 'About', icon: 'info' },
  ];

  protected readonly mobileNav = [
    { path: '/lookup', label: 'Lookup', icon: 'search' },
    { path: '/library', label: 'Library', icon: 'library' },
    { path: '/settings', label: 'Settings', icon: 'settings' },
    { path: '/about', label: 'About', icon: 'info' },
  ];
}
