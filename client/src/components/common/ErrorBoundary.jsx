import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div>
          <h1 className="mb-3 text-lg font-bold">Something went wrong</h1>
          <button className="btn-primary" onClick={() => window.location.assign('/')}>
            Reload Connectify
          </button>
        </div>
      </div>
    );
  }
}
