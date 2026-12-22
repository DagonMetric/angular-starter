import { Injectable } from '@angular/core';
import { type ActivatedRouteSnapshot, BaseRouteReuseStrategy } from '@angular/router';

@Injectable()
export class LocalizedRouteReuseStrategy extends BaseRouteReuseStrategy {
  override shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    if (future.routeConfig === curr.routeConfig) {
      return true;
    }

    const futureConfig = future.routeConfig;
    const currConfig = curr.routeConfig;

    if (futureConfig === null || currConfig === null) {
      return false;
    }

    const sharesShellComponent =
      (futureConfig.component !== undefined && futureConfig.component === currConfig.component) ||
      (futureConfig.loadComponent !== undefined && futureConfig.loadComponent === currConfig.loadComponent);

    const sharesChildRoutes =
      (futureConfig.children !== undefined && futureConfig.children === currConfig.children) ||
      (futureConfig.loadChildren !== undefined && futureConfig.loadChildren === currConfig.loadChildren);

    return sharesShellComponent && sharesChildRoutes;
  }
}
