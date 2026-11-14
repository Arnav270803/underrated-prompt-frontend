/**
 * Which backend the app talks to, chosen at build time:
 *   demo (default)   everything answered in the browser (src/lib/api/mock), nothing to run
 *   live + dev       the local backend (`npm run dev` in the backend repo) with its dev sign-in
 *   live + cognito   AWS, with Google sign-in through Cognito
 */
export const API_MODE: 'mock' | 'live' = import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'mock'

export const AUTH_MODE: 'mock' | 'dev' | 'cognito' =
  API_MODE === 'mock' ? 'mock' : import.meta.env.VITE_AUTH_MODE === 'cognito' ? 'cognito' : 'dev'

export const COGNITO = {
  authority: import.meta.env.VITE_COGNITO_AUTHORITY ?? '',
  clientId: import.meta.env.VITE_COGNITO_CLIENT_ID ?? '',
  domain: import.meta.env.VITE_COGNITO_DOMAIN ?? '',
}
