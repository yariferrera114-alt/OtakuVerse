# OtakuVerse frontend

The frontend uses Next.js App Router and deploys to Netlify from the `fronted`
directory.

## Local development

```sh
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL` to the backend's public base URL, for example
`https://otakuverse-cooren.yariferrera114.workers.dev`. Set `NEXT_PUBLIC_SITE_URL` to the
canonical frontend URL for metadata and sitemap generation. Existing
`VITE_API_URL` configuration is still accepted during migration.

## Build and deployment

Run `npm run build` to generate sitemaps and build Next.js. In Netlify, set the
base directory to `fronted`, use `npm run build` as the build command, and set
the publish directory to `.next`. The pinned `@netlify/plugin-nextjs` adapter
processes the Next.js build and serves App Router and dynamic routes.
