import { type ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';

import { SITE_CONFIG_VALUE } from '@config/site.config';
import { provideServerSiteConfig } from '@core/tokens/site-config.token';

import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes)), provideServerSiteConfig(SITE_CONFIG_VALUE)]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
