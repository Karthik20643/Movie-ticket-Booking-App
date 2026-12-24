import { createContext, useContext } from 'react'

export const FavouritesContext = createContext(null)

export function useFavourites() {
  const value = useContext(FavouritesContext)
  if (!value) throw new Error('useFavourites must be used inside FavouritesProvider')
  return value
}
