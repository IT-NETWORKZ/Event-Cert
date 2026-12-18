import React, { useEffect, useState } from "react";
import "./Dashboard.css";
import confetti from "canvas-confetti";
import { Modal } from "bootstrap";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import { useLocation } from "react-router-dom";
import {
  FaCalendarAlt,
  FaDraftingCompass,
  FaLayerGroup,
  FaGraduationCap,
  FaCity,
  FaGlobeAmericas,
  FaDollyFlatbed,
  FaReceipt,
  FaCreditCard,
  FaCommentAlt,
} from "react-icons/fa";
import { NavLink } from "react-router-dom";
import PromoCode from "../../common/promocode/PromoCode";
import { getAdminDashboard, getApiError } from "../../../api/adminService";
// Card layout only (no numbers). `key` is the field returned by getAdminDashboard,
// `suffix` is appended after the number (e.g. "+").
const CARD_CONFIG = [
  { key: "eventsUsed", title: "Total Events Used", icon: <FaCalendarAlt />, theme: "card-theme-teal" },
  { key: "designs", title: "Readymade Cards Designs", icon: <FaDraftingCompass />, theme: "card-theme-teal", suffix: "+" },
  { key: "categories", title: "Active Categories", icon: <FaLayerGroup />, theme: "card-theme-error", suffix: "+" },
  { key: "cardsGenerated", title: "Cards Generated", icon: <FaGraduationCap />, theme: "card-theme-success" },
  { key: "cities", title: "Cities Serviced", icon: <FaCity />, theme: "card-theme-teal" },
  { key: "countries", title: "Countries Reached", icon: <FaGlobeAmericas />, theme: "card-theme-teal" },
  { key: "remainingEvents", title: "Remaining Events Stock", icon: <FaDollyFlatbed />, theme: "card-theme-error" },
  { key: "remainingCards", title: "Remaining Cards Stock", icon: <FaReceipt />, theme: "card-theme-success" },
];

const Dashboard = () => {
  const location = useLocation();
  const [showProfilePopup, setShowProfilePopup] = useState(false);

  const [stats, setStats] = useState(null); // null until the API answers
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ---- load dashboard numbers from the API ----
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError("");
        const data = await getAdminDashboard();
        if (!cancelled) setStats(data);
      } catch (err) {
        if (!cancelled) setError(getApiError(err, "Could not load dashboard data."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const formatValue = (card) => {
    if (loading || !stats) return "—";
    return `${Number(stats[card.key] ?? 0).toLocaleString("en-IN")}${card.suffix || ""}`;
  };

  // ---- welcome confetti / popups (unchanged) ----
  useEffect(() => {
    if (location.pathname !== "/admin/dashboard") return;

    startConfetti();

    if (!localStorage.getItem("profilePopupShown")) {
      setShowProfilePopup(true);
    }

    const popup = window.open("", "", "width=100,height=100");
    if (!popup || popup.closed || typeof popup.closed === "undefined") {
      setTimeout(() => openGuideModal(), 700);
    } else {
      popup.close();
    }

    return () => {
      confetti.reset();
    };
  }, [location.pathname]);

  const handlePopupOk = () => {
    localStorage.setItem("profilePopupShown", "true");
    setShowProfilePopup(false);
  };

  const startConfetti = () => {
    const defaults = { spread: 60, startVelocity: 30, ticks: 200, zIndex: 9999 };

    const fire = (particleRatio, opts) => {
      confetti({
        ...defaults,
        ...opts,
        particleCount: Math.floor(200 * particleRatio),
      });
    };

    fire(0.25, { spread: 26, startVelocity: 55 });
    fire(0.2, { spread: 60 });
    fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
    fire(0.1, { spread: 120, startVelocity: 25 });
    fire(0.1, { spread: 120, startVelocity: 45 });
  };

  const openGuideModal = () => {
    const guideEl = document.getElementById("guideModal");
    if (!guideEl) return;
    const modal = new Modal(guideEl);
    modal.show();
  };

  return (
    <main className="app-content content default_container">
      <section id="welcome-message">
        <h1 className="welcome-title">Welcome to</h1>
        <h2 className="eventcert-logo">
          EVENT<span>CERT</span>
        </h2>
      </section>

      <section className="dashboard-wrapper">
        <div className="container-fluid dashboard-container">
          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          <div className="row g-4">
            {CARD_CONFIG.map((card) => (
              <div className="col-12 col-sm-6 col-lg-3 d-flex" key={card.key}>
                <div className={`premium-card ${card.theme} w-100`}>
                  <div className="card-icon">{card.icon}</div>
                  <div className="card-content">
                    <h3>{formatValue(card)}</h3>
                    <p>{card.title}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="quick-links">
            <ul className="top-menu">
              <li>
                <NavLink to="/admin/payment">
                  <FaCreditCard />
                  <span>Payment</span>
                </NavLink>
              </li>

              <li>
                <NavLink to="/admin/feedback">
                  <FaCommentAlt />
                  <span>Feedback</span>
                </NavLink>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {showProfilePopup && (
        <div className="profile-popup show">
          <div className="profile-popup-box">
            <div className="smile-happy">😁</div>
            <h3>Reminder</h3>
            <h2>Profile Required</h2>
            <p>
              Profile creation is mandatory to generate <strong>Certificates.</strong>
            </p>
            <button className="frutiger-button" onClick={handlePopupOk}>
              <div className="inner">
                <div className="top-white"></div>
                <span className="text">OK</span>
              </div>
            </button>
          </div>
        </div>
      )}

      <PromoCode />

      <div className="modal fade" id="guideModal" tabIndex="-1">
        <div className="modal-dialog modal-lg modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header guide-header">
              <h5 className="modal-title">Enable Pop-ups & Redirects</h5>
              <button className="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>

            <div className="modal-body guide-body">
              <div id="carouselExampleIndicators" className="carousel slide" data-bs-ride="carousel">
                <div className="carousel-inner">
                  {[1, 2, 3, 4].map((n) => (
                    <div className={`carousel-item${n === 1 ? " active" : ""}`} key={n}>
                      <img src={`/img/Pop-ups_Redirects/step_${n}.png`} className="d-block w-100" alt="" />
                    </div>
                  ))}
                </div>

                <button
                  className="carousel-control-prev"
                  type="button"
                  data-bs-target="#carouselExampleIndicators"
                  data-bs-slide="prev"
                >
                  <span className="carousel-control-prev-icon"></span>
                </button>

                <button
                  className="carousel-control-next"
                  type="button"
                  data-bs-target="#carouselExampleIndicators"
                  data-bs-slide="next"
                >
                  <span className="carousel-control-next-icon"></span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default Dashboard;