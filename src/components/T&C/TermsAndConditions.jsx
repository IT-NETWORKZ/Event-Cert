import React, { useEffect, useState } from "react";
import "../../css/TermsAndConditions.css";

const SITE = "www.eventcert.com";
const COMPANY = "IIPL";

/* ---------- inline icons (no extra dependency) ---------- */
const Icon = ({ children, size = 22 }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const IconDoc = () => (
  <Icon size={28}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </Icon>
);
const IconServices = () => (
  <Icon>
    <rect x="3" y="4" width="18" height="14" rx="2" />
    <path d="M7 9h10M7 13h6M9 21l3-3 3 3" />
  </Icon>
);
const IconPricing = () => (
  <Icon>
    <path d="M20 12l-8 8-9-9V3h8l9 9z" />
    <circle cx="7.5" cy="7.5" r="1.2" />
  </Icon>
);
const IconUser = () => (
  <Icon>
    <path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6l8-3z" />
    <path d="M8.5 12l2.5 2.5L15.5 10" />
  </Icon>
);
const IconIP = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M14.8 9.2a3.2 3.2 0 1 0 0 5.6" />
  </Icon>
);
const IconRefresh = () => (
  <Icon size={20}>
    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
    <path d="M21 3v5h-5" />
  </Icon>
);
const IconLock = () => (
  <Icon size={20}>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Icon>
);
const IconCheck = () => (
  <Icon size={20}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8 12.5l2.7 2.7L16 9.5" />
  </Icon>
);
const Tick = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
    <circle cx="10" cy="10" r="10" fill="currentColor" opacity="0.14" />
    <path
      d="M5.8 10.4l2.6 2.6 5.8-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ---------- content ---------- */
const HIGHLIGHTS = [
  {
    icon: <IconRefresh />,
    title: "Plans can change",
    text: "Pricing, plans and offers may change without prior notice.",
    tone: "teal",
  },
  {
    icon: <IconLock />,
    title: "Fixed once purchased",
    text: "Your price and validity stay for the selected duration. No extension or refund unless stated.",
    tone: "amber",
  },
  {
    icon: <IconCheck />,
    title: "Use it lawfully",
    text: "Misuse or unauthorized activity can lead to suspension or termination.",
    tone: "teal",
  },
];

const SERVICES = [
  "Certificate creation",
  "Event promotion",
  "Event registration management",
  "Digital invitations",
  "Greeting card generation and distribution",
  "Digital delivery via Email and WhatsApp",
];

const AGREEMENTS = [
  "Provide accurate, complete and up-to-date information for certificates, events, invitations or greeting cards.",
  "Use the platform solely for lawful, ethical and authorized purposes.",
  "Accept all applicable charges related to subscriptions, one-time services, event promotions, digital sharing, printing and delivery.",
  "Comply with the platform’s usage policies, terms and service limitations.",
];

const PROTECTED = [
  "Designs",
  "Layouts",
  "Templates",
  "Logos",
  "Software",
  "Text",
  "Graphics",
  "Invitations",
  "Greeting card formats",
  "Certificates",
];

const SECTIONS = [
  {
    id: "services",
    title: "Services offered",
    icon: <IconServices />,
    tone: "teal",
    body: (
      <>
        <p>
          <a href={`https://${SITE}`} target="_blank" rel="noreferrer">
            {SITE}
          </a>{" "}
          is a digital platform operated by {COMPANY}. It provides:
        </p>
        <ul className="tc-chips">
          {SERVICES.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p>
          Services are offered on a subscription basis or as a one-time
          purchase. Optional print and physical delivery is available at
          applicable charges.
        </p>
      </>
    ),
  },
  {
    id: "pricing",
    title: "Pricing and subscription",
    icon: <IconPricing />,
    tone: "amber",
    body: (
      <>
        <p>
          All pricing, subscription plans, offers, features and service
          durations are subject to change at the sole discretion of {COMPANY}{" "}
          without prior notice.
        </p>
        <div className="tc-callout tc-callout-amber" role="note">
          <strong>Before you subscribe</strong>
          <p>
            Once you subscribe to or purchase a service, the agreed pricing,
            features and validity period apply only for the selected duration.
            They are not extendable or refundable unless explicitly stated.
          </p>
        </div>
      </>
    ),
  },
  {
    id: "agreement",
    title: "User agreement",
    icon: <IconUser />,
    tone: "teal",
    body: (
      <>
        <p>
          By registering on the {SITE.replace("www.", "")} portal and using any
          of its services, you agree to:
        </p>
        <ul className="tc-checks">
          {AGREEMENTS.map((a) => (
            <li key={a}>
              <Tick />
              <span>{a}</span>
            </li>
          ))}
        </ul>
        <div className="tc-callout tc-callout-red" role="note">
          <strong>Misuse</strong>
          <p>
            Any misuse, misrepresentation or unauthorized activity may result
            in suspension or termination of services.
          </p>
        </div>
      </>
    ),
  },
  {
    id: "ip",
    title: "Intellectual property rights",
    icon: <IconIP />,
    tone: "teal",
    body: (
      <>
        <p>
          All platform content is the exclusive intellectual property of{" "}
          {COMPANY}, including:
        </p>
        <ul className="tc-chips tc-chips-outline">
          {PROTECTED.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <div className="tc-callout tc-callout-mint" role="note">
          <strong>Protected material</strong>
          <p>
            Unauthorized copying, reproduction, distribution, modification or
            commercial use of any material is strictly prohibited and may lead
            to legal action.
          </p>
        </div>
      </>
    ),
  },
];

/* ---------- component ---------- */
export default function TermsAndConditions({ onAccept, lastUpdated }) {
  const [active, setActive] = useState(SECTIONS[0].id);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      Boolean
    );
    if (!("IntersectionObserver" in window) || !els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const go = (e, id) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setActive(id);
    }
  };

  return (
    <div className="tc-page">
      <div className="tc-wrap">
        {/* Back Button */}
<div className="tc-back-wrapper">
  <button
    type="button"
    className="tc-back-btn"
    onClick={() => window.history.back()}
  >
    <span>← </span> Back
  </button>
</div>
        {/* ---------- hero ---------- */}
        <header className="tc-hero">
          <span className="tc-hero-icon">
            <IconDoc />
          </span>
          <div className="tc-hero-text">
            {/* <span className="tc-eyebrow">Legal</span> */}
            <h1>Terms &amp; Conditions</h1>
            <p>
              The rules for using {SITE}, operated by {COMPANY}. Please read
              them before you create, register or subscribe.
            </p>
          </div>
          {/* <div className="tc-hero-pill">
            <IconLock />
            <span>{lastUpdated ? `Updated ${lastUpdated}` : "Applies to all users"}</span>
          </div> */}
        </header>

        {/* ---------- at a glance ---------- */}
        <section className="tc-glance" aria-label="Key points">
          {HIGHLIGHTS.map((h) => (
            <article key={h.title} className={`tc-glance-card tone-${h.tone}`}>
              <span className="tc-glance-icon">{h.icon}</span>
              <div>
                <h3>{h.title}</h3>
                <p>{h.text}</p>
              </div>
            </article>
          ))}
        </section>

        <div className="tc-layout">
          {/* ---------- index ---------- */}
          <nav className="tc-index" aria-label="Terms sections">
            <p className="tc-index-title">On this page</p>
            <ul>
              {SECTIONS.map((s, i) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    onClick={(e) => go(e, s.id)}
                    className={active === s.id ? "is-active" : ""}
                    aria-current={active === s.id ? "true" : undefined}
                  >
                    <span className="tc-index-num">{i + 1}</span>
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* ---------- sections ---------- */}
          <main className="tc-main">
            {SECTIONS.map((s, i) => (
              <section key={s.id} id={s.id} className="tc-card">
                <div className="tc-card-head">
                  <span className={`tc-icon tone-${s.tone}`}>{s.icon}</span>
                  <h2>
                    {i + 1}. {s.title}
                  </h2>
                </div>
                <div className="tc-card-body">{s.body}</div>
              </section>
            ))}

            {onAccept && (
              <div className="tc-accept">
                <label className="tc-check">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                  />
                  <span>I have read and agree to these Terms &amp; Conditions</span>
                </label>
                <button type="button" disabled={!agreed} onClick={onAccept}>
                  Accept and continue
                </button>
                {!agreed && (
                  <small>Accept the terms to continue</small>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}