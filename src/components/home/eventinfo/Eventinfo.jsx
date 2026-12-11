import React, { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./eventinfo.css";
import { Search, Calendar, MapPin, ArrowRight, QrCode } from "lucide-react";
import { getHomeEvents } from "../../../api/adminService";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTHS_LONG = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PAGE_SIZE = 6; // 2 rows of 3 cards

function Eventinfo() {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const [stateVal, setStateVal] = useState("");
  const [cityVal, setCityVal] = useState("");
  const [nameVal, setNameVal] = useState("");
  const [applied, setApplied] = useState({ state: "", city: "", name: "" });

  // Fetch events from backend API on mount
  useEffect(() => {
    let cancelled = false;
    getHomeEvents()
      .then((res) => {
        if (!cancelled && res && res.events) {
          setEvents(res.events);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError("Failed to load events.");
          console.error(err);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Click on an event -> Event registration page (/event)
  const openEvent = (ev) => {
    const formattedEvent = {
      id: ev.eventId,
      title: ev.eventTitle,
      date: ev.eventStartDate,
      location: `${ev.venue}, ${ev.city}, ${ev.state}`,
      state: ev.state,
      city: ev.city,
      description: ev.aboutEvent,
      contactNo: ev.contactNo || ev.contactNumber || ev.contact || "",
      entry: ev.entryFee,
      image: ev.image1 ? `https://localhost:7151${ev.image1}` : "",
      qr: ev.qrCodeUrl ? `https://localhost:7151${ev.qrCodeUrl}` : "",
    };
    navigate(`/event?nID=${ev.eventId}`, { state: { event: formattedEvent } });
  };

  const states = useMemo(
    () => [...new Set(events.map((e) => e.state).filter(Boolean))],
    [events]
  );

  const cities = useMemo(
    () => [
      ...new Set(
        events
          .filter((e) => !stateVal || e.state === stateVal)
          .map((e) => e.city)
          .filter(Boolean)
      ),
    ],
    [events, stateVal]
  );

  const filtered = useMemo(() => {
    const q = applied.name.trim().toLowerCase();
    return events.filter(
      (e) =>
        (!applied.state || e.state === applied.state) &&
        (!applied.city || e.city === applied.city) &&
        (!q || e.eventTitle?.toLowerCase().includes(q))
    );
  }, [events, applied]);

  const handleSearch = () => {
    setApplied({ state: stateVal, city: cityVal, name: nameVal });
    setVisible(PAGE_SIZE);
  };

  const shown = filtered.slice(0, visible);

  return (
    <section id="eventhub" className="eventinfo-section">
      <div className="container">

        {/* Heading */}
        <div className="text-center">
          <h2 className="about-title">
            Get your <span className="highlight">EVENT</span> info here
          </h2>
          <div className="title-line"></div>
        </div>

        {/* Search Area */}
        <div className="ev-search">
          <select
            className="ev-field"
            value={stateVal}
            onChange={(e) => {
              setStateVal(e.target.value);
              setCityVal("");
            }}
          >
            <option value="">State</option>
            {states.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            className="ev-field"
            value={cityVal}
            onChange={(e) => setCityVal(e.target.value)}
          >
            <option value="">City</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <input
            type="text"
            placeholder="Event name"
            className="ev-field ev-field-grow"
            value={nameVal}
            onChange={(e) => setNameVal(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />

          <button type="button" className="ev-search-btn" onClick={handleSearch} aria-label="Search events">
            <Search size={20} />
          </button>
        </div>

        {/* Loading / Content / Empty states */}
        {loading ? (
          <p className="text-center py-4">Loading events...</p>
        ) : error ? (
          <p className="text-center text-danger py-4">{error}</p>
        ) : filtered.length === 0 ? (
          <p className="empty-event">No events found.</p>
        ) : (
          <div className="ev-main">
            <div className="ev-grid">
              {shown.map((ev) => {
                const d = new Date(ev.eventStartDate);
                const imageUrl = ev.image1 ? `https://localhost:7151${ev.image1}` : "";
                const qrUrl = ev.qrCodeUrl ? `https://localhost:7151${ev.qrCodeUrl}` : "";

                return (

                  <article
                    className="ev-card"
                    key={ev.eventId}
                    role="button"
                    tabIndex={0}
                    onClick={() => openEvent(ev)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openEvent(ev);
                      }
                    }}
                  >
                    {/* EVENT IMAGE */}
                    <div className="ev-img">
                      {imageUrl ? (
                        <>
                          <img
                            className="ev-img-bg"
                            src={imageUrl}
                            alt=""
                            aria-hidden="true"
                          />
                          <img
                            className="ev-img-main"
                            src={imageUrl}
                            alt={ev.eventTitle}
                          />
                        </>
                      ) : (
                        <div className="ev-img-fallback">
                          <Calendar size={42} strokeWidth={1.5} />
                          <span>Event Image</span>
                        </div>
                      )}

                      <div className="ev-image-overlay"></div>

                      {/* DATE BADGE */}
                      <div className="ev-date">
                        <span className="ev-date-month">
                          {MONTHS[d.getMonth()] || "JAN"}
                        </span>
                        <strong className="ev-date-day">
                          {String(d.getDate()).padStart(2, "0")}
                        </strong>
                        <span className="ev-date-year">
                          {d.getFullYear()}
                        </span>
                      </div>

                      {/* ENTRY FEE
                      <span className="ev-fee">
                        {Number(ev.entryFee || 0) > 0
                          ? `₹ ${Number(ev.entryFee).toFixed(0)}`
                          : "FREE ENTRY"}
                      </span> */}
                    </div>

                    {/* EVENT DETAILS */}
                    <div className="ev-body">

                      <div className="ev-heading-row">
                        <span className="ev-category-label">
                          EVENT DETAILS
                        </span>
                        
                      </div>

                      <h3 className="ev-title">
                        {ev.eventTitle}
                      </h3>

                      <div className="ev-meta">

                        <div className="ev-meta-item">
                          <span className="ev-meta-icon">
                            <Calendar size={16} />
                          </span>
                          <div className="ev-meta-content">
                            <span className="ev-meta-label">Date & Time</span>
                            <span className="ev-meta-text">
                              {`${String(d.getDate()).padStart(2, "0")} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`}
                              {ev.eventTime ? ` · ${ev.eventTime}` : ""}
                            </span>
                          </div>
                        </div>

                        <div className="ev-meta-item">
                          <span className="ev-meta-icon">
                            <MapPin size={16} />
                          </span>
                          <div className="ev-meta-content">
                            <span className="ev-meta-label">Event Location</span>
                            <span className="ev-meta-text">
                              {[ev.venue, ev.city, ev.state].filter(Boolean).join(", ")}
                            </span>
                          </div>
                        </div>

                      </div>

                      <div className="ev-description">
                        <p className="ev-desc">
                          {ev.aboutEvent || "Discover more about this event and join us for an exciting experience."}
                        </p>
                      </div>
                    </div>

                    {/* QR REGISTRATION FOOTER */}
                    <div className="ev-qr">

                      <div className="ev-qr-box">
                        {qrUrl ? (
                          <img src={qrUrl} alt="Event registration QR code" />
                        ) : (
                          <QrCode size={38} strokeWidth={1.5} />
                        )}
                      </div>

                      <div className="ev-qr-text">
                        <span className="ev-qr-label">
                          Quick Registration
                        </span>
                        <span className="ev-qr-scan">
                          Scan QR code to register
                        </span>
                      </div>

                      <button
                        type="button"
                        className="ev-view"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEvent(ev);
                        }}
                      >
                        View Event
                        <ArrowRight size={16} />
                      </button>

                    </div>
                  </article>

                );
              })}
            </div>

            {visible < filtered.length && (
              <div className="ev-more-wrap">
                <button
                  type="button"
                  className="ev-more"
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                >
                  Show more events
                </button>
              </div>
            )}
          </div>
        )}

      </div>
    </section>
  );
}

export default Eventinfo;