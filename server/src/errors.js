// An error that is safe to show to the caller.
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export const notFound = (what) => new ApiError(404, 'not_found', `${what} was not found.`)
export const conflict = (code, message, details) => new ApiError(409, code, message, details)

export const isDuplicateKey = (error) => error?.code === 11000
