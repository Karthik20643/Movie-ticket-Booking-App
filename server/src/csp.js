// Limits which sites the pages may load from. Sources are listed at
// https://clerk.com/docs/guides/secure/best-practices/csp-headers for Clerk.

// A Clerk publishable key is "pk_test_" or "pk_live_" followed by the host name in base64.
function clerkHost(publishableKey) {
  if (!publishableKey) return []
  const host = Buffer.from(publishableKey.split('_').at(-1), 'base64').toString().replace(/\$$/, '')
  return [`https://${host}`]
}

export function contentSecurityPolicy(config) {
  const clerk = clerkHost(config.CLERK_PUBLISHABLE_KEY)
  const razorpay = ['https://checkout.razorpay.com', 'https://api.razorpay.com']
  const youtube = ['https://www.youtube.com', 'https://www.youtube-nocookie.com']
  return {
    reportOnly: config.CSP_REPORT_ONLY,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", ...clerk, 'https://challenges.cloudflare.com', 'https://*.protect.clerk.com', ...razorpay, ...youtube],
      connectSrc: ["'self'", ...clerk, 'https://*.protect.clerk.com:*', 'https://*.razorpay.com'],
      // Administrators can link posters from any secure site.
      imgSrc: ["'self'", 'data:', 'https:'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      frameSrc: ['https://challenges.cloudflare.com', 'https://*.protect.clerk.com', 'https://*.razorpay.com', ...youtube],
      workerSrc: ["'self'", 'blob:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: config.NODE_ENV === 'production' ? [] : null,
    },
  }
}
