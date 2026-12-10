import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { gsap } from "gsap";

/** New transparent red ConsultTime emblem; never shown in the middle of the hero. */
export default function Brand({ light = false }) {
  const { pathname } = useLocation();
  const brandRef = useRef(null);

  // Site-wide entrance, including sign-in, sign-up and portal pages.
  // Animates the EXISTING page node: no wrapper that changes grids or navigation.
  useEffect(() => {
    if (!brandRef.current?.closest(".ct-header")) return undefined;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduce) return undefined;
    let tween;
    const raf = window.requestAnimationFrame(() => {
      const page = document.querySelector(".site-main > *");
      if (page) {
        tween = gsap.fromTo(
          page,
          { autoAlpha: 0, y: 20 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.82,
            delay: 0.08,
            ease: "power3.out",
            clearProps: "opacity,visibility,transform",
            overwrite: true,
          },
        );
      }
    });
    return () => {
      window.cancelAnimationFrame(raf);
      tween?.kill();
    };
  }, [pathname]);

  return (
    <Link
      ref={brandRef}
      className={`ct-brand ct-brand-new${light ? " ct-brand-light" : ""}`}
      to="/"
      aria-label="ConsultTime home"
    >
      <span className="ct-brand-symbol ct-new-logo-entrance" aria-hidden="true">
        <img
          className="ct-new-logo-spin"
          src="/assets/consulttime-logo-transparent.png"
          alt=""
        />
      </span>
      <span className="ct-brand-text">
        <strong>
          Consult<span>Time</span>
        </strong>
      </span>
    </Link>
  );
}
