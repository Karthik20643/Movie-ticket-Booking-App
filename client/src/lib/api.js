import { useMemo } from 'react'
import { useAuth } from '../auth/auth'

const BASE = `${(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')}/api`

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

async function send(getToken, method, path, body) {
  const token = await getToken()
  let response
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Quick Show could not be reached. Check your connection and try again.')
  }
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    throw new ApiError(data?.error?.message ?? 'Something went wrong. Please try again.', {
      status: response.status,
      ...data?.error,
    })
  }
  return data
}

export function useApi() {
  const { getToken } = useAuth()
  return useMemo(() => {
    const method = (name) => (path, body) => send(getToken, name, path, body)
    return { get: method('GET'), post: method('POST'), put: method('PUT'), patch: method('PATCH'), delete: method('DELETE') }
  }, [getToken])
}
