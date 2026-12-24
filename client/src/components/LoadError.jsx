import Message from './Message'

// Shown when the API cannot supply a page. A missing item gets its own wording.
const LoadError = ({ error, onRetry, notFoundTitle = 'Not found', notFoundText }) => {
  if (error.status === 404) return <Message title={notFoundTitle}>{notFoundText ?? error.message}</Message>
  return (
    <div role="alert" className="mx-auto flex min-h-[80vh] max-w-lg flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-semibold">This could not be loaded</h1>
      <p className="mt-3 text-gray-300">{error.message}</p>
      <button type="button" onClick={onRetry} className="mt-6 cursor-pointer rounded-full bg-primary-button px-6 py-2.5 text-sm font-medium text-white hover:bg-primary-button-hover">
        Try again
      </button>
    </div>
  )
}

export default LoadError
