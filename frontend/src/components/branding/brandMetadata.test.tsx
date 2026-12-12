import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import indexHtml from '../../../index.html?raw';
import faviconSvg from '../../../public/favicon.svg?raw';
import { AuthProvider } from '../../auth/AuthContext';
import LoginPage from '../../pages/LoginPage';
import RegisterPage from '../../pages/RegisterPage';

describe('EventEase brand metadata and cross-surface consistency', () => {
  it('links favicon.svg and provides complete metadata in index.html', () => {
    expect(indexHtml).toMatch(/<link[^>]*rel=["']icon["'][^>]*href=["']\/favicon\.svg["']/i);
    expect(indexHtml).toMatch(/<meta[^>]*name=["']theme-color["']/i);
    expect(indexHtml).toMatch(/<meta[^>]*name=["']description["']/i);
    expect(indexHtml).toMatch(/<title>.*EventEase.*<\/title>/i);
  });

  it('provides a valid ticket-inspired favicon.svg using the EventEase blue/navy palette', () => {
    expect(faviconSvg).toMatch(/<svg\b/i);
    expect(faviconSvg).toMatch(/viewBox=/i);
    expect(faviconSvg).toMatch(/#2563EB/i);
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
