/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly MIAODA_CLIENT_BASE_PATH: string;
  readonly VITE_QWEATHER_KEY?: string;
  readonly VITE_QWEATHER_API_HOST?: string;
  readonly VITE_AMAP_JS_KEY?: string;
  readonly VITE_AMAP_SECURITY_CODE?: string;
  readonly CAPACITOR_BUILD?: string;
  readonly STANDALONE_BUILD?: string;
}
