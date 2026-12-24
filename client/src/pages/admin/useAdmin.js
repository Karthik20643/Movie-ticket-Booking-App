import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApi } from '../../lib/api'

export function useAdminQuery(path) {
  const api = useApi()
  return useQuery({ queryKey: ['admin', path], queryFn: () => api.get(`/admin${path}`), staleTime: 0 })
}

// Runs a change, then refreshes everything it could affect, including the public pages.
export function useAdminChange(run, options) {
  const api = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input) => run(api, input),
    ...options,
    onSettled: () => queryClient.invalidateQueries(),
  })
}
