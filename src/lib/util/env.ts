import { version } from '../../../package.json';

export const env = {
  appVersion: version,
  basePath: import.meta.env.KAPPA_BASE_PATH ?? ''
} as const;
