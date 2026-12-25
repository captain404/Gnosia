import { ApplicationConfig, isDevMode, provideAppInitializer, inject } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { initializeDatabase } from './core/db/database-lifecycle';
import { SessionStoreService } from './core/services/session-store.service';
import { CombinedDictionaryRepository } from './core/providers/dictionary/combined-dictionary.repository';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideAnimationsAsync(),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerImmediately',
    }),
    provideAppInitializer(() => {
      const sessions = inject(SessionStoreService);
      const dictionary = inject(CombinedDictionaryRepository);
      return initializeDatabase()
        .then(() => dictionary.init())
        .then(() => sessions.init())
        .catch((error: unknown) => console.warn('App initialization completed with warnings.', error));
    }),
  ],
};
