import { existsSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { AboutPanelOptionsOptions, App, MenuItemConstructorOptions } from 'electron';
import { PRODUCT_NAME } from '../../../config/app-config.mjs';

export const DESKTOP_APP_NAME = PRODUCT_NAME;
/** The product name before the VoiceStudioRed rename; its profile holds the Python runtime. */
export const LEGACY_PROFILE_NAME = 'VoiceStudio';

type IdentityApp = Pick<App, 'setName'> & Partial<Pick<App, 'getPath' | 'setPath'>>;

/**
 * Set before Electron creates the native application menu and before anything
 * reads `userData`. A machine that ran the app under its former name keeps using
 * that profile (multi-GB Python runtime, settings, window state) instead of
 * starting over, as long as no profile exists under the new name yet.
 */
export function installAppIdentity(
  application: IdentityApp,
  exists: (path: string) => boolean = existsSync,
): void {
  application.setName(DESKTOP_APP_NAME);
  if (!application.getPath || !application.setPath) return;
  const userData = application.getPath('userData');
  if (basename(userData) !== DESKTOP_APP_NAME) return; // already overridden
  const legacy = join(dirname(userData), LEGACY_PROFILE_NAME);
  if (legacy !== userData && !exists(userData) && exists(legacy)) {
    application.setPath('userData', legacy);
  }
}

export function createMacApplicationMenuTemplate(): MenuItemConstructorOptions[] {
  return [
    {
      label: DESKTOP_APP_NAME,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
  ];
}

interface AboutApplication {
  setAboutPanelOptions(options: AboutPanelOptionsOptions): void;
}

interface ApplicationMenuInstaller<TMenu> {
  buildFromTemplate(template: MenuItemConstructorOptions[]): TMenu;
  setApplicationMenu(menu: TMenu): void;
}

export function installMacApplicationMenu<TMenu>(
  application: AboutApplication,
  menu: ApplicationMenuInstaller<TMenu>,
  version: string,
): void {
  application.setAboutPanelOptions({
    applicationName: DESKTOP_APP_NAME,
    applicationVersion: version,
    version,
  });
  menu.setApplicationMenu(menu.buildFromTemplate(createMacApplicationMenuTemplate()));
}
