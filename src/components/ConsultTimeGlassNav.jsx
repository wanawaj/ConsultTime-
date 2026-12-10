import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import "../styles/consulttime-orange-theme.css";
import "../styles/consulttime-public-pages.css";

/** Public navigation only. Existing /login, /portal, and protected routes are unchanged. */
export default function ConsultTimeGlassNav() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [indicator, setIndicator] = useState({
    left: 0,
    width: 0,
    visible: false,
  });
  const linksRef = useRef(null);
  const isHome = pathname === "/";
  const destination = user ? "/portal" : "/login";
  const cta = user ? "Go to dashboard" : "Sign in";

  useEffect(() => setMenuOpen(false), [pathname]);

  // A single glass highlight glides under whichever link is hovered and
  // settles on the current route. It stays keyboard accessible.
  const positionIndicator = (link) => {
    const host = linksRef.current;
    if (!host || !link) return;
    const parent = host.getBoundingClientRect();
    const child = link.getBoundingClientRect();
    setIndicator({
      left: child.left - parent.left,
      width: child.width,
      visible: true,
    });
  };
  const restoreIndicator = () => {
    positionIndicator(linksRef.current?.querySelector('[aria-current="page"]'));
  };
  useEffect(() => {
    const frame = requestAnimationFrame(() => restoreIndicator());
    window.addEventListener("resize", restoreIndicator);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", restoreIndicator);
    };
  }, [pathname, menuOpen]);

  // Public-page transition. The dashboard shell and business logic are not touched.
  useEffect(() => {
    if (isHome) return;
    const target = document.querySelector(".ct-public-landing .site-main");
    if (!target) return;
    target.classList.remove("ctg-public-route-enter");
    void target.offsetWidth;
    target.classList.add("ctg-public-route-enter");
    const timer = window.setTimeout(
      () => target.classList.remove("ctg-public-route-enter"),
      720,
    );
    return () => {
      clearTimeout(timer);
      target.classList.remove("ctg-public-route-enter");
    };
  }, [pathname, isHome]);

  // Give the existing About Us and Features pages the same public design
  // system without replacing any of their forms, filters, links or content.
  useEffect(() => {
    const shell = document.querySelector(".site-shell.ct-public-landing");
    if (!shell) return;
    shell.classList.toggle("ctg-about-route", pathname === "/about");
    shell.classList.toggle("ctg-features-route", pathname === "/features");
    const main = shell.querySelector(".site-main");
    if (!main || isHome) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const targets = Array.from(
      main.querySelectorAll(
        "section, article, .feature-card, .features-card, .about-card, .feature-item, .about-section, .features-section",
      ),
    )
      .filter((node, index, items) => items.indexOf(node) === index)
      .slice(0, 36);
    if (reduce || !("IntersectionObserver" in window)) {
      targets.forEach((node) => node.classList.add("ctg-editorial-visible"));
      return () => {
        shell.classList.remove("ctg-about-route", "ctg-features-route");
      };
    }
    targets.forEach((node) => node.classList.add("ctg-editorial-enter"));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("ctg-editorial-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: "0px 0px -35px 0px" },
    );
    targets.forEach((node) => observer.observe(node));
    return () => {
      observer.disconnect();
      targets.forEach((node) =>
        node.classList.remove("ctg-editorial-enter", "ctg-editorial-visible"),
      );
      shell.classList.remove("ctg-about-route", "ctg-features-route");
    };
  }, [pathname, isHome]);

  // Decorative cursor: follows the pointer with smoothing but does not
  // replace the system cursor or block clicks, selections, inputs, or focus.
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduce.matches) return;
    const halo = document.createElement("div");
    halo.className = "ctg-cursor-halo";
    halo.setAttribute("aria-hidden", "true");
    document.body.appendChild(halo);
    let x = -120,
      y = -120,
      targetX = -120,
      targetY = -120;
    let active = false;
    let frameId = 0;
    const move = (ev) => {
      targetX = ev.clientX;
      targetY = ev.clientY;
      if (!active) {
        x = targetX;
        y = targetY;
        active = true;
        halo.classList.add("ctg-cursor-visible");
      }
      halo.classList.toggle(
        "ctg-cursor-interactive",
        !!ev.target.closest('a, button, [tabindex="0"], .ctg-feature-tile'),
      );
    };
    const leave = () => {
      active = false;
      halo.classList.remove("ctg-cursor-visible");
    };
    const tick = () => {
      x += (targetX - x) * 0.2;
      y += (targetY - y) * 0.2;
      halo.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%,-50%)`;
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
      halo.remove();
    };
  }, []);

  return (
    <header className={`ctg-topbar${isHome ? "" : " ctg-topbar--inner"}`}>
      <nav className="ctg-nav" aria-label="Main navigation">
        <Link className="ctg-brand" to="/" aria-label="ConsultTime home">
          <span className="ctg-brandmark-v7" aria-hidden="true">
            <img src="/consulttime-orange/consulttime-red-logo.png" alt="" />
          </span>
          <span className="ctg-brand-name">
            Consult<span className="ctg-brand-orange">Time</span>
          </span>
        </Link>
        <button
          className="ctg-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="ctg-public-nav-links"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
        <div
          className={`ctg-nav-links${menuOpen ? " ctg-nav-open" : ""}`}
          id="ctg-public-nav-links"
          ref={linksRef}
          onMouseLeave={restoreIndicator}
        >
          <span
            className={`ctg-nav-glider${indicator.visible ? " ctg-nav-glider-visible" : ""}`}
            style={{ left: indicator.left, width: indicator.width }}
            aria-hidden="true"
          />
          <NavLink
            to="/"
            end
            onMouseEnter={(event) => positionIndicator(event.currentTarget)}
            onFocus={(event) => positionIndicator(event.currentTarget)}
            onClick={() => setMenuOpen(false)}
          >
            Home
          </NavLink>
          <NavLink
            to="/about"
            onMouseEnter={(event) => positionIndicator(event.currentTarget)}
            onFocus={(event) => positionIndicator(event.currentTarget)}
            onClick={() => setMenuOpen(false)}
          >
            About Us
          </NavLink>
          <NavLink
            to="/features"
            onMouseEnter={(event) => positionIndicator(event.currentTarget)}
            onFocus={(event) => positionIndicator(event.currentTarget)}
            onClick={() => setMenuOpen(false)}
          >
            Features
          </NavLink>
          <Link
            className="ctg-menu-login"
            to={destination}
            onClick={() => setMenuOpen(false)}
          >
            {cta}
          </Link>
        </div>
        <Link className="ctg-nav-cta" to={destination}>
          {cta}
          <span aria-hidden="true">↗</span>
        </Link>
      </nav>
    </header>
  );
}
