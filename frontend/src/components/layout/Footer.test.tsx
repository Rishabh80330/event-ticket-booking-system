import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Footer } from './Footer';

describe('Footer', () => {
  it('renders primary navigation links and the transparent demo-event disclaimer', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByText('EventEase')).toBeInTheDocument();

    expect(within(footer).getByRole('link', { name: /platform home/i })).toHaveAttribute('href', '/');
    expect(within(footer).getByRole('link', { name: /event catalog/i })).toHaveAttribute(
      'href',
      '/events'
    );
    expect(within(footer).getByRole('link', { name: /reservation history/i })).toHaveAttribute(
      'href',
      '/bookings'
    );

    expect(
      within(footer).getByText(/demo concert listings are fictional showcase entries/i)
    ).toBeInTheDocument();
  });
});
