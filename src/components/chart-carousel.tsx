'use client';

import { useRef, useState, type ReactNode } from 'react';

export interface CarouselSlide {
  key: string;
  /** Names the slide for the dots, read out by screen readers: "Show spending". */
  name: string;
  content: ReactNode;
}

/**
 * Slides side by side that you swipe between, each snapping into place, with a dot per slide underneath. It scrolls sideways
 * on its own, so the page-to-page tab swipe leaves a touch that starts inside it alone.
 */
export function ChartCarousel({ slides }: { slides: CarouselSlide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  function onScroll() {
    const element = track.current;
    if (element && element.clientWidth > 0) setIndex(Math.round(element.scrollLeft / element.clientWidth));
  }

  function show(i: number) {
    const element = track.current;
    if (element) element.scrollTo({ left: i * element.clientWidth, behavior: 'smooth' });
  }

  return (
    <div>
      <div ref={track} onScroll={onScroll} data-no-swipe
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {slides.map(slide => <div key={slide.key} className="w-full shrink-0 snap-center snap-always">{slide.content}</div>)}
      </div>
      <div className="mt-4 flex justify-center gap-2" role="group" aria-label="Chart">
        {slides.map((slide, i) => (
          <button key={slide.key} type="button" onClick={() => show(i)} aria-label={`Show ${slide.name}`} aria-current={i === index}
            className="flex size-4 items-center justify-center">
            <span className={`block size-1.5 rounded-full transition-colors ${i === index ? 'bg-ink' : 'bg-line'}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
