import { Component } from 'react';
import { Button } from '../../shared/components/ui/index.jsx';

export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prev) { if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-lg font-semibold">This page stopped working</h1>
        <p className="mt-2 text-sm text-muted">Your saved information is safe. Reload to carry on. If the app was just updated, reloading gets the new version.</p>
        <Button className="mt-5" onClick={() => window.location.reload()}>Reload</Button>
      </div>
    );
  }
}
