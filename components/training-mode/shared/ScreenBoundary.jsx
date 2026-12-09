import React, { Component } from 'react';
import { reportError } from '../data/analytics';
import { STALE_BUNDLE } from '../data/staleBundleGuard';

// One screen's crash stays on that screen (owner, 2026-12-09: "per screen, yes").
// Before this the only boundary was the app's root one, so a fault in any screen took
// the whole app to the "runtime error" page and a RELOAD. Now the screen shows a small
// card with TRY AGAIN and HOME, the tab bar and the paused-session pill around it stay,
// and the card goes away by itself when the athlete moves to another screen.
//
// A stale bundle (a chunk from a newer build) is not a screen fault: it is re-thrown
// to the root boundary, which reloads once.
export default class ScreenBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (STALE_BUNDLE.test(error?.message || '')) return;
    try { reportError(error, `screen-crash:${this.props.name || 'unknown'}`); } catch { /* reporting never throws */ }
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.name !== this.props.name) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (STALE_BUNDLE.test(error?.message || '')) throw error;
    const btn = {
      height: 44, padding: '0 20px', borderRadius: 12, cursor: 'pointer',
      fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 12, letterSpacing: '0.08em',
    };
    return (
      <div role="alert" data-screen-error={this.props.name || ''} style={{
        minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', gap: 14, padding: 24, textAlign: 'center', color: '#f5e9ff',
      }}>
        <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 15, letterSpacing: '0.06em' }}>
          SOMETHING WENT WRONG HERE
        </div>
        <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 15, color: '#a78bb8', maxWidth: 300, lineHeight: 1.4 }}>
          This screen hit a problem. The rest of the app is fine.
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" onClick={() => this.setState({ error: null })}
            style={{ ...btn, border: '1px solid rgba(168,85,247,0.5)', background: 'rgba(168,85,247,0.12)', color: '#d9bfff' }}>
            TRY AGAIN
          </button>
          {this.props.onHome ? (
            <button type="button" onClick={() => { this.setState({ error: null }); this.props.onHome(); }}
              style={{ ...btn, border: 'none', background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014' }}>
              HOME
            </button>
          ) : null}
        </div>
      </div>
    );
  }
}
