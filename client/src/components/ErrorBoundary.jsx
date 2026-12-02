import { Component } from 'react';

/**
 * Catches an exception thrown while rendering, which would otherwise leave a blank page.
 * React only supports this as a class component.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  /**
   * Switches to the fallback screen.
   * @return State update.
   */
  static getDerivedStateFromError() {
    return { failed: true };
  }

  /**
   * Keeps the cause in the browser console.
   * @param error The exception.
   * @param info React's component stack.
   */
  componentDidCatch(error, info) {
    console.error('Headscale UI stopped while rendering:', error, info.componentStack);
  }

  /**
   * @return The app, or the fallback screen after a failure.
   */
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="center">
        <main className="card raised stack start narrow">
          <h1>Something went wrong</h1>
          <p className="sub">Headscale UI hit an unexpected error. Reloading the page usually fixes it.</p>
          <button type="button" className="btn solid" onClick={() => window.location.reload()}>Reload</button>
        </main>
      </div>
    );
  }
}
