import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon.jsx";
import DotGrid from "./DotGrid.jsx";
import AnimatedContent from "./AnimatedContent.jsx";
import FoldText from "./FoldText.jsx";

/** Decorative previews: illustrations only, never live consultation data. */
function HeroIllustrations() {
  return (
    <div className="ct-editorial-decor" aria-hidden="true">
      <AnimatedContent
        className="ct-visual-wrap ct-visual-note-wrap"
        direction="horizontal"
        reverse
        distance={52}
        duration={0.85}
        delay={0.95}
        trigger="mount"
      >
        <div className="ct-visual ct-visual-note">
          <div className="ct-paper-back" />
          <div className="ct-note-paper">
            <span className="ct-note-pin" />
            <span className="ct-note-writing">
              Keep track of
              <br />
              every important
              <br />
              consultation.
            </span>
          </div>
          <span className="ct-note-tile">
            <Icon name="check" size={31} strokeWidth={3} />
          </span>
        </div>
      </AnimatedContent>

      <AnimatedContent
        className="ct-visual-wrap ct-visual-reminder-wrap"
        direction="horizontal"
        distance={52}
        duration={0.85}
        delay={1.12}
        trigger="mount"
      >
        <div className="ct-visual ct-visual-reminder">
          <div className="ct-reminder-paper-back" />
          <div className="ct-reminder-paper">
            <div className="ct-reminder-header">
              <b>Reminders</b>
              <span>01 / 03</span>
            </div>
            <div className="ct-reminder-detail">
              <small>UP NEXT</small>
              <strong>Faculty consultation</strong>
              <span>
                <Icon name="calendar" size={15} /> 1:00 – 1:30 PM
              </span>
            </div>
          </div>
          <div className="ct-clock-tile">
            <Icon name="clock" size={42} strokeWidth={1.4} />
          </div>
        </div>
      </AnimatedContent>

      <AnimatedContent
        className="ct-visual-wrap ct-visual-tasks-wrap"
        direction="horizontal"
        reverse
        distance={46}
        duration={0.85}
        delay={1.32}
        trigger="mount"
      >
        <div className="ct-visual ct-visual-tasks">
          <div className="ct-folder-tab" />
          <h3>Today’s consultations</h3>
          <div className="ct-preview-row">
            <span className="ct-preview-symbol ct-preview-pink">
              <Icon name="calendar" size={15} />
            </span>
            <div className="ct-preview-info">
              <strong>Schedule a meeting</strong>
              <small>Choose an available slot</small>
              <span className="ct-progress-track">
                <i style={{ width: "72%" }} />
              </span>
            </div>
          </div>
          <div className="ct-preview-row">
            <span className="ct-preview-symbol ct-preview-blue">
              <Icon name="check-circle" size={15} />
            </span>
            <div className="ct-preview-info">
              <strong>Request submitted</strong>
              <small>Stay updated on status</small>
              <span className="ct-progress-track">
                <i style={{ width: "42%" }} />
              </span>
            </div>
          </div>
        </div>
      </AnimatedContent>

      <AnimatedContent
        className="ct-visual-wrap ct-visual-tools-wrap"
        direction="horizontal"
        distance={46}
        duration={0.85}
        delay={1.5}
        trigger="mount"
      >
        <div className="ct-visual ct-visual-tools">
          <div className="ct-folder-tab" />
          <h3>One connected place</h3>
          <div className="ct-tool-tiles">
            <div className="ct-tool-tile ct-tool-calendar">
              <Icon name="calendar" size={31} />
              <small>Schedule</small>
            </div>
            <div className="ct-tool-tile ct-tool-message">
              <Icon name="message-square" size={31} />
              <small>Message</small>
            </div>
            <div className="ct-tool-tile ct-tool-bell">
              <Icon name="bell" size={31} />
              <small>Updates</small>
            </div>
          </div>
        </div>
      </AnimatedContent>
    </div>
  );
}

/** Shared hero — retains exact page copy, destinations and other page variants. */
export default function LandingHero({
  eyebrow,
  title,
  accent,
  subtitle,
  description,
  primary = { label: "Get Started", to: "/signup" },
  secondary = { label: "Explore Features", to: "/features" },
  badges = [],
  id,
  variant = "home",
}) {
  const isHome = variant === "home";
  // Respect operating-system motion settings, including changes while open.
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(query.matches);
    sync();
    query.addEventListener?.("change", sync);
    return () => query.removeEventListener?.("change", sync);
  }, []);
  return (
    <section
      className={`ct-landing-stage ct-landing-${variant} ct-new-hero`}
      aria-labelledby={id}
    >
      <div className="ct-new-dotgrid" aria-hidden="true">
        <DotGrid
          baseColor="#21304D"
          activeColor="#9A111F"
          shape="circle"
          dotSize={3}
          gap={18}
          proximity={140}
          strength={0.5}
          bounce={0.3}
          tension={0.4}
          returnDuration={1.4}
          shockRadius={320}
          shockStrength={2.2}
          swell={0.4}
          stretch={0.2}
          glow={0.25}
          fade={0.5}
          opacity={0.32}
          intro={!reduceMotion}
          paused={reduceMotion}
        />
      </div>

      <AnimatedContent
        className="ct-landing-content ct-new-hero-copy"
        direction="vertical"
        distance={30}
        duration={0.9}
        delay={0.38}
        trigger="mount"
      >
        <span className="ct-landing-eyebrow">{eyebrow}</span>
        <h1 id={id}>
          <FoldText
            text={title}
            className="ct-fold-headline"
            foldStyle="blinds"
            splitBy="char"
            hinge="top"
            trigger="mount"
            delay={0.42}
            duration={0.78}
            stagger={0.024}
            foldAngle={87}
            perspective={650}
            creaseShading={0.34}
            ease="expo.out"
            fontSize="inherit"
            fontWeight="inherit"
            color="inherit"
            hoverRefold
            refoldRadius={135}
            refoldAngle={18}
          />
          {accent ? (
            <span className="ct-landing-accent">
              <FoldText
                text={accent}
                className="ct-fold-headline ct-fold-accent"
                foldStyle="paper"
                splitBy="word"
                hinge="top"
                trigger="mount"
                delay={1.05}
                duration={0.85}
                stagger={0.09}
                foldAngle={86}
                perspective={700}
                creaseShading={0.28}
                ease="expo.out"
                fontSize="inherit"
                fontWeight="inherit"
                color="inherit"
                hoverRefold
                refoldRadius={145}
                refoldAngle={15}
              />
            </span>
          ) : null}
        </h1>
        {subtitle ? (
          <strong className="ct-landing-subtitle">{subtitle}</strong>
        ) : null}
        <p className="ct-landing-description">{description}</p>
        <div className="ct-landing-actions">
          <Link to={primary.to} className="ct-btn ct-btn-primary">
            {primary.label} <Icon name="arrow-up-right" size={17} />
          </Link>
          <Link to={secondary.to} className="ct-btn ct-btn-outline">
            {secondary.label} <Icon name="chevron-right" size={17} />
          </Link>
        </div>
      </AnimatedContent>

      {isHome ? <HeroIllustrations /> : null}

      <AnimatedContent
        className="ct-landing-trust"
        direction="vertical"
        distance={18}
        duration={0.8}
        delay={1.65}
        trigger="mount"
      >
        <span className="ct-landing-trust-caption">
          Made for better campus connections
        </span>
        <div
          className="ct-landing-trust-roles"
          aria-label="For students, faculty, and administrators"
        >
          <span>
            <Icon name="graduation" size={18} /> Students
          </span>
          <span>
            <Icon name="users" size={18} /> Faculty
          </span>
          <span>
            <Icon name="shield" size={18} /> Administrators
          </span>
        </div>
      </AnimatedContent>
    </section>
  );
}
