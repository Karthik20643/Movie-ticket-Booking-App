const SetupMessage = () => (
  <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6">
    <h1 className="text-2xl font-semibold">Quick Show needs a Clerk key</h1>
    <p className="mt-3 text-gray-300">
      Copy <code>.env.example</code> to <code>.env.local</code> in the <code>client</code> folder, set{' '}
      <code>VITE_CLERK_PUBLISHABLE_KEY</code> to your key from the Clerk dashboard, then restart the app.
    </p>
  </div>
)

export default SetupMessage
