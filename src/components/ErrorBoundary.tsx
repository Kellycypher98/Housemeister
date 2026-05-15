import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '20px',
          background: '#0f0f13',
          color: '#f0ede8',
          fontFamily: "'DM Sans','Segoe UI',sans-serif"
        }}>
          <div style={{
            background: 'rgba(255, 100, 100, 0.1)',
            border: '1px solid rgba(255, 100, 100, 0.3)',
            borderRadius: '12px',
            padding: '20px',
            maxWidth: '400px',
            textAlign: 'center'
          }}>
            <h2 style={{ color: '#ff6b6b', marginBottom: '16px' }}>
              ⚠️ Something went wrong
            </h2>
            <p style={{ marginBottom: '16px', lineHeight: '1.5' }}>
              The cleaning roster encountered an error. This might be due to:
            </p>
            <ul style={{ textAlign: 'left', marginBottom: '20px', lineHeight: '1.6' }}>
              <li>Network connection issues</li>
              <li>Supabase configuration problems</li>
              <li>Database table not set up</li>
              <li>Invalid environment variables</li>
            </ul>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: 'linear-gradient(135deg,#4FC3F7,#0288D1)',
                border: 'none',
                borderRadius: '8px',
                padding: '12px 24px',
                color: '#fff',
                fontWeight: '700',
                fontSize: '14px',
                cursor: 'pointer',
                fontFamily: 'inherit'
              }}>
              🔄 Reload App
            </button>
            {this.state.error && (
              <details style={{ marginTop: '20px', textAlign: 'left' }}>
                <summary style={{ cursor: 'pointer', color: '#8899aa' }}>
                  📋 Technical Details
                </summary>
                <pre style={{
                  background: 'rgba(0,0,0,0.3)',
                  padding: '10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  overflow: 'auto',
                  marginTop: '10px'
                }}>
                  {this.state.error.stack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
