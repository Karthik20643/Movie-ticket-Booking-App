import { useState, useRef, useEffect } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Search as SearchIcon, Menu as MenuIcon, X as XIcon } from 'lucide-react'
import { assets } from '../assets/assets'
import { useAuth } from '../auth/auth'

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/movies', label: 'Movies' },
  { to: '/favourites', label: 'Favourites' },
  { to: '/mybookings', label: 'My Bookings' },
]

const linkClass = ({ isActive }) =>
  `whitespace-nowrap transition hover:text-white ${isActive ? 'font-medium text-white' : 'text-gray-300'}`

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const { isLoaded, user, isAdmin, signIn, signOut, openProfile, profileLabel = 'Manage account' } = useAuth()

  const menuButtonRef = useRef(null)
  const mobilePanelRef = useRef(null)
  const profileRef = useRef(null)
  const profileButtonRef = useRef(null)

  // Close open menus on an outside click or the Escape key.
  useEffect(() => {
    if (!isOpen && !showProfileMenu) return

    const closeAll = () => {
      setIsOpen(false)
      setShowProfileMenu(false)
    }
    const handleMouseDown = (event) => {
      const areas = [menuButtonRef, mobilePanelRef, profileRef]
      if (!areas.some((ref) => ref.current?.contains(event.target))) closeAll()
    }
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return
      // The focused item is about to disappear, so move focus to the button that opened its menu.
      if (profileRef.current?.contains(document.activeElement)) profileButtonRef.current.focus()
      if (mobilePanelRef.current?.contains(document.activeElement)) menuButtonRef.current.focus()
      closeAll()
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, showProfileMenu])

  return (
    <nav
      aria-label="Main"
      className="fixed top-0 left-0 z-50 flex h-16 w-full items-center justify-between gap-4 bg-black/60 px-4 backdrop-blur md:px-8 lg:px-16 xl:px-36"
    >
      <Link to="/" className="shrink-0">
        <img src={assets.logo} alt="Quick Show home" className="h-auto w-32 lg:w-36" />
      </Link>

      <div className="hidden items-center gap-6 rounded-full bg-white/10 px-5 py-2.5 md:flex lg:gap-10">
        {LINKS.map(({ to, label }) => (
          <NavLink key={to} to={to} end={to === '/'} className={linkClass}>
            {label}
          </NavLink>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-3 sm:gap-5">
        <Link to="/movies" state={{ focusSearch: true }} aria-label="Search movies" className="p-1.5">
          <SearchIcon className="h-6 w-6" aria-hidden="true" />
        </Link>

        {isLoaded && !user && (
          <button
            type="button"
            onClick={signIn}
            className="cursor-pointer rounded-full bg-primary-button px-4 py-1.5 font-medium text-white transition hover:bg-primary-button-hover sm:px-6"
          >
            Login
          </button>
        )}

        {isLoaded && user && (
          <div ref={profileRef} className="relative">
            <button
              ref={profileButtonRef}
              type="button"
              onClick={() => setShowProfileMenu((prev) => !prev)}
              className="block h-9 w-9 cursor-pointer overflow-hidden rounded-full border-2 border-gray-200"
              aria-label="Profile menu"
              aria-expanded={showProfileMenu}
            >
              <img src={user.imageUrl} alt="" className="h-full w-full object-cover" />
            </button>

            {showProfileMenu && (
              <div className="absolute top-full right-0 mt-2 w-44 rounded bg-white p-2 text-black shadow-lg">
                <Link
                  to="/mybookings"
                  onClick={() => setShowProfileMenu(false)}
                  className="block px-3 py-2 hover:bg-gray-100"
                >
                  My Bookings
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setShowProfileMenu(false)}
                    className="block px-3 py-2 hover:bg-gray-100"
                  >
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false)
                    openProfile()
                  }}
                  className="w-full cursor-pointer px-3 py-2 text-left hover:bg-gray-100"
                >
                  {profileLabel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false)
                    signOut()
                  }}
                  className="w-full cursor-pointer px-3 py-2 text-left hover:bg-gray-100"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        )}

        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={isOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isOpen}
          className="cursor-pointer p-1 md:hidden"
        >
          {isOpen ? <XIcon className="h-7 w-7" /> : <MenuIcon className="h-7 w-7" />}
        </button>
      </div>

      {isOpen && (
        <div
          ref={mobilePanelRef}
          className="absolute top-full right-4 left-4 mt-2 flex flex-col items-center gap-5 rounded-lg border border-white/10 bg-zinc-900 p-6 md:hidden"
        >
          {LINKS.map(({ to, label }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setIsOpen(false)} className={linkClass}>
              {label}
            </NavLink>
          ))}
        </div>
      )}
    </nav>
  )
}

export default Navbar
