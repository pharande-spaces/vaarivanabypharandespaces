# Vaarivana — Location & Investment (Cloudflare Workers)

Landing page for the **Vaarivana by Pharande Spaces** location, connectivity
and investment story in Urse, Pune, served by a Cloudflare Worker with static
assets and a working enquiry endpoint.

```
cloudflare-workers/
├── wrangler.toml         worker + static assets binding + vars
├── package.json          wrangler dev dependency and scripts
├── README.md
├── src/index.js          the Worker
└── public/
    ├── index.html
    ├── assets/css/       base.css + meridian.css
    ├── assets/js/site.js
    └── images/
```

## Deploy

```bash
cd cloudflare-workers
npm install
npx wrangler login
npm run deploy
```

Wrangler uploads the Worker and the `public/` folder as static assets. The
worker is served at `https://vaarivana-location.<your-subdomain>.workers.dev`.

Set a custom route when you have a domain:
```bash
npx wrangler routes put --pattern "location.example.com/*" --script-name vaarivana-location
```

**Local development**
```bash
npm run dev        # http://localhost:8787
```

## Settings

| Setting | Value |
|---|---|
| Worker name | `vaarivana-location` |
| Entry point | `src/index.js` |
| Compatibility date | 2024-11-11 |
| Static assets directory | `./public` (binding `ASSETS`) |
| Workers.dev | enabled |
| Observability | enabled (Worker logs) |

## Environment variables and vars

Configured in `wrangler.toml` under `[vars]`, or per environment:

| Variable | Default | Purpose |
|---|---|---|
| `SITE_NAME` | `Vaarivana - Location & Investment` | Shown by `/health` |
| `CONTACT_PHONE` | `+91 80 6944 6108` | Reserved for the worker's contact wiring |

Secrets (if you add a CRM key) belong in `wrangler secret put <NAME>`.

## The enquiry form — this one actually receives data

`src/index.js` exposes `POST /api/enquiry`. Submissions are parsed (JSON or
form data), stamped with a timestamp and written to the Worker log as
`VAARIVANA_ENQUIRY {json}`.

- View them live: **Workers & Pages → your worker → Observability → Logs**, or
  `npm run tail`.
- `GET /health` returns a JSON status for uptime checks.

The page's form still posts to `#` by default, so nothing leaves the browser
until you connect an endpoint. To use the built-in handler, change the form's
`action` in `public/index.html`:

```html
<form class="enq__form enq__form--steps" action="/api/enquiry" method="post" ...>
```

To forward leads to a CRM or mail service instead, set that URL as the
`action` and handle it inside `handleEnquiry()` in `src/index.js`.

## SEO

- Canonical and `og:url` point at `https://vaarivana.com/location-investment/`,
  the permanent home for this content, so the five platform copies are not
  treated as duplicate content. To make the workers.dev subdomain canonical
  instead, update both values in `public/index.html`.
- `og:image` points at `https://vaarivana.com/images/vaarivana-og.jpg`; the
  file is included at `public/images/vaarivana-og.jpg`.
- The Worker adds `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy` and `Permissions-Policy` to every response, and marks
  CSS/JS/images as immutable for one year.

## Notes

- Cloudflare Workers cannot run PHP. This build is the static render of the
  PHP page, so no PHP runtime is needed.
- `not_found_handling = "404-page"` means unknown paths return the Pages
  404 behaviour rather than the landing page.
- Replace any image by dropping a file with the same name into `public/images/`
  and redeploying.
