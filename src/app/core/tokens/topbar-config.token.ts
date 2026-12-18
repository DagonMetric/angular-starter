import { type EnvironmentProviders, InjectionToken, type Type, makeEnvironmentProviders } from '@angular/core';
import type { MatDialogConfig } from '@angular/material/dialog';

import type { SiteNavItem } from './site-config.token';

export type TopbarNavPosition =
  'toolbar-left' | 'content-container-left' | 'center' | 'content-container-right' | 'toolbar-right';

export type TopbarBrandPosition = 'toolbar-left' | 'beside-content-container';

export type TopbarSiteTitleMobileMode = 'marquee' | 'ellipsis' | 'hide';

export type TopbarBuiltInDialog = 'settings';

export interface TopbarMoreMenuLinkItem {
  type: 'link';
  id: string;
  labelKey: string;
  icon?: string;
  path: string;
  external?: boolean;
  disabled?: boolean;
}

export interface TopbarMoreMenuDialogItem {
  type: 'dialog';
  id: string;
  labelKey?: string;
  icon?: string;
  dialog?: TopbarBuiltInDialog;
  component?: Type<unknown>;
  loadComponent?: () => Promise<Type<unknown>>;
  dialogConfig?: MatDialogConfig;
  disabled?: boolean;
}

export interface TopbarMoreMenuActionItem {
  type: 'action';
  id: string;
  labelKey: string;
  icon?: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface TopbarMoreMenuToggleItem {
  type: 'toggle';
  id: string;
  labelKey: string;
  icon?: string;
  checked: () => boolean;
  onToggle: (checked: boolean) => void;
  disabled?: boolean;
}

export interface TopbarMoreMenuCheckboxItem {
  type: 'checkbox';
  id: string;
  labelKey: string;
  icon?: string;
  checked: () => boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export interface TopbarMoreMenuComponentItem {
  type: 'component';
  id: string;
  component: Type<unknown>;
  inputs?: Record<string, unknown>;
}

export interface TopbarMoreMenuDividerItem {
  type: 'divider';
  id: string;
}

export type TopbarMoreMenuItem =
  | TopbarMoreMenuLinkItem
  | TopbarMoreMenuDialogItem
  | TopbarMoreMenuActionItem
  | TopbarMoreMenuToggleItem
  | TopbarMoreMenuCheckboxItem
  | TopbarMoreMenuComponentItem
  | TopbarMoreMenuDividerItem;

export interface TopbarConfig {
  brandPosition: TopbarBrandPosition;
  showSiteTitle: boolean;
  siteTitleMobileMode: TopbarSiteTitleMobileMode;
  showMainNav: boolean;
  mainNavItems?: readonly SiteNavItem[];
  mainNavPosition: TopbarNavPosition;
  showMainNavIcons: boolean;
  showLanguagePicker: boolean;
  showColorModePicker: boolean;
  showTextSizePicker: boolean;
  moreMenuItems: readonly TopbarMoreMenuItem[];
}

export const DEFAULT_TOPBAR_CONFIG: TopbarConfig = {
  brandPosition: 'beside-content-container',
  showSiteTitle: true,
  siteTitleMobileMode: 'marquee',
  showMainNav: true,
  mainNavPosition: 'content-container-left',
  showMainNavIcons: false,
  showLanguagePicker: false,
  showColorModePicker: false,
  showTextSizePicker: false,
  moreMenuItems: [
    {
      type: 'dialog',
      id: 'settings',
      icon: 'settings',
      dialog: 'settings'
    }
  ]
};

export const TOPBAR_CONFIG = new InjectionToken<TopbarConfig>('TOPBAR_CONFIG', {
  providedIn: 'root',
  factory: () => DEFAULT_TOPBAR_CONFIG
});

export function provideTopbarConfig(config: Partial<TopbarConfig>): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: TOPBAR_CONFIG,
      useValue: {
        ...DEFAULT_TOPBAR_CONFIG,
        ...config
      }
    }
  ]);
}
