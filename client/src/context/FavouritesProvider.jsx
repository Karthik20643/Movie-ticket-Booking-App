import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth'
import { useApi } from '../lib/api'
import { FavouritesContext } from './favourites'

const STORAGE_KEY = 'quickshow.favourites'
const NONE = []

function readSaved() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY))
    return Array.isArray(saved) ? saved.map(String) : NONE
  } catch {
    return NONE
  }
}

function writeSaved(ids) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Storage can be full or blocked. Favourites then last until the page closes.
  }
}

const toggled = (ids, id) => (ids.includes(id) ? ids.filter((saved) => saved !== id) : [...ids, id])

// Signed-out visitors keep favourites in this browser. Signing in moves them to the account.
const FavouritesProvider = ({ children }) => {
  const api = useApi()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [localIds, setLocalIds] = useState(readSaved)
  const queryKey = useMemo(() => ['favourites', user?.id], [user?.id])

  useEffect(() => writeSaved(localIds), [localIds])

  const { data: accountIds = NONE } = useQuery({
    queryKey,
    enabled: Boolean(user),
    queryFn: async () => {
      const waiting = readSaved()
      if (waiting.length > 0) {
        const results = await Promise.allSettled(waiting.map((id) => api.put(`/favourites/${encodeURIComponent(id)}`)))
        // A movie that has since been removed (404) is dropped. Any other failure, such as a lost
        // connection, keeps the favourite in this browser so the next load can try again.
        setLocalIds(waiting.filter((_, i) => results[i].status === 'rejected' && results[i].reason.status !== 404))
      }
      return (await api.get('/favourites')).movieIds
    },
  })

  const { mutate } = useMutation({
    mutationFn: ({ id, saved }) => (saved ? api.delete(`/favourites/${id}`) : api.put(`/favourites/${id}`)),
    // Show the change at once, and correct it from the server afterwards.
    onMutate: ({ id }) => queryClient.setQueryData(queryKey, (ids = NONE) => toggled(ids, id)),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })

  const ids = user ? accountIds : localIds
  const toggleFavourite = useCallback(
    (id) => {
      if (user) mutate({ id, saved: ids.includes(id) })
      else setLocalIds((prev) => toggled(prev, id))
    },
    [user, ids, mutate],
  )

  const value = useMemo(
    () => ({ toggleFavourite, isFavourite: (id) => ids.includes(id) }),
    [ids, toggleFavourite],
  )
  return <FavouritesContext.Provider value={value}>{children}</FavouritesContext.Provider>
}

export default FavouritesProvider
