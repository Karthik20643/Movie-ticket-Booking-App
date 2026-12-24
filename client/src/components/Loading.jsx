const Loading = () => (
  <div role="status" className="flex h-[80vh] items-center justify-center">
    <div className="h-14 w-14 animate-spin rounded-full border-2 border-t-primary" />
    <span className="sr-only">Loading</span>
  </div>
)

export default Loading
