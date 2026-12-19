# OtakuVerse

OtakuVerse is a full-stack media discovery interface for anime, manga, movies, and manga chapters. It combines a React + Vite frontend with the CoorenLabs media API.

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

- React 19
- TypeScript
- Vite
- React Router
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
├── fronted/       # React + Vite web application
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

Open `http://localhost:5173`.

## Frontend Configuration

The frontend uses `http://localhost:3001` by default. To use another API address, create `fronted/.env`:

```env
VITE_API_URL=http://localhost:3001
```

Restart the Vite development server after changing environment variables.

## Deploying the frontend to GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` builds and deploys the
frontend when changes are pushed to `main`. It uses the repository name as the
project-site base path and publishes a `404.html` fallback so React Router
routes continue to work after refresh.

The site URL will be `https://eduard38655.github.io/OtakuVerse/`.

GitHub Pages hosts static files only; it does not run the CoorenLabs API. Before
deploying:

1. Deploy CoorenLabs to a public hosting provider that supports its Node.js or
   Bun runtime. Configure its production environment with `NODE_ENV=production`,
   `SERVER_ORIGIN` set to the API's public URL, and
   `CORS_ORIGIN=https://eduard38655.github.io`.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions
   → Variables** and create `VITE_API_URL` with the public HTTPS URL of that API
   (for example, `https://api.example.com`; do not include a trailing slash).
3. In **Settings → Pages**, set the build and deployment source to **GitHub
   Actions**.
4. Push a change to `main`, or run the **Deploy to GitHub Pages** workflow
   manually from the Actions tab.

The workflow intentionally fails if `VITE_API_URL` is missing, rather than
publishing a site that calls `localhost`.

## SEO and indexing

The frontend provides localized, category-specific titles, descriptions, and
introductory text, plus canonical, Open Graph, and Twitter metadata after the
React application loads. Missing artwork uses the site mark for social previews.
Public catalog routes are listed in `fronted/public/sitemap.xml`. The frontend
build generates `sitemap-index.xml` and separate sitemap files for eligible
anime, manga/manhwa/manhua/comic, novel, and webtoon details using the configured
API. It excludes adult manga, movies, duplicate URLs, and manga records without
useful descriptive metadata. `robots.txt` points crawlers to the sitemap index.
Set `VITE_API_URL` to the reachable public API URL in the Netlify build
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
CORS_ORIGIN=http://localhost:5173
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
GET /anime/miruro/popular
GET /anime/miruro/search/Your%20Query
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
npm run preview
```

The production build is generated in `fronted/dist/`.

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

