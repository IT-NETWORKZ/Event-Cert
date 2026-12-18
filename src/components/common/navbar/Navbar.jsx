import "./Navbar.css";
import { Link, NavLink, useLocation } from "react-router-dom";
import { HashLink } from "react-router-hash-link";
import logo from "../../../assets/img/logo_EventCert.png";
import { useEffect, useState } from "react";
import { getAdminProfile, toImageUrl } from "../../../api/adminService";

// where the avatar links to (change if your profile route is different)
const PROFILE_ROUTE = "/admin/profile";

// finds the login token whatever key it is saved under (any key containing "token")
const hasToken = () =>
  [localStorage, sessionStorage].some((store) =>
    Object.keys(store).some((k) => /token/i.test(k) && store.getItem(k))
  );

// finds the profile image field whatever it is called (profileImage, profileImagePath, photo ...)
const pickImage = (profile) => {
  if (!profile || typeof profile !== "object") return null;
  const key = Object.keys(profile).find(
    (k) => /(image|photo|picture|avatar)/i.test(k) && typeof profile[k] === "string" && profile[k].trim()
  );
  return key ? profile[key] : null;
};

function Navbar() {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [avatar, setAvatar] = useState(null); // { src, initial }
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // load the profile image (again on every route change, so a new upload shows up)
  useEffect(() => {
    if (!hasToken()) {
      setAvatar(null);
      return;
    }
    let cancelled = false;
    // show the letter badge straight away, the photo replaces it once loaded
    setAvatar((prev) => prev || { src: "", initial: "U" });

    (async () => {
      try {
        const data = await getAdminProfile();
        if (cancelled) return;
        const p = data?.profile ?? data?.data ?? data ?? {};
        if (import.meta.env?.DEV) console.debug("[navbar] profile response:", data);

        const raw = pickImage(p);
        const name = p.fullName || p.name || p.organizationName || "U";
        setImgFailed(false);
        setAvatar({
          src: raw ? `${toImageUrl(raw)}${String(raw).includes("?") ? "&" : "?"}v=${Date.now()}` : "",
          initial: String(name).trim().charAt(0).toUpperCase() || "U",
        });
      } catch (err) {
        const code = err?.response?.status;
        if (!cancelled && (code === 401 || code === 403)) setAvatar(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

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

                {avatar && (
                  <Link
                    to={PROFILE_ROUTE}
                    className="nav-avatar"
                    onClick={closeNavbar}
                    title="My profile"
                    aria-label="My profile"
                  >
                    {avatar.src && !imgFailed ? (
                      <img src={avatar.src} alt="Profile" onError={() => setImgFailed(true)} />
                    ) : (
                      <span>{avatar.initial}</span>
                    )}
                  </Link>
                )}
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