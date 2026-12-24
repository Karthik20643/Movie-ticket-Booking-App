# Quick Show

A movie ticket booking website. Visitors browse films, choose a show and seats, pay, and get a ticket code. Administrators manage films, shows and bookings.

- `client/` is the website: React, Vite, Tailwind, Clerk
- `server/` is the API: Express, MongoDB, Razorpay
- `e2e/` holds browser tests that use the whole app

You need Node.js 20.19 or later, or 22.12 or later.

## Try it without any accounts

```
npm run setup
npm run demo
```

Open http://localhost:4000. The first run downloads a temporary copy of MongoDB. Login is one click, payments are pretend, and everything is lost when you stop it. To see the admin pages, open the profile menu, choose **Switch to admin**, then **Admin**.

## Run it with real sign-in and test payments

1. Create a Clerk application and copy its two API keys.
2. In Razorpay, switch to **Test Mode** and create API keys. Turn on automatic capture.
3. Start MongoDB with `docker compose up -d --wait`, or create a free MongoDB Atlas cluster.
4. Copy `server/.env.example` to `server/.env` and fill it in. Any text works as the webhook secret until you add a webhook.
5. Copy `client/.env.example` to `client/.env.local` and add the Clerk publishable key.
6. Add the sample films: `npm run seed --prefix server`
7. In two terminals, run `npm run dev:server` and `npm run dev:client`, then open http://localhost:5173.

### Make yourself an administrator

1. In the Clerk dashboard, open **Sessions**, then **Customize session token**, and set the claims to `{ "metadata": "{{user.public_metadata}}" }`.
2. Open your user, edit **Public metadata**, and set it to `{ "role": "admin" }`.
3. Sign out and in again.

## Checks

| Command | What it does |
| --- | --- |
| `npm run lint` | Looks for mistakes in the code |
| `npm test` | Tests the API and the website separately |
| `npm run test:e2e` | Tests the whole app in a browser. Run `npx playwright install chromium` once first |

GitHub runs all of these on every pull request.

## Put it online

See [docs/launch.md](docs/launch.md).
