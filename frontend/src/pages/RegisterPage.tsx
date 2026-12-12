import { Loader2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getApiErrorMessage } from '../api/httpClient';
import { RegistrationAutoLoginError, useAuth } from '../auth/AuthContext';
import { AuthLayout } from '../components/layout/AuthLayout';
import { AlertBanner } from '../components/ui/AlertBanner';
import { FormField } from '../components/ui/FormField';
import {
  MIN_PASSWORD_LENGTH,
  type RegisterField,
  validateRegisterForm,
} from '../utils/authValidation';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<RegisterField | null>(null);
  const [createdAccountEmail, setCreatedAccountEmail] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInvalidField(null);

    const issue = validateRegisterForm({ name, email, password, confirmPassword });
    if (issue) {
      setInvalidField(issue.field);
      setError(issue.message);
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      navigate('/events', { replace: true });
    } catch (err) {
      if (err instanceof RegistrationAutoLoginError) {
        setCreatedAccountEmail(err.registeredEmail);
      } else {
        setError(getApiErrorMessage(err, 'Unable to create account right now. Please try again.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create account"
      subtitle="Register to discover upcoming events and book tickets."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#6D35D4] hover:text-[#5726B8]">
            Sign in
          </Link>
        </>
      }
    >
      {createdAccountEmail ? (
        <div className="space-y-4">
          <AlertBanner
            id="register-partial-success"
            variant="success"
            message="Your account was created, but automatic sign-in failed. Please sign in to continue."
          />
          <Link
            to="/login"
            state={{ prefillEmail: createdAccountEmail }}
            className="inline-flex w-full items-center justify-center rounded-full bg-[#6D35D4] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5726B8]"
          >
            Continue to sign in
          </Link>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <AlertBanner id="register-error" message={error} />

          <FormField
            id="register-name"
            name="name"
            label="Full name"
            type="text"
            autoComplete="name"
            enterKeyHint="next"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (invalidField === 'name') setInvalidField(null);
            }}
            invalid={invalidField === 'name'}
            errorId={error ? 'register-error' : undefined}
            placeholder="Alice Johnson"
          />

          <FormField
            id="register-email"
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
            errorId={error ? 'register-error' : undefined}
            placeholder="you@example.com"
          />

          <FormField
            id="register-password"
            name="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            enterKeyHint="next"
            minLength={MIN_PASSWORD_LENGTH}
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (invalidField === 'password') setInvalidField(null);
            }}
            invalid={invalidField === 'password'}
            hint="Must be at least 8 characters."
            errorId={error ? 'register-error' : undefined}
          />

          <FormField
            id="register-confirm-password"
            name="confirmPassword"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            enterKeyHint="done"
            required
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (invalidField === 'confirmPassword') setInvalidField(null);
            }}
            invalid={invalidField === 'confirmPassword'}
            errorId={error ? 'register-error' : undefined}
          />

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#6D35D4] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5726B8] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>Create account</span>
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
