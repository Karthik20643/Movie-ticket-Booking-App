import mongoose from 'mongoose'
import { z } from 'zod'
import { ApiError } from '../errors.js'

export const objectId = z.string().refine((value) => mongoose.isObjectIdOrHexString(value), 'is not a valid id')

export function parse(schema, value) {
  const result = schema.safeParse(value ?? {})
  if (result.success) return result.data
  throw new ApiError(
    400,
    'invalid_request',
    'Some of the information sent is missing or not valid.',
    result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
  )
}

// An id that is not even well formed cannot match anything, so it is simply not found.
export function idParam(req, res, next, value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new ApiError(404, 'not_found', 'This was not found.')
  next()
}
