/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly KAPPA_BASE_PATH?: string;
  readonly KAPPA_LOCAL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
