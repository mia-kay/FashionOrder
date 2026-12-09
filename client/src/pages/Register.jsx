import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, Scissors, User } from 'lucide-react';
import Button from '../components/common/Button';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { user, loading, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim() || !email.trim() || !password) {
      setError('Please complete all required fields.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to create account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-atelier-ivory text-atelier-espresso flex flex-col justify-center items-center px-4 py-12 antialiased selection:bg-atelier-burgundy/10 selection:text-atelier-burgundy">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Monogram */}
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-atelier-burgundy/10 text-atelier-burgundy border border-atelier-burgundy/20 mx-auto flex items-center justify-center shadow-sm">
            <Scissors className="w-5 h-5" />
          </div>
          <div>
            <span className="font-serif text-3xl font-medium tracking-tight text-atelier-espresso block leading-none">
              FashionOrder
            </span>
            <span className="text-[11px] tracking-widest uppercase text-atelier-espresso-light font-medium block mt-1.5">
              Atelier Workspace
            </span>
          </div>
        </div>

        {/* Auth Card */}
        <div className="bg-white/85 border border-stone-200/80 rounded-2xl p-7 sm:p-8 shadow-atelier space-y-6">
          <div className="space-y-2 pb-4 border-b border-stone-200/60">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-atelier-sand/60 text-atelier-burgundy text-[11px] font-medium tracking-wider uppercase border border-stone-200/60">
              <span className="w-1.5 h-1.5 rounded-full bg-atelier-burgundy" />
              <span>NEW ATELIER</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-medium text-atelier-espresso tracking-tight">
              Create Your Account
            </h1>
            <p className="text-xs sm:text-sm text-atelier-espresso-muted font-light">
              Set up your private dressmaker workspace for clients, measurements, and garment orders.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-atelier-rose-soft border border-atelier-rose/20 text-xs sm:text-sm text-atelier-rose"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block text-sm font-medium text-atelier-espresso">
              Your Name or Atelier Name
              <div className="relative mt-1.5">
                <User
                  aria-hidden="true"
                  className="w-4 h-4 text-atelier-espresso-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Maison Claire"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-atelier-taupe/50 bg-atelier-ivory/50 text-sm text-atelier-espresso placeholder:text-atelier-espresso-light focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 focus:bg-white transition-colors"
                />
              </div>
            </label>

            <label className="block text-sm font-medium text-atelier-espresso">
              Email Address
              <div className="relative mt-1.5">
                <Mail
                  aria-hidden="true"
                  className="w-4 h-4 text-atelier-espresso-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@atelier.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-atelier-taupe/50 bg-atelier-ivory/50 text-sm text-atelier-espresso placeholder:text-atelier-espresso-light focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 focus:bg-white transition-colors"
                />
              </div>
            </label>

            <label className="block text-sm font-medium text-atelier-espresso">
              Password
              <div className="relative mt-1.5">
                <Lock
                  aria-hidden="true"
                  className="w-4 h-4 text-atelier-espresso-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-atelier-taupe/50 bg-atelier-ivory/50 text-sm text-atelier-espresso placeholder:text-atelier-espresso-light focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 focus:bg-white transition-colors"
                />
              </div>
            </label>

            <label className="block text-sm font-medium text-atelier-espresso">
              Confirm Password
              <div className="relative mt-1.5">
                <Lock
                  aria-hidden="true"
                  className="w-4 h-4 text-atelier-espresso-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-atelier-taupe/50 bg-atelier-ivory/50 text-sm text-atelier-espresso placeholder:text-atelier-espresso-light focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 focus:bg-white transition-colors"
                />
              </div>
            </label>

            <div className="pt-2">
              <Button
                type="submit"
                disabled={submitting}
                icon={ArrowRight}
                iconPosition="right"
                className="w-full rounded-full"
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
              </Button>
            </div>
          </form>

          <div className="pt-4 border-t border-stone-200/60 text-center text-xs sm:text-sm text-atelier-espresso-muted">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-medium text-atelier-burgundy hover:text-atelier-burgundy-dark underline underline-offset-4"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
