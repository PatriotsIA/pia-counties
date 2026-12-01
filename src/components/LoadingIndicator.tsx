import { useEffect, useState } from "react";
import inlineAnimation from "../assets/loading/patriot-inline.webp";
import animation from "../assets/loading/patriot-full.webp";
import poster from "../assets/loading/patriot-still.webp";
import patriotAnimationUrl from "../../PatriotAnimation.gif";

type LoadingIndicatorProps = {
  label?: string;
  inline?: boolean;
};

export function LoadingIndicator({ label = "Loading", inline = false }: LoadingIndicatorProps) {
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setAnimate(true), 400);
    return () => window.clearTimeout(timer);
  }, []);

  const motionImage = inline ? inlineAnimation : animation;
  return (
    <span
      className={`loading-indicator${inline ? " loading-indicator-inline" : ""}`}
      role="status"
      aria-live="polite"
    >
      <picture>
        <source media="(prefers-reduced-motion: reduce)" type="image/webp" srcSet={poster} />
        <source type="image/webp" srcSet={animate ? motionImage : poster} />
        <img src={patriotAnimationUrl} width={250} height={350} loading={inline ? "eager" : "lazy"} alt="" aria-hidden="true" />
      </picture>
      <span className="sr-only">{label}</span>
    </span>
  );
}
