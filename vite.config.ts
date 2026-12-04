import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from 'vite'
import { bootFirst } from './vite.boot.ts'
import { verificationTags } from './vite.seo.ts'

/**
 * Content Security Policy, added to index.html in production builds only.
 * (In dev, the React refresh runtime needs an inline script, which this policy would block.)
 * With the live backend it also allows Google sign-in through Cognito and image uploads to S3.
 */
function contentSecurityPolicy(env: Record<string, string>): Plugin {
  const connect = ["'self'"]
  // (GitHub: the faces on a provenance tag. A picture at github.com/<handle>.png is sent from avatars.githubusercontent.com.)
  const images = ["'self'", 'data:', 'blob:', 'https://github.com', 'https://avatars.githubusercontent.com']
  if (env.VITE_API_MODE === 'live') {
    // Uploads go straight to the private bucket; review links to private images point there too.
    const uploads = env.VITE_UPLOADS_ORIGIN || 'https://*.s3.amazonaws.com https://*.s3.us-east-1.amazonaws.com'
    connect.push(uploads)
    images.push(uploads)
    if (env.VITE_COGNITO_AUTHORITY) connect.push(new URL(env.VITE_COGNITO_AUTHORITY).origin)
    if (env.VITE_COGNITO_DOMAIN) connect.push(`https://${env.VITE_COGNITO_DOMAIN}`)
  }
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${images.join(' ')}`,
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
  return {
    name: 'underrated:csp',
    apply: 'build',
    transformIndexHtml() {
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }]
    },
  }
}

/**
 * Link-preview tags that need absolute URLs (the page and its image), added when the build knows the site's
 * address. The backend's `npm run deploy -- frontend` sets VITE_SITE_URL from the deployed stack.
 */
function socialMeta(env: Record<string, string>): Plugin {
  const site = env.VITE_SITE_URL?.replace(/\/+$/, '')
  const meta = (attrs: Record<string, string>) => ({ tag: 'meta', attrs, injectTo: 'head' as const })
  return {
    name: 'underrated:social-meta',
    transformIndexHtml() {
      if (!site) return []
      return [
        meta({ property: 'og:url', content: `${site}/` }),
        meta({ property: 'og:image', content: `${site}/og-image.png` }),
        meta({ property: 'og:image:width', content: '1200' }),
        meta({ property: 'og:image:height', content: '630' }),
        meta({ property: 'og:image:alt', content: 'Underrated Prompts: share and discover creative AI prompts' }),
        meta({ name: 'twitter:card', content: 'summary_large_image' }),
      ]
    },
  }
}


/** Google and Bing site-verification tags, only when a token is set. */
function siteVerification(env: Record<string, string>): Plugin {
  return {
    name: 'underrated:site-verification',
    transformIndexHtml() {
      return verificationTags(env)
    },
  }
}

/** With VITE_API_MODE=live, these paths go to the local backend (`npm run dev` in the backend repo). */
function backendProxy(target: string): Record<string, ProxyOptions> {
  const paths = ['/api', '/data', '/img', '/og', '/page', '/sitemap.xml', '/dev-storage', '/dev-auth', '/dev/publish']
  return Object.fromEntries(paths.map((path) => [path, { target, changeOrigin: false }]))
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxy = backendProxy(env.BACKEND_URL || 'http://127.0.0.1:8787')
  return {
    plugins: [react(), tailwindcss(), contentSecurityPolicy(env), socialMeta(env), siteVerification(env), bootFirst()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
      // A font is always a file of its own, however small (the italic of "Prompts" is 2 KB): the policy above allows
      // fonts from 'self' only, so one written into the stylesheet as data: would be refused.
      assetsInlineLimit: (file: string) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
      rolldownOptions: {
        output: {
          // Libraries change rarely, so they get their own long-cached files; a deploy only
          // re-downloads app code. (Motion is left to automatic splitting so its features stay lazy.)
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: 'router', test: /node_modules[\\/]react-router[\\/]/ },
              { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/ },
              // What most pages need, in one file. (Left to itself it ends up in some 20 tiny ones, all needed at once.)
              { name: 'shared', test: /[\\/]src[\\/]/, minShareCount: 8 },
            ],
          },
        },
      },
    },
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
  }
})
