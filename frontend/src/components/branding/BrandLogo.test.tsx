import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { BrandLogo } from './BrandLogo';

describe('BrandLogo', () => {
  it('renders the custom geometric SVG mark and EventEase wordmark linking to /', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route path="/" element={<div>Home Showcase Page</div>} />
          <Route path="/events" element={<BrandLogo />} />
        </Routes>
      </MemoryRouter>
    );

    const link = screen.getByRole('link', { name: /eventease/i });
    expect(link).toHaveAttribute('href', '/');

    const svg = link.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('EventEase')).toBeInTheDocument();

    await user.click(link);
    expect(screen.getByText('Home Showcase Page')).toBeInTheDocument();
  });

  it('supports static non-link rendering for headings such as AuthLayout', () => {
    render(<BrandLogo interactive={false} size="lg" />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('EventEase')).toBeInTheDocument();
  });

  it('renders a distinctive multi-element ticket-inspired SVG emblem inside the brand mark', () => {
    const { container } = render(<BrandLogo interactive={false} size="md" />);
    const brandRoot = container.querySelector('[data-brand-logo="true"]');
    expect(brandRoot).not.toBeNull();

    const svg = brandRoot!.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');

    const geometryCount = svg!.querySelectorAll('path, circle, rect, line, polygon').length;
    expect(geometryCount).toBeGreaterThanOrEqual(4);
  });
});
