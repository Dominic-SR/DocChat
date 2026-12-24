import { useEffect, useState, type FormEvent } from 'react';
import Chat from './components/chat/Chat';
import './App.css';

type AuthMode = 'login' | 'signup';
type AuthUser = { id: number; email: string; name: string };

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

function readAuthUser(payload: unknown): AuthUser | null {
  if (typeof payload !== 'object' || payload === null || !('user' in payload)) return null;
  const user = payload.user;
  if (
    typeof user !== 'object' ||
    user === null ||
    !('id' in user) ||
    !('email' in user) ||
    !('name' in user) ||
    typeof user.id !== 'number' ||
    typeof user.email !== 'string' ||
    typeof user.name !== 'string'
  ) {
    return null;
  }
  return { id: user.id, email: user.email, name: user.name };
}

function responseError(payload: unknown, fallback: string): string {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof payload.error === 'string'
  ) {
    return payload.error;
  }
  return fallback;
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <path d="M7 7.5h11.8A6.2 6.2 0 0 1 25 13.7v5.1a5.7 5.7 0 0 1-5.7 5.7H13l-5.8 3v-6.1A5.7 5.7 0 0 1 5 17.1v-5.6a4 4 0 0 1 2-4Z" fill="currentColor" />
        <path d="M11 13h8m-8 4h6" stroke="#142C35" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function App() {
  const [mode, setMode] = useState<AuthMode>('signup');
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const isSignup = mode === 'signup';

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const response = await fetch(`${API}/auth/me`, { credentials: 'include' });
        if (response.status === 401) return;
        if (!response.ok) throw new Error('Session check failed');

        const currentUser = readAuthUser(await response.json());
        if (!currentUser) throw new Error('Invalid session response');
        if (active) setUser(currentUser);
      } catch {
        if (active) setFeedback('Unable to reach the sign-in service. Please try again.');
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    void checkSession();
    return () => {
      active = false;
    };
  }, []);

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setFeedback('');
    setShowPassword(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = formData.get('password');
    const confirmPassword = formData.get('confirmPassword');

    if (isSignup && password !== confirmPassword) {
      setFeedback('Those passwords don’t match. Please check and try again.');
      return;
    }

    const body = isSignup
      ? {
          name: String(formData.get('name') ?? ''),
          email: String(formData.get('email') ?? ''),
          password: String(password ?? ''),
        }
      : {
          email: String(formData.get('email') ?? ''),
          password: String(password ?? ''),
          remember: formData.get('remember') === 'on',
        };

    setSubmitting(true);
    setFeedback('');
    try {
      const response = await fetch(`${API}/auth/${isSignup ? 'register' : 'login'}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        setFeedback(responseError(payload, 'Unable to sign in. Please try again.'));
        return;
      }

      const authenticatedUser = readAuthUser(payload);
      if (!authenticatedUser) {
        setFeedback('The sign-in service returned an invalid response.');
        return;
      }
      setUser(authenticatedUser);
    } catch {
      setFeedback('Unable to reach the sign-in service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    const response = await fetch(`${API}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!response.ok) throw new Error('Sign out failed');
    setUser(null);
    setMode('login');
    setFeedback('');
  }

  if (checkingSession) {
    return <div className="session-check">Checking your session…</div>;
  }

  if (user) {
    return (
      <Chat
        onLogout={handleLogout}
        onUnauthenticated={() => {
          setUser(null);
          setMode('login');
        }}
        userName={user.name || user.email}
      />
    );
  }

  return (
    <main className="auth-shell">
      <section className="welcome-panel" aria-label="About DocChat">
        <div className="welcome-inner">
          <div className="brand" aria-label="DocChat">
            <BrandMark />
            <span>docchat</span>
          </div>

          <div className="welcome-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> YOUR KNOWLEDGE, IN CONVERSATION</span>
            <h1>Make sense of<br />what you <span>know.</span></h1>
            <p className="welcome-description">
              Bring your documents together and get to the answers that matter, without the digging.
            </p>

            <div className="document-preview" aria-hidden="true">
              <div className="preview-topline">
                <span className="file-icon">PDF</span>
                <span className="preview-filename">Q3 product strategy.pdf</span>
                <span className="preview-ready"><i /> Ready</span>
              </div>
              <div className="preview-question">
                <span className="question-avatar">D</span>
                <span>What are our top priorities for next quarter?</span>
              </div>
              <div className="preview-answer">
                <span className="answer-mark"><BrandMark /></span>
                <div>
                  <p>Three priorities stand out in your strategy...</p>
                  <span className="source-chip"><span /> Q3 product strategy · p. 8</span>
                </div>
              </div>
              <div className="preview-input"><span>Ask anything about your files...</span><b>↑</b></div>
            </div>
          </div>

          <p className="welcome-footer">A clearer way to work with your documents.</p>
        </div>
      </section>

      <section className="form-panel" aria-label={isSignup ? 'Create your account' : 'Sign in'}>
        <div className="mobile-brand">
          <div className="brand" aria-label="DocChat">
            <BrandMark />
            <span>docchat</span>
          </div>
        </div>

        <div className="form-wrap">
          <div className="form-heading">
            <div className="mode-switch" role="group" aria-label="Account access">
              <button
                type="button"
                aria-pressed={!isSignup}
                className={!isSignup ? 'mode-tab active' : 'mode-tab'}
                onClick={() => changeMode('login')}
              >
                Log in
              </button>
              <button
                type="button"
                aria-pressed={isSignup}
                className={isSignup ? 'mode-tab active' : 'mode-tab'}
                onClick={() => changeMode('signup')}
              >
                Sign up
              </button>
            </div>
            <h2>{isSignup ? 'Create your account' : 'Welcome back'}</h2>
            <p>{isSignup ? 'Start getting more from your documents.' : 'Pick up right where you left off.'}</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignup && (
              <label className="field">
                <span>Your name</span>
                <input autoComplete="name" name="name" placeholder="Alex Morgan" required />
              </label>
            )}

            <label className="field">
              <span>Email address</span>
              <input autoComplete="email" name="email" type="email" placeholder="you@company.com" required />
            </label>

            <label className="field">
              <span>Password</span>
              <span className="password-wrap">
                <input
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  minLength={8}
                  name="password"
                  placeholder="At least 8 characters"
                  required
                  type={showPassword ? 'text' : 'password'}
                />
                <button
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="visibility-button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  type="button"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </span>
              {isSignup && <small className="field-hint">Use at least 8 characters.</small>}
            </label>

            {isSignup && (
              <label className="field">
                <span>Confirm password</span>
                <input
                  autoComplete="new-password"
                  minLength={8}
                  name="confirmPassword"
                  placeholder="Re-enter your password"
                  required
                  type={showPassword ? 'text' : 'password'}
                />
              </label>
            )}

            {isSignup && (
              <label className="terms-field">
                <input name="terms" required type="checkbox" />
                <span>I agree to DocChat’s Terms of Service and Privacy Policy.</span>
              </label>
            )}

            {!isSignup && (
              <label className="remember-field">
                <span><input name="remember" type="checkbox" /> Remember me</span>
                <a href="#forgot-password" onClick={(event) => {
                  event.preventDefault();
                  setFeedback('Password reset isn’t available in this prototype.');
                }}>Forgot password?</a>
              </label>
            )}

            <button className="submit-button" disabled={submitting} type="submit">
              {submitting ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
              <span aria-hidden="true">→</span>
            </button>

            {feedback && (
              <p className="form-feedback" role="status">{feedback}</p>
            )}
          </form>

          <div className="form-divider"><span>YOUR DOCUMENTS, IN ONE PLACE</span></div>
          <p className="privacy-note"><span aria-hidden="true">⌑</span> Your documents stay yours. Always.</p>
        </div>

        <p className="legal-note">By continuing, you agree to DocChat’s Terms and Privacy Policy.</p>
      </section>
    </main>
  );
}

export default App;
