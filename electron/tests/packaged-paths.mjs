import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { PRODUCT_NAME } from '../../config/app-config.mjs';
import { DISTRIBUTION_TARGET } from '../../config/distributions.mjs';
import config from '../electron-builder.config.mjs';

const root = resolve(import.meta.dirname, '..');
export const artifactArch = process.env.VOICESTUDIO_RUST_TARGET?.startsWith('aarch64')
  ? 'arm64'
  : process.env.VOICESTUDIO_RUST_TARGET?.startsWith('x86_64')
    ? 'x64'
    : process.arch;
const artifactCandidates =
  process.platform === 'win32'
    ? artifactArch === 'arm64'
      ? ['release/win-arm64-unpacked', 'release/win-unpacked']
      : ['release/win-unpacked']
    : process.platform === 'darwin'
      ? DISTRIBUTION_TARGET === 'mac-app-store'
        ? artifactArch === 'arm64'
          ? [
              `release/mas-arm64/${PRODUCT_NAME}.app/Contents`,
              `release/mas/${PRODUCT_NAME}.app/Contents`,
            ]
          : [
              `release/mas/${PRODUCT_NAME}.app/Contents`,
              `release/mas-x64/${PRODUCT_NAME}.app/Contents`,
            ]
        : artifactArch === 'arm64'
          ? [
              `release/mac-arm64/${PRODUCT_NAME}.app/Contents`,
              `release/mac/${PRODUCT_NAME}.app/Contents`,
            ]
          : [
              `release/mac/${PRODUCT_NAME}.app/Contents`,
              `release/mac-x64/${PRODUCT_NAME}.app/Contents`,
            ]
      : artifactArch === 'arm64'
        ? ['release/linux-arm64-unpacked', 'release/linux-unpacked']
        : ['release/linux-unpacked'];
const artifactRoot = resolve(
  root,
  artifactCandidates.find((candidate) => existsSync(resolve(root, candidate))) ??
    artifactCandidates[0],
);
export const artifactResources = resolve(
  artifactRoot,
  process.platform === 'darwin' ? 'Resources' : 'resources',
);
export const artifactExecutable = resolve(
  artifactRoot,
  process.platform === 'win32'
    ? `${PRODUCT_NAME}.exe`
    : process.platform === 'darwin'
      ? `MacOS/${PRODUCT_NAME}`
      : (config.linux.executableName ?? 'voicestudio-electron'),
);
