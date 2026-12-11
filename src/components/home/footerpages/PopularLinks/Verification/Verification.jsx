import { useCallback, useEffect, useState } from "react";
import {  
  User,
  KeyRound,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  ShieldCheck,
  Award,
  Building2,
  CalendarDays,
  Fingerprint,
  Images,
  FileText,
} from "lucide-react";
import { searchVerification, verificationError } from "./verificationData";
import "./Verification.css";

import Navbar from "../../../../common/navbar/Navbar";
import Footer from "../../../../common/footer/Footer";

export default function Verification() {
  const [name, setName] = useState("");
  const [vid, setVid] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null); // null = not searched yet
  const [idx, setIdx] = useState(0);
  const [lightbox, setLightbox] = useState(-1); // -1 = closed

  // Always open the page from the top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const current = results && results.length ? results[idx] : null;
  const images = current ? current.images : [];
  const files = current ? current.files || [] : []; // PDFs

  const handleSearch = async (e) => {
    e?.preventDefault();
    if (!name.trim() && !vid.trim()) {
      setError("Please enter Name or Verification ID.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const data = await searchVerification({ name, id: vid });
      setResults(data);
      setIdx(0);
      setLightbox(-1);
    } catch (err) {
      console.error(err);
      setError(verificationError(err));
    } finally {
      setLoading(false);
    }
  };

  const prevProfile = () => setIdx((i) => (i - 1 + results.length) % results.length);
  const nextProfile = () => setIdx((i) => (i + 1) % results.length);

  const prevImg = useCallback(
    () => setLightbox((i) => (i - 1 + images.length) % images.length),
    [images.length]
  );
  const nextImg = useCallback(
    () => setLightbox((i) => (i + 1) % images.length),
    [images.length]
  );

  useEffect(() => {
    if (lightbox < 0) return;
    const onKey = (e) => {
      if (e.key === "Escape") setLightbox(-1);
      if (e.key === "ArrowLeft") prevImg();
      if (e.key === "ArrowRight") nextImg();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [lightbox, prevImg, nextImg]);

  return (
    <>
      <Navbar />

      <main className="vf-page">
        <div className="container vf-wrap">
          {/* ============ SEARCH CARD ============ */}
          <aside className="vf-card">
            <span className="vf-shape s1"></span>
            <span className="vf-shape s2"></span>
            <h1 className="vf-title">VERIFY</h1>
            <p className="vf-sub">Enter name or verification ID to check a certificate</p>

            <form className="vf-form" onSubmit={handleSearch}>
              <label className="vf-field">
                <User size={18} />
                <input
                  type="text"
                  placeholder="Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="vf-field">
                <KeyRound size={18} />
                <input
                  type="text"
                  placeholder="Verification ID"
                  value={vid}
                  onChange={(e) => setVid(e.target.value)}
                />
              </label>

              {error && <p className="vf-error">{error}</p>}

              <button className="vf-btn" type="submit" disabled={loading}>
                <Search size={17} />
                {loading ? "Searching..." : "Search"}
              </button>
            </form>

            <p className="vf-note">
              <ShieldCheck size={15} /> Only issued &amp; valid certificates are shown
            </p>
          </aside>

          {/* ============ RESULT AREA ============ */}
          <section className="vf-result">
            {/* before search */}
            {!results && (
              <div className="vf-hero">
                <span className="vf-hero-block"></span>
                <div className="vf-hero-box">
                  <ShieldCheck size={64} />
                  <h2>Certificate <span>Verification</span></h2>
                  <p>
                    Verify the authenticity of any certificate issued through EventCert.
                    Search by name, verification ID, or both.
                  </p>
                </div>
              </div>
            )}

            {/* no match */}
            {results && results.length === 0 && (
              <div className="vf-empty">
                <Search size={40} />
                <h3>No certificate found</h3>
                <p>No verified certificate matches the details you entered.</p>
              </div>
            )}

            {/* profile */}
            {current && (
              <>
                <div className="vf-profile">
                  <div className="vf-profile-head">
                    {results.length > 1 && (
                      <button className="vf-round" onClick={prevProfile} aria-label="Previous profile">
                        <ChevronLeft size={22} />
                      </button>
                    )}
                    <div className="vf-photo">
                      <img src={current.photo} alt={current.name} />
                    </div>
                    {results.length > 1 && (
                      <button className="vf-round" onClick={nextProfile} aria-label="Next profile">
                        <ChevronRight size={22} />
                      </button>
                    )}
                  </div>

                  <h2 className="vf-name">{current.name}</h2>
                  <span className="vf-count">
                    {idx + 1} of {results.length}
                  </span>

                  <div className="vf-details">
                    <div className="vf-d">
                      <Award size={18} />
                      <div><small>Certificate</small><b>{current.certificate}</b></div>
                    </div>
                    <div className="vf-d">
                      <Building2 size={18} />
                      <div><small>Event / Org</small><b>{current.event}</b></div>
                    </div>
                    <div className="vf-d">
                      <CalendarDays size={18} />
                      <div><small>Issue Date</small><b>{current.issueDate}</b></div>
                    </div>
                    <div className="vf-d">
                      <Fingerprint size={18} />
                      <div><small>Verification ID</small><b>{current.id}</b></div>
                    </div>
                  </div>
                </div>

              </>
            )}
          </section>

          {/* ============ GALLERY (full width: verify card -> profile card) ============ */}
          {current && (images.length > 0 || files.length > 0) && (
            <div className="vf-gallery-box">
              <h3 className="vf-gallery-title">
                <Images size={20} /> Certificates &amp; Gallery
              </h3>
              <div className="vf-gallery">
                {images.map((src, i) => (
                  <button
                    key={`${current.id}-${i}`}
                    className="vf-thumb"
                    onClick={() => setLightbox(i)}
                  >
                    <img src={src} alt={`${current.name} ${i + 1}`} />
                  </button>
                ))}
                {files.map((href, i) => (
                  <a key={`pdf-${i}`} className="vf-thumb vf-pdf" href={href} target="_blank" rel="noreferrer">
                    <FileText size={38} />
                    <span>PDF {files.length > 1 ? i + 1 : ""}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ============ LIGHTBOX ============ */}
        {lightbox >= 0 && images[lightbox] && (
          <div className="vf-lightbox" onClick={() => setLightbox(-1)}>
            <button className="vf-lb-close" onClick={() => setLightbox(-1)} aria-label="Close">
              <X size={22} />
            </button>
            {images.length > 1 && (
              <button
                className="vf-lb-nav vf-lb-prev"
                onClick={(e) => { e.stopPropagation(); prevImg(); }}
                aria-label="Previous"
              >
                <ChevronLeft size={30} />
              </button>
            )}
            <img
              className="vf-lb-img"
              src={images[lightbox]}
              alt=""
              onClick={(e) => e.stopPropagation()}
            />
            {images.length > 1 && (
              <button
                className="vf-lb-nav vf-lb-next"
                onClick={(e) => { e.stopPropagation(); nextImg(); }}
                aria-label="Next"
              >
                <ChevronRight size={30} />
              </button>
            )}
            <span className="vf-lb-count">{lightbox + 1} / {images.length}</span>
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}
