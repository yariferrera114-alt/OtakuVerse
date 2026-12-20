# OtakuVerse

OtakuVerse is a full-stack media discovery interface for anime, manga, movies, and manga chapters. It combines a Next.js frontend with the CoorenLabs media API.

## Features

- Browse recent and popular anime
- Search anime and movies
- View anime details and recommendations
- Discover manga by category, genre, and popularity
- Read manga chapter listings and chapter pages
- Watch anime episodes through available providers
- Responsive sidebar and catalog interface
- API request caching in the frontend

## Tech Stack

### Frontend

- Next.js 16 and React 19
- TypeScript
- Next.js App Router
- Zustand
- Tailwind CSS
- i18next

### Media API

- ElysiaJS
- TypeScript
- Bun or Node.js
- Cheerio
- Puppeteer

### Legacy backend

The `backend/` folder contains a minimal Express server that is not used by the React frontend's media API calls. The frontend communicates directly with CoorenLabs on port `3001` by default.

## Project Structure

```text
OtakuVerse/
├── fronted/       # Next.js web application
├── CoorenLabs/    # Elysia media and scraping API
├── backend/       # Legacy Express server
└── README.md
```

## Prerequisites

- Node.js 20 or newer
- npm
- Bun 1.x (recommended for the API)
- A modern web browser

Git is optional if you already have the project files.

## Quick Start

Open two terminals from the repository root.

### 1. Start the Cooren API

```bash
cd CoorenLabs
cp .env.example .env
bun install
bun run dev
```

The API starts at `http://localhost:3001` and its OpenAPI documentation is available at:

```text
http://localhost:3001/docs
```

The API overview is available at `http://localhost:3001/`.

### 2. Start the frontend

In another terminal:

```bash
cd fronted
npm install
npm run dev
```

Open `http://localhost:3000`.

## Frontend Configuration

The frontend uses `http://localhost:3001` during development and the production API URL in production. To use another API address, create `fronted/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Restart the Next.js development server after changing environment variables.

## Deploying the frontend to Netlify

Connect the repository to Netlify and configure the site with:

- Base directory: `fronted`
- Build command: `npm run build`
- Publish directory: `.next`

The repository pins `@netlify/plugin-nextjs` in `netlify.toml` so Netlify
processes the Next.js build and serves the App Router and dynamic routes.
Set `NEXT_PUBLIC_API_URL` to the public HTTPS URL of the deployed CoorenLabs
API. The repository defaults to
`https://otakuverse-cooren.yariferrera114.workers.dev`, and `netlify.toml`
sets this URL for Netlify builds. Set `NEXT_PUBLIC_SITE_URL` to the canonical frontend URL if using a custom
domain. `.github/workflows/ci.yml` runs lint, typecheck, and build checks but
does not deploy a second, incompatible static copy to GitHub Pages.

The CoorenLabs API is deployed as a Cloudflare Worker from `CoorenLabs/`.
Run `npm run deploy:worker` there after `npx wrangler login`. The Worker entry
uses Cloudflare's `nodejs_compat` runtime and derives `SERVER_ORIGIN` from the
incoming request when no explicit value is configured.

## SEO and indexing

The frontend provides localized, category-specific titles, descriptions, and
introductory text, plus canonical, Open Graph, and Twitter metadata after the
React application loads. Missing artwork uses the site mark for social previews.
Public catalog routes are listed in `fronted/public/sitemap.xml`. The frontend
build generates `sitemap-index.xml` and separate sitemap files for eligible
anime, manga/manhwa/manhua/comic, novel, and webtoon details using the configured
API. It excludes adult manga, movies, duplicate URLs, and manga records without
useful descriptive metadata. `robots.txt` points crawlers to the sitemap index.
Set `NEXT_PUBLIC_API_URL` to the reachable public API URL in the Netlify build
environment so detail sitemaps can be generated; without it, the build warns
and includes only the static catalog and landing routes. `SITEMAP_SITE_URL`
can override the public site URL (default:
`https://animes-otakuverse.netlify.app`). If the production domain changes,
update the default and the URLs in `fronted/public/sitemap.xml`. The static
sitemap includes the catalog routes and three anime landing pages for Action,
Romance, and the current season. Spanish dub/subtitle landing pages are
deferred because provider data does not reliably identify the audio or
subtitle language.

The static React app client-renders detail metadata rather than including it
in the initial HTML. The generated detail sitemaps help discovery but do not
replace prerendering/SSR for reliable initial-page metadata. Language
preference is currently stored locally rather than represented by separate
locale URLs, so the app does not emit `hreflang` alternates. Submit
`https://animes-otakuverse.netlify.app/sitemap-index.xml` in Search Console,
not catalog page URLs.

## API Configuration

Configuration files are read from `CoorenLabs/.env`.

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Port exposed by the media API |
| `NODE_ENV` | `development` | Runtime environment |
| `SERVER_ORIGIN` | `http://localhost:PORT` | Public API URL used for proxied stream links |
| `LOG_LEVEL` | `info` | Logging level |
| `CORS_ORIGIN` | `*` | Allowed CORS origin or comma-separated origins |
| `CORS_CREDENTIALS` | `false` | Allows credentialed cross-origin requests |
| `REDIS_URL` | empty | Optional Redis cache URL |

Example:

```env
PORT=3001
NODE_ENV=development
SERVER_ORIGIN=http://localhost:3001
CORS_ORIGIN=http://localhost:3000
CORS_CREDENTIALS=false
```

## Available Routes

The frontend includes routes for:

| Route | Purpose |
| --- | --- |
| `/` | Main media catalog |
| `/anime` | Redirect to the anime catalog |
| `/animes` | Anime catalog |
| `/animes/:title/series/:id` | Anime details |
| `/manga`, `/manhwa`, `/manhua`, `/comics` | Manga category catalogs |
| `/webtoons`, `/novelas` | Webtoon and light-novel catalogs |
| `/webtoons/:id`, `/novelas/:id` | Webtoon and light-novel details |
| `/:nombre/details/:id` | Manga or profile details |
| `/:nombre/read/:id/:chapter` | Manga chapter reader |

## API Examples

Once the Cooren API is running:

```text
GET /meta/anilist/search/Your%20Query
GET /Animes/miruro/popular
GET /Animes/miruro/search/Your%20Query
GET /manga/mangaball/popular
GET /manga/mangaball/search?q=naruto
```

Use `http://localhost:3001/docs` for the complete endpoint reference.

## Running with Docker

The Cooren API includes Docker support:

```bash
cd CoorenLabs
docker compose up -d --build
```

Its default Docker Compose configuration serves the API on port `3000`. Ensure `SERVER_ORIGIN` and `CORS_ORIGIN` match the environment used by the deployed frontend.

## Build the Frontend

```bash
cd fronted
npm run build
npm run start
```

Next.js generates the production build in `fronted/.next/`.

## Development Checks

Frontend:

```bash
cd fronted
npm run lint
npm run build
```

Media API:

```bash
cd CoorenLabs
bun run typecheck
bun run lint
```

## Legacy Express Server

To run the separate Express server:

```bash
cd backend
npm install
npm run dev
```

It listens on `http://localhost:3000`, but it does not provide the media endpoints used by the OtakuVerse frontend.

## Data and Provider Availability

OtakuVerse consumes third-party catalogs and media providers. Search results, images, subtitles, playback sources, and availability may change or be temporarily unavailable outside the application's control.

Use the application only for content and sources you are legally permitted to access in your region.

## License

The CoorenLabs component includes a `GPL-3.0` license in `CoorenLabs/LICENSE`. See that file for the complete terms. No license for the OtakuVerse frontend or legacy backend is declared at repository root.

