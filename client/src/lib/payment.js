const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js'
let loading

function loadRazorpay() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.onload = resolve
    script.onerror = () => {
      loading = undefined
      script.remove()
      reject(new Error('The payment window could not be loaded. Check your connection and try again.'))
    }
    document.head.append(script)
  })
  return loading
}

// Opens the payment window. Gives { paymentId, signature }, or null if the customer closes it.
export async function payWithRazorpay({ checkout, booking }) {
  await loadRazorpay()
  const secondsLeft = Math.floor((new Date(booking.holdExpiresAt) - Date.now()) / 1000)
  return new Promise((resolve) => {
    const checkoutWindow = new window.Razorpay({
      key: checkout.key,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: 'Quick Show',
      description: `${booking.movieTitle}, seats ${booking.seats.join(', ')}`,
      timeout: Math.max(secondsLeft, 1),
      handler: (result) =>
        resolve({ paymentId: result.razorpay_payment_id, signature: result.razorpay_signature }),
      modal: { ondismiss: () => resolve(null) },
    })
    checkoutWindow.open()
  })
}
