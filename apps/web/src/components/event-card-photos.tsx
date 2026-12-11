"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const INTERVAL_MS = 3000;
const SLIDE_MS = 400;

function subscribeReducedMotion(onStoreChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function reducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Sliding photo strip for one upcoming-event card. One photo stays still. */
export function EventCardPhotos({ urls }: { urls: string[] }) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    reducedMotionSnapshot,
    () => false,
  );
  const photos = urls.filter((url) => url.length > 0);
  const count = photos.length;
  const sliding = count > 1 && !reducedMotion;
  const slides = sliding ? [...photos, photos[0]] : photos.slice(0, 1);
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);
  const active = sliding ? index : 0;

  useEffect(() => {
    setIndex(0);
  }, [count, reducedMotion]);

  useEffect(() => {
    if (!sliding) return;
    let timer = 0;
    const stop = () => window.clearInterval(timer);
    const start = () => {
      stop();
      if (document.visibilityState === "hidden") return;
      timer = window.setInterval(() => {
        setIndex((current) => (current >= count ? current : current + 1));
      }, INTERVAL_MS);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") stop();
      else start();
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [count, sliding]);

  useEffect(() => {
    if (!sliding || index < count) return;
    const snap = window.setTimeout(() => {
      setAnimate(false);
      setIndex(0);
    }, SLIDE_MS);
    return () => window.clearTimeout(snap);
  }, [index, count, sliding]);

  useEffect(() => {
    if (animate) return;
    const frame = window.requestAnimationFrame(() => setAnimate(true));
    return () => window.cancelAnimationFrame(frame);
  }, [animate]);

  if (slides.length === 0) return null;

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      data-photo-count={count}
      data-carousel={sliding ? "sliding" : "static"}
    >
      {slides.map((src, slideIndex) => (
        <img
          key={`${src}-${slideIndex}`}
          src={src}
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-cover"
          style={{
            transform: `translateX(${(slideIndex - active) * 100}%)`,
            transition: animate && sliding ? `transform ${SLIDE_MS}ms ease-out` : "none",
          }}
        />
      ))}
    </div>
  );
}
