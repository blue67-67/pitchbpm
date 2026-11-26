# Deploying KeyDrop

Static site — build to `dist/` and host it anywhere. Free HTTPS on all options
below. Publish **before** applying to AdSense (AdSense reviews a live site).

## 0. One-time prep (do this first)

Pick your domain, then replace `example.com` everywhere it appears:

- `index.html` — `<link rel="canonical">`, `og:url`, and the footer **Source code** link
- `public/robots.txt` and `public/sitemap.xml`
- `src/config.ts` → `SITE_NAME` (your brand)

Point the footer "Source code" link at your public GitHub repo — this is how you
satisfy the AGPL license (see README).

---

## 1. Push to GitHub (public, for AGPL + auto-deploy)

```bash
git branch -M main
gh repo create keydrop --public --source . --remote origin --push
```

(Or create an empty repo on github.com and
`git remote add origin <url> && git push -u origin main`.)

---

## 2a. Cloudflare Pages (recommended)

1. dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Pick your repo. Settings:
   - **Framework preset:** None
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. **Save and Deploy.** You get a `*.pages.dev` URL immediately.
4. **Custom domains** → add your domain (Cloudflare handles DNS + SSL).

## 2b. Netlify

1. app.netlify.com → **Add new site** → **Import from Git** → pick the repo.
2. **Build command:** `npm run build` · **Publish directory:** `dist` → Deploy.
3. **Domain settings** → add your custom domain.

## 2c. Vercel

1. vercel.com → **Add New** → **Project** → import the repo.
2. Framework **Other**, **Build command** `npm run build`, **Output** `dist` → Deploy.
3. **Settings → Domains** → add your domain.

All three auto-redeploy on every `git push`. The `public/_headers` file (caching +
basic security) is applied automatically on Cloudflare Pages and Netlify.

---

## 3. After AdSense approval — turn ads on

In `src/config.ts` set `ads.enabled: true` and fill `publisherId` + the three
`slots`; put the same publisher id in `public/ads.txt`. Commit + push → it
redeploys with live ads in the already-reserved slots. Full steps in the README.
