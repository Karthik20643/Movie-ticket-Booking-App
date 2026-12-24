import { useAuth } from '../auth/auth'
import Loading from './Loading'

const SignInRequired = ({ children }) => {
  const { isLoaded, user, signIn } = useAuth()
  if (!isLoaded) return <Loading />
  if (user) return children
  return (
    <div className="mx-auto flex min-h-[80vh] max-w-lg flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-semibold">Please sign in</h1>
      <p className="mt-3 text-gray-300">You need to be signed in to see this page.</p>
      <button type="button" onClick={signIn} className="mt-6 cursor-pointer rounded-full bg-primary-button px-6 py-2.5 text-sm font-medium text-white hover:bg-primary-button-hover">
        Sign in
      </button>
    </div>
  )
}

export default SignInRequired
