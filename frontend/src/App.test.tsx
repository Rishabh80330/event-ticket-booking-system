import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('Frontend workspace configuration', () => {
  it('renders the application root heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'EventEase' })).toBeInTheDocument();
  });
});
