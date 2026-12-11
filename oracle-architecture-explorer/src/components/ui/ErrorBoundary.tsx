import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  /** Called once when a render error is caught (e.g. WebGL could not start). */
  onError?: (error: Error) => void
  fallback: ReactNode
}

/** Catches render errors (most often WebGL failing to start) and shows a fallback instead of a blank page. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('3D view failed, falling back to 2D:', error.message, info.componentStack)
    this.props.onError?.(error)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
