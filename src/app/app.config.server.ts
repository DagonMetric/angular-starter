import { type ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';

import { APP_CORE_CONFIG_VALUE } from '@config/app-core.config';
import { provideServerAppCoreConfig } from '@core/tokens/app-core-config.token';

import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes)), provideServerAppCoreConfig(APP_CORE_CONFIG_VALUE)]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
