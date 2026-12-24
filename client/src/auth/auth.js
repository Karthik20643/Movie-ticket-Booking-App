import { createContext, useContext } from 'react'

// { isLoaded, user: { id, name, imageUrl } | null, isAdmin, getToken, signIn, signOut, openProfile }
export const AuthContext = createContext(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside an auth provider')
  return value
}
