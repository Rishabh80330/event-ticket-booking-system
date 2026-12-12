import { Loader2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getApiErrorMessage } from '../api/httpClient';
import { useAuth } from '../auth/AuthContext';
import { resolvePostAuthRedirect } from '../auth/redirectUtils';
import { AuthLayout } from '../components/layout/AuthLayout';
import { AlertBanner } from '../components/ui/AlertBanner';
import { FormField } from '../components/ui/FormField';
import { type LoginField, validateLoginForm } from '../utils/authValidation';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state as { prefillEmail?: unknown } | null;
  const initialEmail = typeof state?.prefillEmail === 'string' ? state.prefillEmail : '';

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<LoginField | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const destination = resolvePostAuthRedirect(location.state);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInvalidField(null);

    const issue = validateLoginForm(email, password);
    if (issue) {
      setInvalidField(issue.field);
      setError(issue.message);
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      navigate(destination, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to sign in right now. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Enter your credentials to browse events and manage bookings."
      footer={
        <>
          New to EventEase?{' '}
          <Link to="/register" className="font-semibold text-[#6D35D4] hover:text-[#5726B8]">
            Create an account
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <AlertBanner id="login-error" message={error} />

        <FormField
          id="login-email"
          name="email"
          label="Email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="next"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (invalidField === 'email') setInvalidField(null);
          }}
          invalid={invalidField === 'email'}
          errorId={error ? 'login-error' : undefined}
          placeholder="you@example.com"
        />

        <FormField
          id="login-password"
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          enterKeyHint="done"
          required
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (invalidField === 'password') setInvalidField(null);
          }}
          invalid={invalidField === 'password'}
          errorId={error ? 'login-error' : undefined}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#6D35D4] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5726B8] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>Sign in</span>
        </button>
      </form>
    </AuthLayout>
  );
}
