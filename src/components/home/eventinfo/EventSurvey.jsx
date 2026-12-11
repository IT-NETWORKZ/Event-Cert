import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Hash,
  Heart,
  Hourglass,
  Loader2,
  Mail,
  MessagesSquare,
  MinusCircle,
  MoreHorizontal,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  Smile,
  Star,
  User,
  Users,
} from "lucide-react";
import {
  getSurveyEvents,
  submitSurvey,
  parseAttendanceError,
  SURVEY_OPTIONS,
} from "../../../api/eventService"; // adjust the path to match your folder
import "./EventSurvey.css";

/* ==========================================================================
   EVENT SURVEY  (public)   route: /EventSurvey?nID=5
   Step 1 details  ->  Step 2 five questions  ->  Step 3 thank you
   POST /api/home/survey/submit  (no token)
   ========================================================================== */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^[6-9]\d{9}$/;
const RATE_TEXT = ["Tap a star", "Poor", "Fair", "Good", "Very good", "Excellent"];

// icon for each option label (the label itself is what the API stores)
const OPTION_ICON = {
  "Social Media": Hash,
  "Friend / Colleague": Users,
  Email: Mail,
  Other: MoreHorizontal,
  "Too Short": Clock,
  "Just Right": CheckCircle2,
  "Too Long": Hourglass,
  Definitely: Heart,
  Maybe: Smile,
  No: MinusCircle,
};

const STEPS = [
  { n: 1, title: "Your Details", sub: "Tell us who you are" },
  { n: 2, title: "Feedback", sub: "Answer 5 quick questions" },
  { n: 3, title: "Done", sub: "Thank you!" },
];

const newSum = () => {
  const a = 1 + Math.floor(Math.random() * 9);
  const b = 1 + Math.floor(Math.random() * 9);
  return { a, b };
};

/* ---------- small pieces ---------- */
function StarRating({ value, onChange, label }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="evs-rate">
      <div className="evs-stars" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            className={`evs-star ${shown >= n ? "on" : ""}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => onChange(n)}
          >
            <Star size={30} fill={shown >= n ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
      <span className={`evs-rate-tip ${shown ? "set" : ""}`}>{RATE_TEXT[shown]}</span>
    </div>
  );
}

function OptionList({ options, value, onChange, name }) {
  return (
    <div className="evs-opts" role="radiogroup" aria-label={name}>
      {options.map((o) => {
        const Icon = OPTION_ICON[o] || Check;
        const sel = value === o;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={sel}
            className={`evs-opt ${sel ? "sel" : ""}`}
            onClick={() => onChange(o)}
          >
            <span className="evs-opt-ico"><Icon size={15} /></span>
            <span className="evs-opt-txt">{o}</span>
            {sel && <Check size={15} className="evs-opt-tick" />}
          </button>
        );
      })}
    </div>
  );
}

function Field({ id, label, icon: Icon, error, prefix, children }) {
  return (
    <div className={`evs-field ${error ? "err" : ""}`}>
      <label htmlFor={id}>{label} <em>*</em></label>
      <div className="evs-input">
        <Icon size={16} />
        {prefix && <span className="evs-prefix">{prefix}</span>}
        {children}
      </div>
      {error && <small>{error}</small>}
    </div>
  );
}

/* ---------- page ---------- */
export default function EventSurvey() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const eventId = params.get("nID") || params.get("eventId") || "";
  const validEvent = !!eventId && Number(eventId) > 0;

  const [eventTitle, setEventTitle] = useState(location.state?.eventTitle || "");
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ name: "", email: "", mobile: "", captcha: "" });
  const [errors, setErrors] = useState({});
  const [sum, setSum] = useState(newSum);

  const [q, setQ] = useState({ q1: 0, q2: 0, q3: "", q4: "", q5: "" });
  const [showMissing, setShowMissing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // title is display only - load it when the page was opened directly
  useEffect(() => {
    if (eventTitle || !validEvent) return;
    let off = false;
    getSurveyEvents()
      .then((list) => {
        const hit = list.find((e) => String(e?.eventId ?? e?.id) === String(eventId));
        const t = hit?.eventName ?? hit?.title ?? hit?.eventTitle;
        if (!off && t) setEventTitle(t);
      })
      .catch(() => {});
    return () => { off = true; };
  }, [eventId, eventTitle, validEvent]);

  const refreshCaptcha = useCallback(() => {
    setSum(newSum());
    setForm((f) => ({ ...f, captcha: "" }));
  }, []);

  const setField = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const goStep = (n) => {
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleContinue = (ev) => {
    ev.preventDefault();
    const e = {};
    if (form.name.trim().length < 2) e.name = "Enter your full name.";
    if (!EMAIL_RE.test(form.email.trim())) e.email = "Enter a valid email address.";
    if (!MOBILE_RE.test(form.mobile)) e.mobile = "Enter a valid 10-digit mobile number.";
    if (Number(form.captcha) !== sum.a + sum.b) e.captcha = "Wrong answer. Try again.";
    setErrors(e);
    if (e.captcha) refreshCaptcha();
    if (Object.keys(e).length === 0) goStep(2);
  };

  const answered = useMemo(
    () => [q.q1, q.q2, q.q3, q.q4, q.q5].filter(Boolean).length,
    [q]
  );

  const handleSubmit = async () => {
    if (answered < 5) {
      setShowMissing(true);
      document.querySelector(".evs-q.miss")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      await submitSurvey({
        eventId,
        fullName: form.name,
        email: form.email,
        mobile: form.mobile,
        ...q,
      });
      goStep(3);
    } catch (err) {
      setSubmitError(parseAttendanceError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const missing = (k) => showMissing && !q[k];
  const setQv = (k, v) => setQ((s) => ({ ...s, [k]: v }));
  const firstName = form.name.trim().split(" ")[0];

  return (
    <section className="evs-page">
      <div className={`evs-shell step${step}`}>
        {/* ===== SIDE PANEL ===== */}
        <aside className="evs-side">
          {step !== 3 && (
            <button type="button" className="evs-back" onClick={() => navigate(-1)}>
              <ArrowLeft size={15} /> Back to Event
            </button>
          )}

          <div className="evs-brand">
            <span className="evs-brand-ico"><MessagesSquare size={22} /></span>
            <div>
              <small>Your voice matters</small>
              <h1>Event Survey</h1>
            </div>
          </div>

          <div className="evs-for">
            <small>Survey for</small>
            <b>{eventTitle || "this event"}</b>
          </div>

          <ol className="evs-steps" aria-label="Progress">
            {STEPS.map((s) => {
              const state = step === s.n ? "current" : step > s.n ? "done" : "";
              const Icon = s.n === 1 ? User : s.n === 2 ? Star : Check;
              return (
                <li key={s.n} className={state}>
                  <span className="evs-dot">{step > s.n ? <Check size={16} /> : <Icon size={16} />}</span>
                  <span className="evs-step-txt">
                    <b>{s.title}</b>
                    <small>{s.sub}</small>
                  </span>
                </li>
              );
            })}
          </ol>

          <p className="evs-note">
            <ShieldCheck size={16} />
            <span>Takes less than a minute. Your responses are kept confidential.</span>
          </p>
        </aside>

        {/* ===== MAIN PANEL ===== */}
        <main className="evs-main">
          {!validEvent && (
            <div className="evs-state">
              <AlertCircle size={44} />
              <h2>Survey link is not valid</h2>
              <p>Please open the survey from the event page.</p>
              <button type="button" className="evs-btn" onClick={() => navigate(-1)}>
                <ArrowLeft size={16} /> Back to Event
              </button>
            </div>
          )}

          {/* ----- STEP 1 ----- */}
          {validEvent && step === 1 && (
            <form onSubmit={handleContinue} noValidate className="evs-form">
              <header className="evs-head">
                <h2>Let’s get to know you</h2>
                <p>Please share your details before starting the survey.</p>
              </header>

              <div className="evs-grid2">
                <Field id="evs-name" label="Full Name" icon={User} error={errors.name}>
                  <input id="evs-name" type="text" value={form.name} maxLength={100} autoComplete="name"
                    placeholder="Enter your full name" onChange={(e) => setField("name", e.target.value)} />
                </Field>

                <Field id="evs-email" label="Email Address" icon={Mail} error={errors.email}>
                  <input id="evs-email" type="email" value={form.email} maxLength={150} autoComplete="email"
                    placeholder="example@email.com" onChange={(e) => setField("email", e.target.value)} />
                </Field>

                <Field id="evs-mobile" label="Mobile Number" icon={Phone} error={errors.mobile}>
                  <input id="evs-mobile" type="tel" inputMode="numeric" maxLength={10} value={form.mobile}
                    autoComplete="tel-national" placeholder="10-digit mobile number"
                    onChange={(e) => setField("mobile", e.target.value.replace(/\D/g, ""))} />
                </Field>

                <div className={`evs-field ${errors.captcha ? "err" : ""}`}>
                  <label htmlFor="evs-captcha">Security Verification <em>*</em></label>
                  <div className="evs-captcha">
                    <span className="evs-sum" aria-label={`${sum.a} plus ${sum.b}`}>{sum.a} + {sum.b} = ?</span>
                    <input id="evs-captcha" type="text" inputMode="numeric" maxLength={2} value={form.captcha}
                      autoComplete="off" placeholder="Answer"
                      onChange={(e) => setField("captcha", e.target.value.replace(/\D/g, ""))} />
                    <button type="button" className="evs-refresh" onClick={refreshCaptcha}
                      title="New question" aria-label="New security question">
                      <RefreshCw size={16} />
                    </button>
                  </div>
                  {errors.captcha && <small>{errors.captcha}</small>}
                </div>
              </div>

              <p className="evs-privacy">
                <ShieldCheck size={15} />
                Your information will only be used for event feedback purposes.
              </p>

              <div className="evs-actions end">
                <button type="submit" className="evs-btn">
                  Continue to Survey <ArrowRight size={16} />
                </button>
              </div>
            </form>
          )}

          {/* ----- STEP 2 ----- */}
          {validEvent && step === 2 && (
            <div className="evs-form">
              <header className="evs-head row">
                <div>
                  <h2>Share your experience</h2>
                  <p>Your honest feedback makes every event better.</p>
                </div>
                <div className="evs-prog" aria-label={`${answered} of 5 answered`}>
                  <b>{answered} / 5 answered</b>
                  <span><i style={{ width: `${answered * 20}%` }} /></span>
                </div>
              </header>

              <div className="evs-qgrid">
                <div className={`evs-q r3 ${missing("q1") ? "miss" : ""}`}>
                  <h3><span>01</span>How would you rate the overall event?</h3>
                  <StarRating value={q.q1} onChange={(v) => setQv("q1", v)} label="Overall event rating" />
                </div>

                <div className={`evs-q r3 ${missing("q2") ? "miss" : ""}`}>
                  <h3><span>02</span>How was the quality of the content?</h3>
                  <StarRating value={q.q2} onChange={(v) => setQv("q2", v)} label="Content quality rating" />
                </div>

                <div className={`evs-q r2 ${missing("q3") ? "miss" : ""}`}>
                  <h3><span>03</span>How did you hear about this event?</h3>
                  <OptionList name="How did you hear" options={SURVEY_OPTIONS.hearAbout} value={q.q3} onChange={(v) => setQv("q3", v)} />
                </div>

                <div className={`evs-q r2 ${missing("q4") ? "miss" : ""}`}>
                  <h3><span>04</span>Was the event duration suitable?</h3>
                  <OptionList name="Event duration" options={SURVEY_OPTIONS.duration} value={q.q4} onChange={(v) => setQv("q4", v)} />
                </div>

                <div className={`evs-q r2 ${missing("q5") ? "miss" : ""}`}>
                  <h3><span>05</span>Would you attend our future events?</h3>
                  <OptionList name="Future events" options={SURVEY_OPTIONS.future} value={q.q5} onChange={(v) => setQv("q5", v)} />
                </div>
              </div>

              {showMissing && answered < 5 && (
                <div className="evs-alert" role="alert">
                  <AlertCircle size={16} /> Please answer all 5 questions to submit.
                </div>
              )}
              {submitError && (
                <div className="evs-alert" role="alert">
                  <AlertCircle size={16} /> {submitError}
                </div>
              )}

              <div className="evs-actions">
                <button type="button" className="evs-btn ghost" onClick={() => goStep(1)} disabled={submitting}>
                  <ArrowLeft size={16} /> Back
                </button>
                <button type="button" className="evs-btn" onClick={handleSubmit} disabled={submitting}>
                  {submitting
                    ? (<><Loader2 size={16} className="spin" /> Sending…</>)
                    : (<>Submit Feedback <Send size={15} /></>)}
                </button>
              </div>
            </div>
          )}

          {/* ----- STEP 3 ----- */}
          {validEvent && step === 3 && (
            <div className="evs-state ok">
              <span className="evs-ok-ico"><CheckCircle2 size={46} /></span>
              <h2>Thank you, {firstName}!</h2>
              <p>Your feedback has been recorded. We appreciate the time you took to share your experience.</p>
              <button type="button" className="evs-btn" onClick={() => navigate(-1)}>
                <ArrowLeft size={16} /> Back to Event
              </button>
            </div>
          )}
        </main>
      </div>
    </section>
  );
}
