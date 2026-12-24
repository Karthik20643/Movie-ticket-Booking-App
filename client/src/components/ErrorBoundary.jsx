import { Component } from 'react'

class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    console.error('The page could not be shown.', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div role="alert" className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
        <h1 className="text-2xl font-semibold">Something went wrong</h1>
        <p className="mt-3 text-gray-300">This page could not be shown. Reloading usually fixes it.</p>
        <a href="/" className="mt-6 rounded-full bg-primary-button px-6 py-2.5 text-sm font-medium text-white">
          Reload Quick Show
        </a>
      </div>
    )
  }
}

export default ErrorBoundary
