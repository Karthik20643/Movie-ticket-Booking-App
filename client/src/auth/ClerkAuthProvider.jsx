import { useMemo } from 'react'
import { ClerkProvider, useAuth as useClerkAuth, useClerk, useUser } from '@clerk/react'
import { AuthContext } from './auth'

const Bridge = ({ children }) => {
  const { isLoaded, user } = useUser()
  const { getToken } = useClerkAuth()
  const { openSignIn, signOut, openUserProfile } = useClerk()

  const value = useMemo(
    () => ({
      isLoaded,
      user: user ? { id: user.id, name: user.fullName || 'Profile', imageUrl: user.imageUrl } : null,
      // Only decides what to show. The API checks the role again on every request.
      isAdmin: user?.publicMetadata?.role === 'admin',
      getToken,
      signIn: () => openSignIn(),
      signOut: () => signOut(),
      openProfile: () => openUserProfile(),
    }),
    [isLoaded, user, getToken, openSignIn, signOut, openUserProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

const ClerkAuthProvider = ({ publishableKey, children }) => (
  <ClerkProvider publishableKey={publishableKey}>
    <Bridge>{children}</Bridge>
  </ClerkProvider>
)

export default ClerkAuthProvider
