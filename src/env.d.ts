/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "live": the real backend (local or AWS). Anything else: the in-browser demo. */
  readonly VITE_API_MODE?: string
  /** With the live backend: "cognito" for Google sign-in through Cognito, otherwise the local dev sign-in. */
  readonly VITE_AUTH_MODE?: string
  /** https://cognito-idp.us-east-1.amazonaws.com/<user pool ID> */
  readonly VITE_COGNITO_AUTHORITY?: string
  readonly VITE_COGNITO_CLIENT_ID?: string
  /** <prefix>.auth.us-east-1.amazoncognito.com */
  readonly VITE_COGNITO_DOMAIN?: string
  /** Google Search Console HTML-tag token. Empty or unset: the meta tag is not added. */
  readonly VITE_GOOGLE_SITE_VERIFICATION?: string
  /** Bing Webmaster Tools msvalidate.01 token. Empty or unset: the meta tag is not added. */
  readonly VITE_BING_SITE_VERIFICATION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
