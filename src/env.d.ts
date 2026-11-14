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
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
