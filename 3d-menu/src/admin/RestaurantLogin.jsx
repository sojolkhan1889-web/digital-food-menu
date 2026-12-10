import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import stageArtwork from '../assets/restaurant_login_stage.webp';
import './RestaurantLogin.css';

const MOBILE_STAGE_QUERY = '(max-width:850px), (max-height:520px) and (max-width:950px)';

function renderIdentityTitle(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) {
    return (
      <>
        Restaurant <i>Portal</i>
      </>
    );
  }
  const words = trimmed.split(/\s+/);
  if (words.length >= 2) {
    const lastWord = words[words.length - 1];
    const prefix = words.slice(0, -1).join(' ');
    return (
      <>
        {prefix} <i>{lastWord}</i>
      </>
    );
  }
  return <i>{trimmed}</i>;
}

export default function RestaurantLogin({ onLoginSuccess, onBackToMenu, targetRestaurant }) {
  const [loginId, setLoginId] = useState(
    () => targetRestaurant?.login_id || targetRestaurant?.slug || ''
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const [isMobileStage, setIsMobileStage] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOBILE_STAGE_QUERY).matches
      : false
  );
  const [statusMessage, setStatusMessage] = useState({ text: '', isError: false });
  const [loading, setLoading] = useState(false);

  // Forgot Password recovery modal state
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState(() => targetRestaurant?.email || '');
  const [recoveryFeedback, setRecoveryFeedback] = useState({ text: '', isError: false });
  const [recoveryLoading, setRecoveryLoading] = useState(false);

  useEffect(() => {
    setLoginId(targetRestaurant?.login_id || targetRestaurant?.slug || '');
    if (targetRestaurant?.email) {
      setRecoveryEmail(targetRestaurant.email);
    }
  }, [targetRestaurant?.id, targetRestaurant?.login_id, targetRestaurant?.slug, targetRestaurant?.email]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mediaQuery = window.matchMedia(MOBILE_STAGE_QUERY);
    const handleChange = (event) => setIsMobileStage(event.matches);
    setIsMobileStage(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (!showRecoveryModal) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowRecoveryModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showRecoveryModal]);

  const handleOpenRecovery = () => {
    setRecoveryFeedback({ text: '', isError: false });
    if (!recoveryEmail && targetRestaurant?.email) {
      setRecoveryEmail(targetRestaurant.email);
    }
    setShowRecoveryModal(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanId = loginId.trim();
    const cleanPass = password.trim();

    if (!cleanId || !cleanPass) {
      setStatusMessage({
        text: 'Please enter both restaurant login ID and password.',
        isError: true,
      });
      return;
    }

    setLoading(true);
    setStatusMessage({ text: 'Signing in…', isError: false });

    try {
      const { data, error: dbError } = await supabase
        .from('restaurants')
        .select('*')
        .or(`login_id.eq.${cleanId},email.eq.${cleanId},slug.eq.${cleanId}`)
        .eq('password', cleanPass)
        .maybeSingle();

      if (dbError) {
        setStatusMessage({
          text: 'Sign-in failed. Check your connection and try again.',
          isError: true,
        });
        return;
      }

      if (!data) {
        setStatusMessage({
          text: 'Invalid restaurant login ID or password.',
          isError: true,
        });
        return;
      }

      if (String(data.status || '').toLowerCase() === 'suspended') {
        setStatusMessage({
          text: 'This restaurant account is currently suspended. Contact platform support.',
          isError: true,
        });
        return;
      }

      setStatusMessage({ text: '', isError: false });
      onLoginSuccess(data);
    } catch (err) {
      setStatusMessage({
        text: 'Sign-in failed. Check your details and try again.',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverySubmit = async (event) => {
    event.preventDefault();
    const cleanEmail = recoveryEmail.trim();
    if (!cleanEmail) return;

    setRecoveryLoading(true);
    setRecoveryFeedback({ text: 'Submitting recovery request…', isError: false });

    try {
      const { data: matchedResto, error: lookupError } = await supabase
        .from('restaurants')
        .select('id, name, email, login_id')
        .ilike('email', cleanEmail)
        .limit(1)
        .maybeSingle();

      if (lookupError) {
        setRecoveryFeedback({
          text: 'Unable to submit recovery request right now. Please try again.',
          isError: true,
        });
        return;
      }

      if (matchedResto?.id) {
        const ticketId = `PWD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const { error: insertError } = await supabase.from('support_tickets').insert({
          id: ticketId,
          restaurant_id: matchedResto.id,
          subject: `Password Recovery Request (${matchedResto.name || matchedResto.login_id})`,
          category: 'account',
          priority: 'high',
          status: 'open',
          message: `Password recovery requested from Restaurant Portal login by ${cleanEmail} (Login ID: ${matchedResto.login_id}).`,
          last_reply: 'Awaiting Super Admin verification and credential reset.',
        });

        if (insertError) {
          setRecoveryFeedback({
            text: 'Unable to submit recovery request right now. Please try again.',
            isError: true,
          });
          return;
        }
      }

      setRecoveryFeedback({
        text: 'If this email belongs to a restaurant account, a recovery request has been submitted to platform support.',
        isError: false,
      });
    } catch (err) {
      setRecoveryFeedback({
        text: 'Unable to request password recovery. Please try again.',
        isError: true,
      });
    } finally {
      setRecoveryLoading(false);
    }
  };

  const motionTitle = motionPaused
    ? 'Play background animation'
    : 'Pause background animation';

  return (
    <div className={`dgm-rlogin${motionPaused ? ' dgm-rlogin-paused' : ''}`}>
      <div className="dgm-rlogin-stage" aria-hidden="true">
        <svg
          id="counterStage"
          viewBox={isMobileStage ? '10 0 435 420' : '0 0 660 440'}
          preserveAspectRatio={isMobileStage ? 'xMidYMid slice' : 'xMidYMid meet'}
        >
          <image href={stageArtwork} width="660" height="440" />
          <g className="dgm-rlogin-tap-mark">
            <circle cx="271" cy="261" r="8" fill="none" stroke="#ffda92" strokeWidth="1.5" />
          </g>
          <g className="dgm-rlogin-bill-trip">
            <g className="dgm-rlogin-bill-rise">
              <path
                fill="#fff9ea"
                stroke="#bca983"
                strokeWidth=".5"
                d="M333 343 q1 -15 5 -33 l31 0 q-5 14 -5 33z"
              />
              <path
                stroke="#a29b8c"
                strokeWidth="1.4"
                d="M341 316h18m-19 4h14m-15 4h18m-19 6h12"
              />
            </g>
          </g>
        </svg>
      </div>

      <div className="dgm-rlogin-shade" aria-hidden="true" />

      <div className="dgm-rlogin-page">
        <header className="dgm-rlogin-header">
          <div className="dgm-rlogin-brand">
            <span className="dgm-rlogin-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18M18 3c-3 2-4 6-4 10h4m0-10v18" />
              </svg>
            </span>
            PhoneMenu
          </div>

          <button
            type="button"
            className="dgm-rlogin-motion"
            aria-label={motionTitle}
            title={motionTitle}
            onClick={() => setMotionPaused((prev) => !prev)}
          >
            {motionPaused ? '▶' : 'Ⅱ'}
          </button>

          <button
            type="button"
            className="dgm-rlogin-customer"
            onClick={onBackToMenu}
          >
            ← Customer Menu
          </button>
        </header>

        <main className="dgm-rlogin-layout">
          <section className="dgm-rlogin-identity">
            <div className="dgm-rlogin-eyebrow">Restaurant portal</div>
            <h2>{renderIdentityTitle(targetRestaurant?.name)}</h2>
          </section>

          <section className="dgm-rlogin-card">
            <div className="dgm-rlogin-eyebrow">Restaurant login</div>
            <h1>Welcome back.</h1>
            <p>Sign in to manage your menu, categories, orders and publishing.</p>

            <form onSubmit={handleSubmit}>
              <label className="dgm-rlogin-label" htmlFor="dgm-rlogin-user">
                Restaurant login ID / Username
              </label>
              <div className="dgm-rlogin-field">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                </svg>
                <input
                  id="dgm-rlogin-user"
                  enterKeyHint="next"
                  autoComplete="username"
                  required
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="Enter login ID, email or slug"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>

              <label className="dgm-rlogin-label" htmlFor="dgm-rlogin-pass">
                Password
              </label>
              <div className="dgm-rlogin-field">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="4" y="10" width="16" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
                <input
                  id="dgm-rlogin-pass"
                  enterKeyHint="go"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                />
                <button
                  className="dgm-rlogin-toggle"
                  type="button"
                  aria-label={`${showPassword ? 'Hide' : 'Show'} password`}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              <button
                type="button"
                className="dgm-rlogin-forgot"
                onClick={handleOpenRecovery}
              >
                Forgot Password
              </button>

              <button
                className="dgm-rlogin-go"
                type="submit"
                disabled={loading}
              >
                {loading ? 'Signing in…' : 'Sign in to dashboard'}{' '}
                <span aria-hidden="true">→</span>
              </button>

              <p
                className={`dgm-rlogin-message${statusMessage.isError ? ' is-error' : ''}`}
                role="status"
              >
                {statusMessage.text}
              </p>
            </form>
          </section>
        </main>

        <footer className="dgm-rlogin-footer">
          <span>
            © {new Date().getFullYear()} Universal Digital Food Menu Platform • Cloud Protected
          </span>
        </footer>
      </div>

      {showRecoveryModal && (
        <div
          className="dgm-rlogin-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRecoveryModal(false);
          }}
        >
          <div
            className="dgm-rlogin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dgm-rlogin-recover-title"
          >
            <form onSubmit={handleRecoverySubmit}>
              <h2 id="dgm-rlogin-recover-title">Reset your password</h2>
              <p>Enter the email registered to your restaurant account.</p>

              <label className="dgm-rlogin-label" htmlFor="dgm-rlogin-recover-email">
                Restaurant owner’s email
              </label>
              <div className="dgm-rlogin-field">
                <input
                  id="dgm-rlogin-recover-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="owner@restaurant.com"
                />
              </div>

              <button
                type="submit"
                className="dgm-rlogin-go"
                disabled={recoveryLoading}
              >
                {recoveryLoading ? 'Submitting…' : 'Request password reset'}{' '}
                <span aria-hidden="true">→</span>
              </button>

              <p
                className={`dgm-rlogin-feedback${recoveryFeedback.isError ? ' is-error' : ''}`}
                role="status"
              >
                {recoveryFeedback.text}
              </p>

              <button
                type="button"
                className="dgm-rlogin-dismiss"
                onClick={() => setShowRecoveryModal(false)}
              >
                Back to sign in
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
