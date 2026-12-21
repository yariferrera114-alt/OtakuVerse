# OtakuVerse frontend

The frontend uses Next.js App Router and deploys to Cloudflare Workers from the
`fronted` directory.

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

Run `npm run deploy` to build the OpenNext application and deploy it to
Cloudflare. The Worker name and public frontend URL are configured in
`wrangler.jsonc`.
