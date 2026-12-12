import React, { useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Loader2,
  MessageCircle,
  MessagesSquare,
  Send,
  Star,
} from "lucide-react";
import {
  getEventFeedbacks,
  submitEventFeedback,
  getSurveyEvents,
  parseAttendanceError,
} from "../../../api/eventService"; // adjust the path to match your folder
import "./EventFeedback.css";

/* ==========================================================================
   EVENT FEEDBACK  (public)   route: /eventfeedback?nID=5
   Tab 1  Give Feedback  - name, email, star rating, comments (reviewed first)
   Tab 2  View Feedback  - only feedback approved by the organizer

   API:  POST {BaseUrl}/home/event-feedback
         GET  {BaseUrl}/home/event-feedback/{eventId}   (approved only)
   ========================================================================== */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^[6-9]\d{9}$/;
const MAX = 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const EMPTY_FORM = { name: "", email: "", mobile: "", rating: 0, feedback: "" };

const fmtDate = (v) => {
  const d = new Date(v);
  if (!v || Number.isNaN(d.getTime())) return "";
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export default function EventFeedback() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const eventId = params.get("nID") || params.get("eventId") || "";
  const validEvent = !!eventId && Number(eventId) > 0;

  const [eventTitle, setEventTitle] = useState(location.state?.eventTitle || "");
  const [tab, setTab] = useState("give"); // give | view

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [sent, setSent] = useState(false);

  const [list, setList] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState("");

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // title is display only - load it when the page was opened directly
  useEffect(() => {
    if (eventTitle || !validEvent) return;
    let off = false;
    getSurveyEvents()
      .then((rows) => {
        const hit = rows.find((e) => String(e?.eventId ?? e?.id) === String(eventId));
        const t = hit?.eventName ?? hit?.title ?? hit?.eventTitle;
        if (!off && t) setEventTitle(t);
      })
      .catch(() => {});
    return () => { off = true; };
  }, [eventId, eventTitle, validEvent]);

  const loadList = useCallback(async () => {
    if (!validEvent) return;
    setLoadingList(true);
    setListError("");
    try {
      setList(await getEventFeedbacks(eventId));
    } catch (err) {
      setList([]);
      // a 404 just means nothing is published yet
      if (err?.response?.status !== 404) setListError(parseAttendanceError(err).message);
    } finally {
      setLoadingList(false);
    }
  }, [eventId, validEvent]);

  // load once on open so the count badge is right
  useEffect(() => { loadList(); }, [loadList]);

  const setField = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
    setSubmitError("");
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (form.name.trim().length < 2) e.name = "Enter your name.";
    if (!EMAIL_RE.test(form.email.trim())) e.email = "Enter a valid email address.";
    if (form.mobile && !MOBILE_RE.test(form.mobile)) e.mobile = "Enter a valid 10-digit mobile number.";
    if (!form.rating) e.rating = "Please select a rating.";
    if (form.feedback.trim().length < 5) e.feedback = "Please write your feedback.";
    setErrors(e);
    if (Object.keys(e).length) return;

    setSubmitting(true);
    setSubmitError("");
    try {
      await submitEventFeedback({
        eventId,
        participantName: form.name,
        email: form.email,
        mobile: form.mobile,
        rating: form.rating,
        comments: form.feedback,
      });
      setSent(true);
      setForm(EMPTY_FORM);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSubmitError(parseAttendanceError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const switchTab = (t) => {
    setTab(t);
    if (t === "give") setSent(false);
    if (t === "view") loadList();
  };

  return (
    <section className="evf-page">
      <div className="evf-wrap">
        <header className="evf-heading">
          <span className="evf-eyebrow">Feedback</span>
          <h1>Event Feedback</h1>
          {eventTitle && <h2>{eventTitle}</h2>}
          <p>Share your experience or read feedback from other participants.</p>
          <span className="evf-line" />
        </header>

        <div className="evf-bar">
          <div className="evf-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "give"}
              className={`evf-tab ${tab === "give" ? "on" : ""}`} onClick={() => switchTab("give")}>
              <MessageCircle size={15} /> Give Feedback
            </button>
            <button type="button" role="tab" aria-selected={tab === "view"}
              className={`evf-tab ${tab === "view" ? "on" : ""}`} onClick={() => switchTab("view")}>
              <Eye size={15} /> View Feedback <span className="evf-count">{list.length}</span>
            </button>
          </div>

          <button type="button" className="evf-back" onClick={() => navigate(-1)}>
            <ArrowLeft size={15} /> Back to Event
          </button>
        </div>

        <div className="evf-card">
          {!validEvent && (
            <div className="evf-empty">
              <AlertCircle size={40} />
              <p>Feedback link is not valid. Please open it from the event page.</p>
            </div>
          )}

          {/* ===== GIVE ===== */}
          {validEvent && tab === "give" && (
            sent ? (
              <div className="evf-done">
                <span className="evf-done-ico"><CheckCircle2 size={44} /></span>
                <h3>Thank you for your feedback!</h3>
                <p>It will appear here once the organizer approves it.</p>
                <div className="evf-done-actions">
                  <button type="button" className="evf-btn" onClick={() => setSent(false)}>Write another</button>
                  <button type="button" className="evf-btn ghost" onClick={() => switchTab("view")}>View Feedback</button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <h3 className="evf-title">Give Feedback</h3>
                <p className="evf-note">
                  Your feedback is reviewed by the event organizer before it appears publicly.
                  Your email and mobile number will never be displayed.
                </p>

                <div className="evf-grid">
                  <div className={`evf-field ${errors.name ? "err" : ""}`}>
                    <label htmlFor="evf-name">Name <em>*</em></label>
                    <input id="evf-name" type="text" maxLength={100} autoComplete="name" placeholder="Your name"
                      value={form.name} onChange={(e) => setField("name", e.target.value)} />
                    {errors.name && <small>{errors.name}</small>}
                  </div>

                  <div className={`evf-field ${errors.email ? "err" : ""}`}>
                    <label htmlFor="evf-email">Email ID <em>*</em></label>
                    <input id="evf-email" type="email" maxLength={150} autoComplete="email" placeholder="you@example.com"
                      value={form.email} onChange={(e) => setField("email", e.target.value)} />
                    {errors.email && <small>{errors.email}</small>}
                  </div>

                  <div className={`evf-field evf-span ${errors.mobile ? "err" : ""}`}>
                    <label htmlFor="evf-mobile">Mobile Number <span>(Optional)</span></label>
                    <input id="evf-mobile" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national"
                      placeholder="Mobile number" value={form.mobile}
                      onChange={(e) => setField("mobile", e.target.value.replace(/\D/g, ""))} />
                    {errors.mobile && <small>{errors.mobile}</small>}
                  </div>

                  <div className={`evf-field evf-span ${errors.rating ? "err" : ""}`}>
                    <label id="evf-rating-label">Rating <em>*</em></label>
                    <div className="evf-rate" role="radiogroup" aria-labelledby="evf-rating-label">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={form.rating === n}
                          aria-label={`${n} star${n > 1 ? "s" : ""}`}
                          className={`evf-rate-btn ${n <= form.rating ? "on" : ""}`}
                          onClick={() => setField("rating", n)}
                        >
                          <Star size={26} />
                        </button>
                      ))}
                    </div>
                    {errors.rating && <small>{errors.rating}</small>}
                  </div>

                  <div className={`evf-field evf-span ${errors.feedback ? "err" : ""}`}>
                    <label htmlFor="evf-text">Feedback <em>*</em></label>
                    <textarea id="evf-text" rows={5} maxLength={MAX} placeholder="Tell us about your experience…"
                      value={form.feedback} onChange={(e) => setField("feedback", e.target.value)} />
                    <div className="evf-meta">
                      {errors.feedback ? <small>{errors.feedback}</small> : <span />}
                      <span className="evf-chars">{form.feedback.length}/{MAX} Characters</span>
                    </div>
                  </div>
                </div>

                {submitError && (
                  <div className="evf-alert" role="alert"><AlertCircle size={16} /> {submitError}</div>
                )}

                <button type="submit" className="evf-btn" disabled={submitting}>
                  {submitting
                    ? (<><Loader2 size={16} className="spin" /> Sending…</>)
                    : (<><Send size={15} /> Submit Feedback</>)}
                </button>
              </form>
            )
          )}

          {/* ===== VIEW ===== */}
          {validEvent && tab === "view" && (
            <div>
              <h3 className="evf-title">What Participants Say</h3>
              <p className="evf-note">Only feedback approved by the organizer is displayed here.</p>

              {loadingList ? (
                <div className="evf-empty"><Loader2 size={30} className="spin" /><p>Loading feedback…</p></div>
              ) : listError ? (
                <div className="evf-alert" role="alert"><AlertCircle size={16} /> {listError}</div>
              ) : list.length === 0 ? (
                <div className="evf-empty">
                  <MessagesSquare size={42} />
                  <p>No feedback has been published for this event yet.</p>
                </div>
              ) : (
                <ul className="evf-list">
                  {list.map((f, i) => {
                    const name = f.participantName || "Participant";
                    const r = Number(f.rating) || 0;
                    return (
                      <li key={f.feedbackId ?? i} className="evf-item">
                        <span className="evf-avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
                        <div className="evf-item-body">
                          <div className="evf-item-top">
                            <b>{name}</b>
                            <time>{fmtDate(f.createdAt)}</time>
                          </div>
                          {r > 0 && (
                            <span className="evf-stars" title={`${r} / 5`}>
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star key={n} size={14} className={n <= r ? "on" : ""} />
                              ))}
                            </span>
                          )}
                          <p>{f.comments ?? f.feedback}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
