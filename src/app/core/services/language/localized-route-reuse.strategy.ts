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

    return (
      futureConfig !== null &&
      currConfig !== null &&
      futureConfig.component !== undefined &&
      futureConfig.component === currConfig.component &&
      futureConfig.children !== undefined &&
      futureConfig.children === currConfig.children
    );
  }
}
