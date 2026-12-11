import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AuthLayout } from './AuthLayout';

describe('AuthLayout', () => {
  it('renders the custom BrandLogo mark while preserving the EventEase root heading', () => {
    const { container } = render(
      <AuthLayout title="Sign in" subtitle="Access your account." footer={<div>Footer</div>}>
        <div>Form fields</div>
      </AuthLayout>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'EventEase' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Sign in' })).toBeInTheDocument();
    expect(container.querySelector('[data-brand-logo="true"]')).not.toBeNull();
    expect(container.querySelector('[data-brand-logo="true"] svg')).not.toBeNull();
  });
});
