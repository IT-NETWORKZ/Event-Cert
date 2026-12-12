import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, CalendarDays, CheckCircle2, Eye, EyeOff, Loader2, Mail, MessageSquareText, Phone, Search, Star } from "lucide-react";
import { getEvents } from "../../../api/adminService.js";
import {
  getAdminEventFeedback,
  setAdminFeedbackApproval,
  parseAttendanceError,
} from "../../../api/eventService.js"; // adjust the path to match your folder
import "./AdminEventFeedback.css";

/* ==========================================================================
   ADMIN - EVENT FEEDBACK MANAGEMENT
   Route:  /admin/event-feedback      (opened from the feedback icon on Add Event)
   Approve = shown publicly, Hide = removed from the public page.

   API (admin JWT added by axiosClient):
     GET   /admin/events/{eventId}/feedback
     PATCH /admin/events/{eventId}/feedback/{feedbackId}/approval  { isApproved }
   The API has only isApproved (true/false), so there are two states:
   Public (approved) and Not public (pending or hidden).
   ========================================================================== */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const fmtDateTime = (iso) => {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const h = d.getHours();
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()} ${pad(h % 12 === 0 ? 12 : h % 12)}:${pad(d.getMinutes())} ${h >= 12 ? "PM" : "AM"}`;
};

const statusOf = (f) => (f.isApproved ? "approved" : "hidden");
const STATUS_TEXT = { approved: "Public", hidden: "Not public" };

const AdminEventFeedback = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [events, setEvents] = useState([]);
  const [eventsReady, setEventsReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });

  // event list for the filter + event names
  useEffect(() => {
    let cancelled = false;
    getEvents()
      .then((res) => {
        if (cancelled) return;
        const list = (res?.list || []).map((e) => ({
          id: String(e.id ?? e.eventId ?? ""),
          title: e.eventTitle ?? e.title ?? `Event #${e.id ?? e.eventId}`,
        }));
        setEvents(list.filter((e) => e.id));
      })
      .catch(() => {})
      .finally(() => !cancelled && setEventsReady(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // load feedback for the selected event, or for every event when "All Events"
  const loadFeedback = useCallback(async () => {
    if (!eventsReady) return;
    const targets =
      eventFilter === "all" ? events : [{ id: eventFilter, title: events.find((e) => e.id === eventFilter)?.title }];

    setLoading(true);
    setLoadError("");
    const results = await Promise.allSettled(targets.map((t) => getAdminEventFeedback(t.id)));

    const all = [];
    let failed = 0;
    let firstErr = "";
    results.forEach((r, i) => {
      const t = targets[i];
      if (r.status === "fulfilled") {
        r.value.feedback.forEach((f) =>
          all.push({ ...f, eventId: t.id, eventTitle: r.value.eventTitle || t.title || `Event #${t.id}` })
        );
      } else if (r.reason?.response?.status !== 404) {
        failed += 1; // 404 = no feedback for that event yet
        if (!firstErr) firstErr = parseAttendanceError(r.reason).message;
      }
    });

    all.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0) || b.feedbackId - a.feedbackId);
    setItems(all);
    if (failed) setLoadError(failed === targets.length ? firstErr : `Could not load feedback for ${failed} event(s).`);
    setLoading(false);
  }, [eventsReady, eventFilter, events]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const counts = useMemo(() => {
    const c = { total: items.length, approved: 0, hidden: 0 };
    items.forEach((f) => { c[statusOf(f)] += 1; });
    return c;
  }, [items]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(
      (f) =>
        (statusFilter === "all" || statusOf(f) === statusFilter) &&
        (!q || [f.participantName, f.email, f.mobile, f.comments, f.feedback].some((v) => String(v || "").toLowerCase().includes(q)))
    );
  }, [items, statusFilter, query]);

  const changeStatus = async (f, approve) => {
    const key = `${f.eventId}-${f.feedbackId}`;
    setBusyId(key);
    try {
      await setAdminFeedbackApproval({ eventId: f.eventId, feedbackId: f.feedbackId, isApproved: approve });
      setItems((prev) =>
        prev.map((x) => (x.eventId === f.eventId && x.feedbackId === f.feedbackId ? { ...x, isApproved: approve } : x))
      );
      setMessage({
        type: "ok",
        text: approve ? "Feedback approved and now shown publicly." : "Feedback hidden from the public.",
      });
    } catch (err) {
      setMessage({ type: "err", text: parseAttendanceError(err).message });
    } finally {
      setBusyId("");
      setTimeout(() => setMessage({ type: "", text: "" }), 3500);
    }
  };

  const tabs = [
    ["all", "All", counts.total],
    ["approved", "Public", counts.approved],
    ["hidden", "Not public", counts.hidden],
  ];

  return (
    <div>
      <div className="afb-container">
        <h2 className="afb-title">Event Feedback Management</h2>

        <button type="button" className="afb-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> Back
        </button>

        <p className="afb-sub">
          Review feedback submitted for events. Approve feedback to display it publicly or hide it from the public.
        </p>

        {message.text && (
          <div className={`afb-alert ${message.type === "ok" ? "afb-alert-ok" : "afb-alert-err"}`} role="status">
            {message.type === "ok" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{message.text}</span>
          </div>
        )}

        {loadError && (
          <div className="afb-alert afb-alert-err" role="alert">
            <AlertCircle size={18} />
            <span>{loadError}</span>
          </div>
        )}

        {/* statistics */}
        <div className="afb-stats">
          <div className="afb-stat">
            <span className="afb-stat-icon"><MessageSquareText size={20} /></span>
            <div><strong>{counts.total}</strong><small>Total</small></div>
          </div>
          <div className="afb-stat approved">
            <span className="afb-stat-icon"><Eye size={20} /></span>
            <div><strong>{counts.approved}</strong><small>Public</small></div>
          </div>
          <div className="afb-stat hidden">
            <span className="afb-stat-icon"><EyeOff size={20} /></span>
            <div><strong>{counts.hidden}</strong><small>Not public</small></div>
          </div>
        </div>

        {/* filters */}
        <div className="afb-filters">
          <div className="afb-filter">
            <label htmlFor="afb-event">Filter by Event</label>
            <select id="afb-event" className="afb-select" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
              <option value="all">All Events</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>{e.title}</option>
              ))}
            </select>
          </div>

          <div className="afb-tabs" role="tablist">
            {tabs.map(([key, label, n]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={statusFilter === key}
                className={`afb-tab${statusFilter === key ? " active" : ""}`}
                onClick={() => setStatusFilter(key)}
              >
                {label} <span>{n}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="afb-table">
        <div className="afb-list-head">
          <h3 className="afb-table-title">Feedback Details</h3>
          <div className="afb-search">
            <Search size={17} />
            <input type="text" placeholder="Search name, email or feedback" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>

        {loading ? (
          <p className="afb-empty"><Loader2 size={18} className="spin" /> Loading feedback…</p>
        ) : rows.length ? (
          <div className="afb-cards">
            {rows.map((f) => {
              const st = statusOf(f);
              const r = Number(f.rating) || 0;
              const key = `${f.eventId}-${f.feedbackId}`;
              const busy = busyId === key;
              const name = f.participantName || "Participant";
              return (
                <article className={`afb-card afb-card-${st}`} key={key}>
                  <div className="afb-card-top">
                    <div className="afb-avatar">{name.trim().charAt(0).toUpperCase()}</div>
                    <div className="afb-who">
                      <strong>{name}</strong>
                      <span className="afb-event-pill">{f.eventTitle}</span>
                    </div>
                    <span className={`afb-status afb-${st}`}>{STATUS_TEXT[st]}</span>
                  </div>

                  <div className="afb-meta">
                    {r > 0 && (
                      <span className="afb-stars" title={`${r} / 5`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} size={15} className={n <= r ? "afb-star on" : "afb-star"} />
                        ))}
                      </span>
                    )}
                    {f.createdAt && <span><CalendarDays size={14} /> {fmtDateTime(f.createdAt)}</span>}
                  </div>

                  <p className="afb-text">{f.comments ?? f.feedback}</p>

                  {(f.email || f.mobile) && (
                    <div className="afb-contact">
                      {f.email && <span><Mail size={14} /> {f.email}</span>}
                      {f.mobile && <span><Phone size={14} /> {f.mobile}</span>}
                    </div>
                  )}

                  <div className="afb-actions">
                    <button type="button" className="afb-btn afb-approve" disabled={busy || st === "approved"} onClick={() => changeStatus(f, true)}>
                      {busy ? <Loader2 size={15} className="spin" /> : <Eye size={15} />} Approve / Show Publicly
                    </button>
                    <button type="button" className="afb-btn afb-hide" disabled={busy || st === "hidden"} onClick={() => changeStatus(f, false)}>
                      <EyeOff size={15} /> Hide
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="afb-empty">No feedback found.</p>
        )}
      </div>
    </div>
  );
};

export default AdminEventFeedback;
