import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { EventDto } from '../../types/api';
import { EventShelf } from './EventShelf';

function makeEvent(id: string, name: string, category = 'movies'): EventDto {
  return {
    id,
    eventCode: `DEMO-${id.toUpperCase()}`,
    name,
    venue: 'PVR ICON, Mumbai',
    category,
    dateTime: new Date(Date.now() + 5 * 86_400_000).toISOString(),
    ticketPrice: 450,
    seatsAvailable: 25,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('EventShelf redesign (carousel and portrait support)', () => {
  it('supports accessible horizontal carousel scrolling and portrait movie poster cards', () => {
    const events = [
      makeEvent('mv-1', 'Monsoon Meridian (IMAX) — Demo Screening', 'movies'),
      makeEvent('mv-2', 'Midnight Metro Chronicles — Demo Premiere', 'movies'),
      makeEvent('mv-3', 'Deccan Express 1998 — Demo Festival Cut', 'movies'),
    ];

    render(
      <MemoryRouter>
        <EventShelf
          headingId="movies-shelf"
          title="Now Showing — Movies"
          subtitle="Big-screen premieres and indie retrospectives."
          events={events}
          viewAllTo="/events?category=movies"
          variant="carousel"
          cardAspect="portrait"
        />
      </MemoryRouter>
    );

    const region = screen.getByRole('region', { name: /now showing — movies/i });
    const prevBtn = within(region).getByRole('button', { name: /scroll now showing.*left|previous/i });
    const nextBtn = within(region).getByRole('button', { name: /scroll now showing.*right|next/i });

    expect(prevBtn).toBeInTheDocument();
    expect(nextBtn).toBeInTheDocument();

    const track = region.querySelector('[data-carousel-track="true"]') as HTMLElement | null;
    expect(track).not.toBeNull();
    const scrollBySpy = vi.fn();
    track!.scrollBy = scrollBySpy;

    fireEvent.click(nextBtn);
    expect(scrollBySpy).toHaveBeenCalledTimes(1);

    fireEvent.click(prevBtn);
    expect(scrollBySpy).toHaveBeenCalledTimes(2);

    const portraitFrames = region.querySelectorAll('.aspect-\\[2\\/3\\]');
    expect(portraitFrames.length).toBe(events.length);

    expect(track!.className).toContain('min-w-0');
    expect(track!.className).not.toContain('-mx-1');
    const firstSlide = track!.firstElementChild as HTMLElement;
    expect(firstSlide.className).toContain('w-[196px]');
  });

  it('uses mobile-friendly landscape slide widths that fit inside 320px viewports', () => {
    const events = [
      makeEvent('cn-1', 'Karan Aujla — Demo Concert', 'concert'),
      makeEvent('cn-2', 'Honey Singh — Demo Concert', 'concert'),
    ];

    render(
      <MemoryRouter>
        <EventShelf
          headingId="concerts-shelf"
          title="Concerts & Live Music"
          subtitle="Live stage tours."
          events={events}
          variant="carousel"
          cardAspect="landscape"
        />
      </MemoryRouter>
    );

    const region = screen.getByRole('region', { name: /concerts & live music/i });
    const track = region.querySelector('[data-carousel-track="true"]') as HTMLElement;
    expect(track.className).toContain('w-full');
    expect(track.className).toContain('min-w-0');
    expect(track.className).toContain('relative');
    expect(track.className).not.toContain('-mx-');
    expect((track.firstElementChild as HTMLElement).className).toContain('w-[244px]');
  });

  it('establishes relative containing blocks on shelf sections, tracks, and cards so sr-only terms cannot overflow documentElement', () => {
    const events = [
      makeEvent('cn-1', 'Karan Aujla — Demo Concert', 'concert'),
      makeEvent('cn-2', 'Honey Singh — Demo Concert', 'concert'),
      makeEvent('cn-3', 'King — Demo Concert', 'concert'),
    ];

    render(
      <MemoryRouter>
        <EventShelf
          headingId="concerts-containing-block"
          title="Concerts & Live Music"
          subtitle="Live stage tours."
          events={events}
          variant="carousel"
          cardAspect="landscape"
        />
      </MemoryRouter>
    );

    const region = screen.getByRole('region', { name: /concerts & live music/i });
    const track = region.querySelector('[data-carousel-track="true"]') as HTMLElement;
    const articles = Array.from(region.querySelectorAll('article'));

    expect(region.className).toContain('relative');
    expect(region.className).toContain('overflow-x-clip');
    expect(track.className).toContain('relative');
    expect(track.className).toContain('overflow-x-auto');
    expect(articles.length).toBe(3);
    for (const article of articles) {
      expect(article.className).toContain('relative');
      expect(article.className).toContain('overflow-hidden');
    }
  });
});

