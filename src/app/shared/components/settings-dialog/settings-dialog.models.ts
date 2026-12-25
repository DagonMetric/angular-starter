export const SETTINGS_DIALOG_SECTIONS = ['color-mode', 'text-size', 'language', 'cookies'] as const;

export type SettingsDialogSection = (typeof SETTINGS_DIALOG_SECTIONS)[number];

export interface SettingsDialogData {
  readonly section?: SettingsDialogSection;
}

export const SETTINGS_DIALOG_HIGHLIGHT_DURATION_MS = 2000;
export const SETTINGS_DIALOG_QUERY_PARAM = 'open-dialog';
export const SETTINGS_DIALOG_QUERY_VALUE = 'settings';
export const SETTINGS_DIALOG_SECTION_QUERY_PARAM = 'dialog-section';

export function isSettingsDialogSection(value: unknown): value is SettingsDialogSection {
  return (
    typeof value === 'string' && (SETTINGS_DIALOG_SECTIONS as readonly string[]).includes(value.trim().toLowerCase())
  );
}
