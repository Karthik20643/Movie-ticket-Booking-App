const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL

// These describe what the app does. Have them checked before opening to the public.
const POLICIES = {
  privacy: {
    title: 'Privacy',
    sections: [
      ['What we keep', 'Your bookings, your favourite movies and the account number that links them to you. Your name, email address and password are handled by Clerk, our sign-in provider.'],
      ['Payments', 'Card and bank details go straight to Razorpay, our payment provider. Quick Show never sees or stores them. We keep the payment number so that we can confirm or refund a booking.'],
      ['Email', 'We send a message when a booking is confirmed. We do not send advertising.'],
      ['In your browser', 'Sign-in cookies keep you signed in. Favourites are saved in your browser until you sign in. Posters come from TMDB and trailers from YouTube, which can see that your browser asked for them.'],
    ],
  },
  terms: {
    title: 'Terms',
    sections: [
      ['Booking', 'Seats are held for 10 minutes while you pay. A booking is confirmed when payment arrives, and you then receive a ticket code.'],
      ['Limits', 'You can book up to 10 seats at a time.'],
      ['Changes', 'If we cancel a show, we refund every booking for it in full.'],
    ],
  },
  refunds: {
    title: 'Cancellations and refunds',
    sections: [
      ['Cancelling', 'You can cancel a confirmed booking under My Bookings up to 2 hours before the show. We then refund the full amount.'],
      ['Late payments', 'If your payment arrives after your seats were released and someone else has taken them, we refund it in full automatically.'],
      ['How long it takes', 'Refunds go back to the way you paid. Banks usually take a few working days.'],
    ],
  },
}

const Policy = ({ name }) => {
  const { title, sections } = POLICIES[name]
  return (
    <div className="mx-auto max-w-2xl px-6 pt-28 pb-12">
      <h1 className="text-3xl font-bold">{title}</h1>
      {sections.map(([heading, text]) => (
        <section key={heading} className="mt-6">
          <h2 className="text-lg font-semibold">{heading}</h2>
          <p className="mt-2 leading-relaxed text-gray-300">{text}</p>
        </section>
      ))}
      {SUPPORT_EMAIL && (
        <p className="mt-8">
          Questions? Write to <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-4">{SUPPORT_EMAIL}</a>.
        </p>
      )}
    </div>
  )
}

export default Policy
