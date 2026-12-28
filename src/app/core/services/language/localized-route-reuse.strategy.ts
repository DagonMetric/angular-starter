import { Injectable } from '@angular/core';
import { type ActivatedRouteSnapshot, BaseRouteReuseStrategy, type Route } from '@angular/router';

function hasSameComponent(a: Route, b: Route): boolean {
  return (
    (a.component !== undefined && a.component === b.component) ||
    (a.loadComponent !== undefined && a.loadComponent === b.loadComponent)
  );
}

function hasSameResolve(a: Route, b: Route): boolean {
  const resA = a.resolve;
  const resB = b.resolve;
  if (resA === resB) {
    return true;
  }
  if (!resA || !resB) {
    return false;
  }

  const keysA = Object.keys(resA);
  const keysB = Object.keys(resB);
  if (keysA.length !== keysB.length) {
    return false;
  }

  return keysA.every((key) => Object.hasOwn(resB, key) && resA[key] === resB[key]);
}

function hasEquivalentChildren(a: readonly Route[] | undefined, b: readonly Route[] | undefined): boolean {
  if (a === undefined || b === undefined) {
    return false;
  }

  if (a === b) {
    return true;
  }

  if (a.length !== b.length) {
    return false;
  }

  return a.every((childA, index) => {
    const childB = b[index];
    return (
      childA === childB ||
      (childA.path === childB.path &&
        childA.pathMatch === childB.pathMatch &&
        childA.redirectTo === childB.redirectTo &&
        childA.component === childB.component &&
        childA.loadComponent === childB.loadComponent &&
        childA.loadChildren === childB.loadChildren)
    );
  });
}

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

    if (!hasSameComponent(futureConfig, currConfig)) {
      return false;
    }

    // Reuse sibling localized parent/shell routes (e.g., '' <-> 'my') sharing equivalent child routes
    // even when individual child routes attach locale-specific `resolve` maps.
    const sharesChildRoutes =
      hasEquivalentChildren(futureConfig.children, currConfig.children) ||
      (futureConfig.loadChildren !== undefined && futureConfig.loadChildren === currConfig.loadChildren);

    if (sharesChildRoutes) {
      return true;
    }

    // Reuse cloned child page routes with identical path, component/loadComponent, and resolvers;
    // when resolvers differ (e.g., per-locale content loaders), return false so Angular runs the new resolver.
    return (
      futureConfig.path === currConfig.path &&
      futureConfig.pathMatch === currConfig.pathMatch &&
      hasSameResolve(futureConfig, currConfig)
    );
  }
}
