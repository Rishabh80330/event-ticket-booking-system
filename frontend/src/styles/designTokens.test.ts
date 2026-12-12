import { describe, expect, it } from 'vitest';
import indexCss from '../index.css?raw';

describe('EventEase design tokens stylesheet', () => {
  it('defines the expanded editorial @theme color and surface tokens', () => {
    expect(indexCss).toContain('@theme');
    expect(indexCss).toContain('--color-canvas:');
    expect(indexCss).toContain('--color-canvas-warm:');
    expect(indexCss).toContain('--color-surface-subtle:');
    expect(indexCss).toContain('--color-hero-bg:');
    expect(indexCss).toContain('--color-border-strong:');
    expect(indexCss).toContain('--color-ink-secondary:');
  });

  it('includes focus-visible styling and prefers-reduced-motion safeguards', () => {
    expect(indexCss).toContain(':focus-visible');
    expect(indexCss).toContain('prefers-reduced-motion');
    expect(indexCss).toContain('max-width: 100%');
    expect(indexCss).toContain('overflow-x: clip');
    expect(indexCss).toContain('.carousel-track');
  });
});
