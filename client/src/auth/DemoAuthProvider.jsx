import { useMemo, useState } from 'react'
import { assets } from '../assets/assets'
import { AuthContext } from './auth'

const STORAGE_KEY = 'quickshow.demoUser'
const NAMES = { customer: 'Demo customer', admin: 'Demo admin' }

// Stands in for Clerk in demo mode. There is no password, and only a demo server accepts its tokens.
const DemoAuthProvider = ({ children }) => {
  const [name, setName] = useState(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return saved in NAMES ? saved : null
  })

  const value = useMemo(() => {
    const become = (next) => {
      if (next) window.localStorage.setItem(STORAGE_KEY, next)
      else window.localStorage.removeItem(STORAGE_KEY)
      setName(next)
    }
    return {
      isLoaded: true,
      user: name ? { id: `demo_${name}`, name: NAMES[name], imageUrl: assets.profile } : null,
      isAdmin: name === 'admin',
      getToken: async () => (name ? `demo:${name}` : null),
      signIn: () => become('customer'),
      signOut: () => become(null),
      openProfile: () => become(name === 'admin' ? 'customer' : 'admin'),
      profileLabel: name === 'admin' ? 'Switch to customer' : 'Switch to admin',
    }
  }, [name])

  return (
    <AuthContext.Provider value={value}>
      {children}
      <aside aria-label="Demo notice" className="fixed bottom-2 left-2 z-50 rounded bg-amber-300 px-2 py-1 text-xs font-medium text-black">
        Demo: no real sign-in or payment
      </aside>
    </AuthContext.Provider>
  )
}

export default DemoAuthProvider
