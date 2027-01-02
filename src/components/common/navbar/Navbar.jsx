import "./Navbar.css";
import { Link, NavLink, useLocation } from "react-router-dom";
import { HashLink } from "react-router-hash-link";
import logo from "../../../assets/img/logo_EventCert.png";
import { useEffect, useState } from "react";

function Navbar() {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const toggleNavbar = () => setIsOpen((prev) => !prev);
  const closeNavbar = () => setIsOpen(false);

  const linkClass = ({ isActive }) => `nav-item nav-link ${isActive ? "active" : ""}`;

  return (
    <>
      {/* Always fixed at the top */}
      <div className={`container-fluid navbar-wrapper ${scrolled ? "navbar-fixed" : ""}`}>
        <div className="container">
          <nav className="navbar navbar-expand-lg navbar-light border-bottom border-2 border-white">
            <Link to="/" className="navbar-brand" onClick={closeNavbar}>
              <img src={logo} alt="EventCert Logo" className="navbar-logo" />
            </Link>

            <button
              type="button"
              className="navbar-toggler ms-auto me-0"
              onClick={toggleNavbar}
              aria-expanded={isOpen}
              aria-label="Toggle navigation"
            >
              <span className="navbar-toggler-icon"></span>
            </button>

            <div className={`collapse navbar-collapse ${isOpen ? "show" : ""}`} id="navbarCollapse">
              <div className="navbar-nav ms-auto align-items-lg-center">
                <NavLink
                  to="/"
                  className={() =>
                    `nav-item nav-link ${
                      location.pathname === "/" && location.hash !== "#eventhub" ? "active" : ""
                    }`
                  }
                  onClick={closeNavbar}
                >
                  Home
                </NavLink>

                <NavLink to="/About" className={linkClass} onClick={closeNavbar}>About</NavLink>

                <HashLink
                  smooth
                  to="/#eventhub"
                  className={`nav-item nav-link ${location.hash === "#eventhub" ? "active" : ""}`}
                  onClick={closeNavbar}
                >
                  EventHub
                </HashLink>

                <NavLink to="/facilities" className={linkClass} onClick={closeNavbar}>Facilities</NavLink>
                <NavLink to="/subscription" className={linkClass} onClick={closeNavbar}>Subscription</NavLink>
                <NavLink to="/contact" className={linkClass} onClick={closeNavbar}>Contact</NavLink>
              </div>
            </div>
          </nav>
        </div>
      </div>

      {/* Takes the navbar's place in the page so content doesn't hide behind it */}
      <div className="navbar-spacer" aria-hidden="true" />
    </>
  );
}

export default Navbar;