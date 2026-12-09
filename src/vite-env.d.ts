/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Worker API base URL, e.g. https://boardgames-api.<subdomain>.workers.dev — unset = same-origin. */
  readonly VITE_BOARDGAMES_API_URL?: string;
  /** Google Cloud OAuth client id for GIS sign-in — unset = Google button hidden. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}
