import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { EventDto } from '../../types/api';
import { getEventImage } from '../../utils/eventImages';
import { EventCard } from './EventCard';

const sampleDemoEvent: EventDto = {
  id: 'evt-demo-1',
  eventCode: 'DEMO-KA-2026',
  name: 'Karan Aujla — Demo Concert',
  venue: 'Demo Arena, Delhi NCR (Sample Venue)',
  category: 'concert',
  dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPrice: 75,
  seatsAvailable: 120,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('EventCard media presentation', () => {
  it('renders a 16:9 concert image for the event with accessible alt text', () => {
    render(<EventCard event={sampleDemoEvent} />);

    const expected = getEventImage(sampleDemoEvent);
    const img = screen.getByRole('img', { name: expected.alt });
    expect(img).toHaveAttribute('src', expected.src);
    expect(img).toHaveAttribute('loading', 'lazy');
  });

  it('renders a graceful accessible fallback when the image fails to load', () => {
    render(<EventCard event={sampleDemoEvent} />);

    const expected = getEventImage(sampleDemoEvent);
    const img = screen.getByRole('img', { name: expected.alt });
    fireEvent.error(img);

    const fallback = screen.getByRole('img', { name: expected.alt });
    expect(fallback.tagName).toBe('DIV');
    expect(screen.getByText('Karan Aujla — Demo Concert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book/i })).toBeEnabled();
  });

  it('resets error state cleanly when switched to a different event image source', () => {
    const { rerender } = render(<EventCard event={sampleDemoEvent} />);

    const firstExpected = getEventImage(sampleDemoEvent);
    fireEvent.error(screen.getByRole('img', { name: firstExpected.alt }));
    expect(screen.getByRole('img', { name: firstExpected.alt }).tagName).toBe('DIV');

    const secondEvent: EventDto = {
      ...sampleDemoEvent,
      id: 'evt-demo-2',
      eventCode: 'DEMO-HS-2026',
      name: 'Honey Singh — Demo Concert',
    };
    rerender(<EventCard event={secondEvent} />);

    const secondExpected = getEventImage(secondEvent);
    const secondImg = screen.getByRole('img', { name: secondExpected.alt });
    expect(secondImg.tagName).toBe('IMG');
    expect(secondImg).toHaveAttribute('src', secondExpected.src);
  });
});

function RouteStateProbe() {
  const { id } = useParams();
  const location = useLocation();
  const state = location.state as { event?: EventDto } | null;

  return (
    <div>
      <p>Navigated event id: {id}</p>
      <p>State event code: {state?.event?.eventCode ?? 'none'}</p>
    </div>
  );
}

describe('EventCard booking navigation', () => {
  it('navigates to /events/:id with the event in router state when Book is clicked', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route path="/events" element={<EventCard event={sampleDemoEvent} />} />
          <Route path="/events/:id" element={<RouteStateProbe />} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /book/i }));

    expect(screen.getByText(`Navigated event id: ${sampleDemoEvent.id}`)).toBeInTheDocument();
    expect(screen.getByText(`State event code: ${sampleDemoEvent.eventCode}`)).toBeInTheDocument();
  });

  it('does not navigate when the event is sold out or already started', () => {
    const soldOutEvent: EventDto = { ...sampleDemoEvent, seatsAvailable: 0 };
    const { rerender } = render(
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route path="/events" element={<EventCard event={soldOutEvent} />} />
          <Route path="/events/:id" element={<RouteStateProbe />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /book/i })).toBeDisabled();

    const startedEvent: EventDto = {
      ...sampleDemoEvent,
      dateTime: new Date(Date.now() - 60_000).toISOString(),
    };
    rerender(
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route path="/events" element={<EventCard event={startedEvent} />} />
          <Route path="/events/:id" element={<RouteStateProbe />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /book/i })).toBeDisabled();
  });

  it('supports portrait poster framing for movie cards and displays demo showcase disclosure', () => {
    const demoMovie: EventDto = {
      ...sampleDemoEvent,
      id: 'evt-mv-1',
      eventCode: 'DEMO-MV-2026A',
      name: 'Monsoon Meridian (IMAX) — Demo Screening',
      category: 'movies',
      ticketPrice: 450,
    };

    const { container, rerender } = render(<EventCard event={demoMovie} aspectRatio="portrait" />);
    expect(container.querySelector('.aspect-\\[2\\/3\\]')).not.toBeNull();
    expect(screen.getByText(/demo/i, { selector: 'span' })).toBeInTheDocument();

    rerender(<EventCard event={sampleDemoEvent} />);
    expect(container.querySelector('.aspect-\\[16\\/9\\]')).not.toBeNull();
  });

  it('displays custom uploaded posterUrl ahead of fallback artwork across event cards', () => {
    const withPoster: EventDto = {
      ...sampleDemoEvent,
      posterUrl: '/uploads/posters/custom-card-poster.webp',
    };

    render(<EventCard event={withPoster} />);
    const img = screen.getByRole('img', { name: /Karan Aujla — Demo Concert/i });
    expect(img).toHaveAttribute('src', 'http://localhost:5000/uploads/posters/custom-card-poster.webp');
  });
});
