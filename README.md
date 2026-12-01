# Always — Digital ASCII Surprise

A smooth, real-time 3D-to-ASCII web experience built with Next.js, TypeScript, Three.js, and a custom WebGL2 ASCII shader, designed for private deployment on Vercel.

## Local Development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Ensure `.env.local` contains `SURPRISE_SECRET_SLUG`:

   ```bash
   cp .env.example .env.local
   node -e "console.log('SURPRISE_SECRET_SLUG=' + require('crypto').randomBytes(18).toString('base64url'))" > .env.local
   ```

3. Start the dev server:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000/s/<SURPRISE_SECRET_SLUG>` in your browser.
   - Root `/` intentionally returns a blank black `404` page.
   - Click or tap the box (or press `Space` / `Enter`) to lift and close the lid.

## Private Hosting on Vercel

1. Push this project to a **private** Git repository.
2. Import the repository into Vercel.
3. In **Project Settings → Environment Variables**, add `SURPRISE_SECRET_SLUG` with your chosen unguessable token (e.g. from `npm run generate-secret`).
4. Deploy and share only `https://<your-project>.vercel.app/s/<SURPRISE_SECRET_SLUG>`.
   - Search engines are blocked via `robots.txt`, meta tags, and `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex`.
   - `Referrer-Policy: no-referrer` prevents the secret path from leaking in outbound HTTP referrer headers.
