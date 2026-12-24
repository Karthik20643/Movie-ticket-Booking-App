# Launch guide

The API also serves the website, so one container and one database are enough.

## Before launch

1. **Database.** Create a MongoDB Atlas cluster with backups turned on. Allow connections only from your host.
2. **Clerk.** Create a production instance and set the session token claim and the admin role as described in the README.
3. **Razorpay.** Finish account checks, create live keys and turn on automatic capture. Add a webhook to `https://YOUR-SITE/api/webhooks/payments` for `payment.captured`, `order.paid` and `refund.failed`, with a long random secret.
4. **Email.** Get an SMTP address from an email service and verify your sending domain.
5. **Pages.** Have the privacy, terms and refund pages (`client/src/pages/Policy.jsx`) checked by someone qualified.
6. **Pictures and trailers.** Make sure you have the right to use the posters and trailers. The sample films link to TMDB images.

## Build and run

```
docker build --build-arg VITE_CLERK_PUBLISHABLE_KEY=pk_live_... --build-arg VITE_SUPPORT_EMAIL=help@example.com -t quick-show .
docker run -p 4000:4000 --env-file production.env quick-show
```

`production.env` has the same settings as `server/.env.example`, with `NODE_ENV=production`, `CLIENT_URL` set to your site's address, and `TRUST_PROXY=1` on most hosting services. Keep it out of Git and use your host's secret storage.

Use separate databases and keys for staging and production. The server refuses to start in production if a setting is missing or demo mode is on.

## Check staging before going live

- [ ] `/api/health` answers `{"status":"ok"}`.
- [ ] Sign in, book and pay in Razorpay test mode. The ticket and the email arrive.
- [ ] Close the payment window without paying. The seats are free again after 10 minutes.
- [ ] Pay, then close the browser at once. The booking is still confirmed.
- [ ] Cancel a booking. The refund appears in Razorpay.
- [ ] A normal account cannot open `/admin`.
- [ ] The browser console shows no "Content Security Policy" errors during sign-in, payment and trailers. If something is blocked, set `CSP_REPORT_ONLY=true`, add the address in `server/src/csp.js`, then turn it off again.
- [ ] Refresh a movie page and a booking page.

## After launch

- **Uptime:** point a monitor at `/api/health`. It answers 503 when the database is unreachable.
- **Errors:** the server writes one JSON line per event. Send alerts for lines with `level` 50 or more. Watch for "A refund did not go through", which means a customer is waiting for money.
- **Failed refunds** also appear at the top of the admin overview.
- **Backups:** once a month, restore a backup into a separate cluster and open the app against it.

## Go back to the previous version

Run the previous image again. This version adds collections and indexes but changes nothing that older versions of the API need. Leave the database as it is.
