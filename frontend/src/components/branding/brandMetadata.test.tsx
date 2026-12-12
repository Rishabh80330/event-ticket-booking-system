import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import indexHtml from '../../../index.html?raw';
import faviconSvg from '../../../public/favicon.svg?raw';
import { AuthProvider } from '../../auth/AuthContext';
import LoginPage from '../../pages/LoginPage';
import RegisterPage from '../../pages/RegisterPage';
import { BrandLogo } from './BrandLogo';

describe('EventEase brand metadata and cross-surface consistency', () => {
  it('links favicon.svg and provides complete metadata in index.html', () => {
    expect(indexHtml).toMatch(/<link[^>]*rel=["']icon["'][^>]*href=["']\/favicon\.svg["']/i);
    expect(indexHtml).toMatch(/<meta[^>]*name=["']theme-color["']/i);
    expect(indexHtml).toMatch(/<meta[^>]*name=["']description["']/i);
    expect(indexHtml).toMatch(/<title>.*EventEase.*<\/title>/i);
  });

  it('provides a valid ticket-inspired favicon.svg matching BrandLogo geometry and EventEase colors', () => {
    expect(faviconSvg).toMatch(/<svg\b/i);
    expect(faviconSvg).toMatch(/viewBox="0 0 32 32"/i);
    expect(faviconSvg).toMatch(/#0F172A/i);
    expect(faviconSvg).toMatch(/#2563EB/i);
    expect(faviconSvg).toMatch(/#FBBF24/i);

    const { container } = render(<BrandLogo interactive={false} size="md" />);
    const logoSvg = container.querySelector('[data-brand-logo="true"] svg');
    expect(logoSvg).not.toBeNull();

    const logoPaths = Array.from(logoSvg!.querySelectorAll('path')).map((p) =>
      p.getAttribute('d')
    );
    expect(logoPaths.length).toBeGreaterThanOrEqual(3);
    for (const pathData of logoPaths) {
      expect(pathData).toBeTruthy();
      expect(faviconSvg).toContain(pathData!);
    }
  });

  it('renders the custom BrandLogo emblem consistently on login and registration pages', () => {
    const { container: loginContainer, unmount: unmountLogin } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    );

    const loginBrand = loginContainer.querySelector('[data-brand-logo="true"]');
    expect(loginBrand).not.toBeNull();
    expect(loginBrand?.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'EventEase' })).toBeInTheDocument();
    unmountLogin();

    const { container: registerContainer } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <RegisterPage />
        </MemoryRouter>
      </AuthProvider>
    );

    const registerBrand = registerContainer.querySelector('[data-brand-logo="true"]');
    expect(registerBrand).not.toBeNull();
    expect(registerBrand?.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'EventEase' })).toBeInTheDocument();
  });
});
