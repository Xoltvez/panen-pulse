/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_DEFAULT_BMKG_ADM4?: string;
  readonly VITE_DEFAULT_LAT?: string;
  readonly VITE_DEFAULT_LOCATION_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
