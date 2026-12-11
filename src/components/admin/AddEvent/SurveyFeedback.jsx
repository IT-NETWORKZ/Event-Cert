import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Loader2,
  Megaphone,
  PieChart,
  Search,
  Smile,
  Star,
  Users,
  ListChecks,
  CalendarClock,
  Award,
} from "lucide-react";
import { getEvents } from "../../../api/adminService.js"; // same folder level as AddEvent.jsx
import {
  getAdminSurveyFeedback,
  parseAttendanceError,
  SURVEY_OPTIONS,
} from "../../../api/eventService";
import "./SurveyFeedback.css";

/* ==========================================================================
   ADMIN > EVENT SURVEY FEEDBACK     route: /admin/survey-feedback
   C. GET /admin/survey-feedback            (all events)
   D. GET /admin/events/{id}/survey-feedback (one event)
   Rows are loaded page by page, then search / paging / analytics run in the
   page so the numbers always match what the table shows.
   ========================================================================== */

const PAGE_FETCH = 100; // rows asked per request
const MAX_FETCH_PAGES = 50;

// reads one value from an API row, camelCase or PascalCase
const pick = (obj, ...names) => {
  const lower = {};
  Object.keys(obj || {}).forEach((k) => (lower[k.toLowerCase()] = obj[k]));
  for (const n of names) {
    const v = lower[n.toLowerCase()];
    if (v !== undefined && v !== null) return v;
  }
  return "";
};

const toRow = (r, i) => ({
  id: pick(r, "surveyId", "feedbackId", "id") || `row-${i}`,
  eventId: pick(r, "eventId"),
  eventName: pick(r, "eventName", "eventTitle", "title"),
  fullName: pick(r, "fullName", "name", "participantName"),
  email: pick(r, "email"),
  mobile: pick(r, "mobile", "mobileNo", "phone"),
  q1: Number(pick(r, "q1OverallRating", "q1")) || 0,
  q2: Number(pick(r, "q2ContentRating", "q2")) || 0,
  q3: String(pick(r, "q3HearAboutEvent", "q3")),
  q4: String(pick(r, "q4EventDuration", "q4")),
  q5: String(pick(r, "q5FutureEvents", "q5")),
});

const rowsOf = (d) => {
  if (Array.isArray(d)) return d;
  const x = d?.data ?? d?.items ?? d?.feedbacks ?? d?.feedback ?? d?.surveys ?? d?.records ?? d?.rows ?? [];
  if (Array.isArray(x)) return x;
  return x?.items ?? x?.data ?? x?.records ?? [];
};
const totalOf = (d) => {
  const t = d?.totalRecords ?? d?.totalCount ?? d?.total ?? d?.data?.totalRecords ?? d?.data?.totalCount;
  return Number.isFinite(Number(t)) && t !== undefined && t !== null ? Number(t) : null;
};

const QUESTIONS = [
  { key: "q1", tab: "Q1 · Overall", title: "Q1 - Overall Event Rating", sub: "How participants rated the event overall", type: "rating", icon: Star },
  { key: "q2", tab: "Q2 · Content", title: "Q2 - Content Quality", sub: "How participants rated the quality of the content", type: "rating", icon: Award },
  { key: "q3", tab: "Q3 · Source", title: "Q3 - How They Heard", sub: "Where participants first heard about the event", type: "choice", options: SURVEY_OPTIONS.hearAbout, icon: Megaphone },
  { key: "q4", tab: "Q4 · Duration", title: "Q4 - Event Duration", sub: "Whether the event duration was suitable", type: "choice", options: SURVEY_OPTIONS.duration, icon: Clock },
  { key: "q5", tab: "Q5 · Future", title: "Q5 - Future Events", sub: "Would participants attend future events", type: "choice", options: SURVEY_OPTIONS.future, icon: CalendarClock },
];

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);
const avg = (rows, k) => {
  const v = rows.map((r) => r[k]).filter((n) => n > 0);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const f1 = (n) => (n === null ? "-" : (Math.round(n * 10) / 10).toString());

// [{label, count}] for one question
const buckets = (q, rows) => {
  if (q.type === "rating") {
    return [1, 2, 3, 4, 5].map((n) => ({
      label: `${n} Star${n > 1 ? "s" : ""}`,
      short: `${n} Star${n > 1 ? "s" : ""}`,
      count: rows.filter((r) => r[q.key] === n).length,
    }));
  }
  const list = q.options.map((o) => ({ label: o, count: 0 }));
  rows.forEach((r) => {
    const v = (r[q.key] || "").trim();
    if (!v) return;
    const hit = list.find((b) => b.label.toLowerCase() === v.toLowerCase());
    if (hit) hit.count += 1;
    else list.push({ label: v, count: 1 });
  });
  return list;
};
const topOf = (q, rows) => {
  const b = buckets(q, rows).sort((a, c) => c.count - a.count)[0];
  return b && b.count > 0 ? { label: b.label, pct: pct(b.count, rows.length) } : null;
};

const RatingPill = ({ n }) => (
  <span className="svf-pill"><Star size={12} fill="currentColor" /> {n || 0}/5</span>
);

const pageWindow = (cur, total) => {
  const start = Math.max(1, Math.min(cur - 2, total - 4));
  const end = Math.min(total, start + 4);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
};

/* ---------- page ---------- */
const SurveyFeedback = () => {
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [qi, setQi] = useState(0);

  // events for the filter list (display only)
  useEffect(() => {
    let off = false;
    getEvents()
      .then((res) => {
        if (off) return;
        setEvents(
          (res?.list || [])
            .map((e) => ({
              id: pick(e, "eventId", "id"),
              title: pick(e, "eventTitle", "title", "eventName"),
            }))
            .filter((e) => e.id)
        );
      })
      .catch(() => {});
    return () => { off = true; };
  }, []);

  // C (all events) or D (one event) - read every page
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const all = [];
      const seen = new Set();
      let firstKey = null;
      for (let p = 1; p <= MAX_FETCH_PAGES; p += 1) {
        const data = await getAdminSurveyFeedback({ eventId, page: p, pageSize: PAGE_FETCH });
        const list = rowsOf(data);
        if (!list.length) break;
        const key = JSON.stringify(list[0]);
        if (p > 1 && key === firstKey) break; // server ignored "page"
        if (p === 1) firstKey = key;
        let added = 0;
        list.forEach((r, i) => {
          const row = toRow(r, all.length + i);
          if (seen.has(row.id)) return;
          seen.add(row.id);
          all.push(row);
          added += 1;
        });
        const total = totalOf(data);
        if (!added || list.length < PAGE_FETCH || (total !== null && all.length >= total)) break;
      }
      setRows(all);
    } catch (err) {
      const { message, status } = parseAttendanceError(err);
      setRows([]);
      // 404 = no survey responses yet for this event
      if (status !== 404) setError(message);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [search, pageSize, eventId]);

  /* ----- search drives both table and analytics ----- */
  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) =>
      [r.eventName, r.fullName, r.email, r.mobile, r.q3, r.q4, r.q5, r.q1, r.q2]
        .join(" ")
        .toLowerCase()
        .includes(s)
    );
  }, [rows, search]);

  const total = filtered.length;
  const a1 = avg(filtered, "q1");
  const a2 = avg(filtered, "q2");
  const satisfied = pct(filtered.filter((r) => r.q1 >= 4).length, total);
  const top3 = topOf(QUESTIONS[2], filtered);
  const top4 = topOf(QUESTIONS[3], filtered);
  const top5 = topOf(QUESTIONS[4], filtered);

  const q = QUESTIONS[qi];
  const data = useMemo(() => buckets(q, filtered), [q, filtered]);
  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const qAvg = q.type === "rating" ? avg(filtered, q.key) : null;
  const QIcon = q.icon;

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const cur = Math.min(page, pages);
  const start = (cur - 1) * pageSize;
  const shown = filtered.slice(start, start + pageSize);

  return (
    <div className="svf-page">
      {/* ===== banner ===== */}
      <header className="svf-banner">
        <span className="svf-banner-ico"><ClipboardList size={20} /></span>
        <div>
          <h1>Event Survey Feedback</h1>
          <p>View participant feedback, ratings and survey analytics for your events.</p>
        </div>
      </header>

      {error && (
        <div className="svf-alert" role="alert"><AlertCircle size={16} /> {error}</div>
      )}

      {/* ===== analytics head + event filter ===== */}
      <div className="svf-sec-head">
        <h2><PieChart size={16} /> Survey Analytics <span className="svf-chip">Updates with table search</span></h2>
        <select
          className="svf-select"
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          aria-label="Filter by event"
        >
          <option value="">All events</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>{e.title || `Event ${e.id}`}</option>
          ))}
        </select>
      </div>

      <section className="svf-stats">
        <div className="svf-stat"><span className="svf-stat-ico"><Users size={18} /></span><div><b>{total}</b><small>Total Responses</small></div></div>
        <div className="svf-stat"><span className="svf-stat-ico"><Star size={18} /></span><div><b>{f1(a1)} / 5</b><small>Avg. Overall Rating (Q1)</small></div></div>
        <div className="svf-stat"><span className="svf-stat-ico"><Award size={18} /></span><div><b>{f1(a2)} / 5</b><small>Avg. Content Quality (Q2)</small></div></div>
        <div className="svf-stat"><span className="svf-stat-ico"><Smile size={18} /></span><div><b>{satisfied}%</b><small>Satisfied (rated 4 or 5)</small></div></div>
      </section>

      <section className="svf-insights">
        <div className="svf-insight">
          <small><Megaphone size={12} /> Top channel</small>
          <p>{top3 ? <>Most people heard through <b>{top3.label}</b> ({top3.pct}%)</> : "No answers yet"}</p>
        </div>
        <div className="svf-insight">
          <small><Clock size={12} /> Duration feedback</small>
          <p>{top4 ? <>Most said duration was <b>{top4.label}</b> ({top4.pct}%)</> : "No answers yet"}</p>
        </div>
        <div className="svf-insight">
          <small><CalendarClock size={12} /> Future events</small>
          <p>{top5 ? <>Top answer: <b>{top5.label}</b> ({top5.pct}%)</> : "No answers yet"}</p>
        </div>
      </section>

      {/* ===== question carousel ===== */}
      <section className="svf-card svf-qcard">
        <div className="svf-qhead">
          <span className="svf-qico"><QIcon size={22} /></span>
          <div className="svf-qtitle">
            <small>Question {qi + 1} of {QUESTIONS.length}</small>
            <h3>{q.title}</h3>
            <p>{q.sub}</p>
          </div>
          <div className="svf-qnav">
            <button type="button" className="svf-nav ghost" onClick={() => setQi((i) => (i + QUESTIONS.length - 1) % QUESTIONS.length)}>
              <ChevronLeft size={14} /> Previous
            </button>
            <button type="button" className="svf-nav" onClick={() => setQi((i) => (i + 1) % QUESTIONS.length)}>
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="svf-qtabs" role="tablist">
          {QUESTIONS.map((x, i) => {
            const I = x.icon;
            return (
              <button key={x.key} type="button" role="tab" aria-selected={i === qi}
                className={`svf-qtab ${i === qi ? "on" : ""}`} onClick={() => setQi(i)}>
                <I size={12} /> {x.tab}
              </button>
            );
          })}
        </div>

        <div className="svf-qbody">
          <div className="svf-chart" role="img" aria-label={`${q.title} chart`}>
            <div className="svf-chart-grid" aria-hidden="true">
              <span><i>{maxCount}</i></span>
              <span><i>0</i></span>
            </div>
            <div className="svf-bars">
              {data.map((d, i) => (
                <div key={d.label} className="svf-bar-col">
                  <div className="svf-bar-area">
                    <div className="svf-bar-val">
                      {d.count > 0 && <><b>{d.count}</b><small>{pct(d.count, total)}%</small></>}
                    </div>
                    <div
                      className={`svf-bar c${i % 5}`}
                      style={{ height: `${(d.count / maxCount) * 100}%` }}
                    />
                  </div>
                  <span className="svf-bar-label">{d.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="svf-break">
            <div className="svf-mini">
              <div><small>Responses</small><b>{total}</b></div>
              {qAvg !== null && <div><small>Average</small><b>{f1(qAvg)} / 5</b></div>}
            </div>
            <h4>Answer breakdown</h4>
            {[...data].reverse().filter(() => q.type === "rating" || true).map((d, i) => (
              <div key={d.label} className="svf-brow">
                <div className="svf-brow-top">
                  <span>{d.label}</span>
                  <span><b>{d.count}</b> · {pct(d.count, total)}%</span>
                </div>
                <div className="svf-track"><i className={`c${i % 5}`} style={{ width: `${pct(d.count, total)}%` }} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="svf-dots">
          {QUESTIONS.map((x, i) => (
            <button key={x.key} type="button" aria-label={`Go to ${x.tab}`}
              className={i === qi ? "on" : ""} onClick={() => setQi(i)} />
          ))}
        </div>
      </section>

      {/* ===== table ===== */}
      <section className="svf-card svf-tcard">
        <h2 className="svf-ttitle"><ListChecks size={16} /> Participant Feedback Details</h2>
        <span className="svf-total">Total Feedback: {total}</span>

        <div className="svf-tools">
          <label className="svf-show">
            Show
            <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            entries
          </label>
          <div className="svf-search">
            <Search size={14} />
            <input type="search" value={search} placeholder="Search event, participant, email…"
              onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        <div className="svf-scroll">
          <table className="svf-table">
            <thead>
              <tr>
                <th>Sr. No.</th><th>Event Name</th><th>Participant Name</th><th>Email</th><th>Mobile</th>
                <th>Q1 - Overall Event</th><th>Q2 - Content Quality</th>
                <th>Q3 - How Heard</th><th>Q4 - Duration</th><th>Q5 - Future Events</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} className="svf-note"><Loader2 size={18} className="spin" /> Loading survey feedback…</td></tr>
              ) : shown.length === 0 ? (
                <tr><td colSpan={10} className="svf-note">{rows.length ? "No matching records." : "No survey feedback received yet."}</td></tr>
              ) : (
                shown.map((r, i) => (
                  <tr key={r.id}>
                    <td>{start + i + 1}</td>
                    <td className="strong">{r.eventName || "-"}</td>
                    <td>{r.fullName || "-"}</td>
                    <td className="muted">{r.email || "-"}</td>
                    <td className="muted">{r.mobile || "-"}</td>
                    <td><RatingPill n={r.q1} /></td>
                    <td><RatingPill n={r.q2} /></td>
                    <td>{r.q3 || "-"}</td>
                    <td>{r.q4 || "-"}</td>
                    <td>{r.q5 || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="svf-foot">
          <span>
            {total === 0 ? "Showing 0 records" : `Showing ${start + 1} to ${Math.min(start + pageSize, total)} of ${total} records`}
          </span>
          <div className="svf-pager">
            <button type="button" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>Previous</button>
            {pageWindow(cur, pages).map((n) => (
              <button key={n} type="button" className={n === cur ? "on" : ""} onClick={() => setPage(n)}>{n}</button>
            ))}
            <button type="button" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next</button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default SurveyFeedback;
