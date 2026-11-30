// The app version comes from package.json (injected by Vite as __APP_VERSION__).
// Release: bump package.json "version", add a dated CHANGELOG.md section, tag vX.Y.Z.
/* global __APP_VERSION__ */
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0-dev';
export const REPO_URL = 'https://github.com/SubhadipGitHub/Lumiere-Studio';
export const SITE_URL = 'https://subhadipgithub.github.io/Lumiere-Studio/';
