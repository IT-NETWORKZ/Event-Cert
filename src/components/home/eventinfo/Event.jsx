import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import "./Event.css";
import {
  ArrowLeft,
  ArrowUp,
  Building2,
  Calendar,
  CalendarCheck,
  Check,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  Globe,
  IndianRupee,
  Images,
  Info,
  Loader2,
  MapPin,
  MessagesSquare,
  Phone,
  Plus,
  Sparkles,
  Ticket,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import DataTable from "../../common/Table/DataTable";
import { submitEventRegistration, parseRegistrationError } from "../../../api/eventService";
import { getPublicEventById, formatPublicEvent } from "../../../api/adminService";
import { validateProfileFile, validateRegistration } from "../../../validations/eventRegistrationSchemas";
import { getAttendanceQr, getEventImages } from "../../../api/eventImagesStore";

/* ==========================================================================
   STATIC HELPERS / DATA  (no API for events, backend for registration)
   ========================================================================== */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const toUri = (svg) => `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;

const fmtDate = (str) => {
  if (!str) return "";
  const [y, m, d] = str.split("-");
  if (!y || !m || !d) return "";
  return `${pad(d)} ${MONTHS[Number(m) - 1]} ${y}`;
};
const fmtTime = (str) => {
  if (!str) return "";
  const [h, m] = str.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return "";
  return `${pad(h % 12 === 0 ? 12 : h % 12)}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};
const ageFromDob = (dob) => {
  if (!dob) return "";
  const b = new Date(dob);
  if (Number.isNaN(b.getTime())) return "";
  const t = new Date();
  let a = t.getFullYear() - b.getFullYear();
  const m = t.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && t.getDate() < b.getDate())) a -= 1;
  return a >= 0 ? String(a) : "";
};

// default picture by gender when the participant did not add an image
const genderIcon = (gender) => {
  const male = gender === "Male";
  const female = gender === "Female";
  const bg = male ? "#dbeafe" : female ? "#fce7f3" : "#e0f2f1";
  const fg = male ? "#2563eb" : female ? "#db2777" : "#009688";
  const hair = female
    ? `<path d='M27 46c0-17 9-27 21-27s21 10 21 27v10c-4-6-6-14-6-22-8 1-15-2-19-8-2 8-8 14-17 15z' fill='${fg}' opacity='.55'/>`
    : "";
  return toUri(
    `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'><rect width='96' height='96' fill='${bg}'/>${hair}<circle cx='48' cy='38' r='15' fill='${fg}'/><path d='M18 96c0-19 13-30 30-30s30 11 30 30z' fill='${fg}'/></svg>`
  );
};
const getProfileImage = (profile, gender) => (profile && profile.trim() ? profile : genderIcon(gender));

// event banner placeholder (teal gradient with the title)
const makeBanner = (title, variant = 0) => {
  const c = variant ? ["#2fa194", "#00796b"] : ["#5fb8ad", "#009688"];
  const words = title.length > 34 ? `${title.slice(0, 32)}...` : title;
  return toUri(
    `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='520'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${c[0]}'/><stop offset='1' stop-color='${c[1]}'/></linearGradient></defs>` +
    `<rect width='800' height='520' fill='url(#g)'/><circle cx='720' cy='60' r='150' fill='white' opacity='.12'/><circle cx='60' cy='480' r='170' fill='white' opacity='.1'/>` +
    `<text x='400' y='270' font-size='40' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>${words.replace(/&/g, "&amp;")}</text>` +
    `<text x='400' y='318' font-size='22' font-family='Arial' fill='white' opacity='.85' text-anchor='middle'>${variant ? "Event Gallery" : "Event Banner"}</text></svg>`
  );
};

// static QR-like picture (not scannable - demo only)
const makeQr = (seed = 7) => {
  const n = 25;
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const inFinder = (x, y) =>
    (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
  let rects = "";
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      if (!inFinder(x, y) && rnd() > 0.52) rects += `<rect x='${x}' y='${y}' width='1' height='1'/>`;
    }
  }
  const finder = (ox, oy) =>
    `<rect x='${ox}' y='${oy}' width='7' height='7' fill='#111'/><rect x='${ox + 1}' y='${oy + 1}' width='5' height='5' fill='#fff'/><rect x='${ox + 2}' y='${oy + 2}' width='3' height='3' fill='#111'/>`;
  return toUri(
    `<svg xmlns='http://www.w3.org/2000/svg' width='250' height='250' viewBox='-1 -1 ${n + 2} ${n + 2}'><rect x='-1' y='-1' width='${n + 2}' height='${n + 2}' fill='#fff'/><g fill='#111'>${rects}</g>${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}</svg>`
  );
};

// sample event used when the page is opened without an event in state
const defaultEvent = {
  id: 0,
  title: "IT Internship - Network Communication & Security",
  date: "2026-09-01T18:00",
  location: "ITNetworkZ Infosystems Pvt Ltd, Plot 5, RPTS Rd, Laxmi Nagar, Nagpur - 440022.",
  state: "Maharashtra",
  city: "Nagpur",
  description: "Build practical skills in Network Communication & Security with our 6-Week Technical Internship.",
  entry: 3800,
  image: "",
};

// base url of the backend (guest photos come as relative paths)
const API_BASE = "https://localhost:7151";

// payment details shown on the page
const UPI_ID = "itnetworkz@okaxis";

// incharge list (domain + name + number) comes from this API: GET /api/event-incharge?eventId=
const INCHARGE_API = `${API_BASE}/api/event-incharge`;

// DUMMY incharges (shown for now). Set to false to fetch them from the API.
const USE_DUMMY_INCHARGES = true;
const dummyIncharges = [
  { id: 1, domain: "Web Development", name: "Mr. Rohit Sharma", mobile: "98765 43210" },
  { id: 2, domain: "Networking & Security", name: "Ms. Pooja Deshmukh", mobile: "98234 56789" },
  { id: 3, domain: "Cloud & DevOps", name: "Mr. Nikhil Patil", mobile: "97654 32108" },
  { id: 4, domain: "Data Science & AI", name: "Dr. Sneha Joshi", mobile: "99221 33445" },
];

// accepts the incharge object of the API in any common naming
const normalizeIncharges = (list) =>
  (Array.isArray(list) ? list : [])
    .map((x, i) => ({
      id: x.id ?? x.inchargeId ?? x.domainId ?? i + 1,
      domain: x.domain || x.domainName || x.department || "",
      name: x.name || x.inchargeName || x.incharge || "",
      mobile: x.mobile || x.number || x.contactNo || x.phone || x.mobileNo || "",
    }))
    .filter((x) => x.domain);

// DUMMY guests (shown for now). Set to false to use the guests sent by the API.
const USE_DUMMY_GUESTS = true;
const dummyGuests = [
  { name: "Dr. Anil Deshmukh", designation: "Chief Technology Officer", company: "TechNova Solutions", role: "Chief Guest", gender: "Male" },
  { name: "Ms. Priya Kulkarni", designation: "Senior Cloud Architect", company: "Infosys Ltd", role: "Speaker", gender: "Female" },
  { name: "Mr. Rahul Sharma", designation: "Head of Cyber Security", company: "Wipro Technologies", role: "Judge", gender: "Male" },
  { name: "Dr. Sneha Joshi", designation: "AI Research Scientist", company: "IIT Bombay", role: "Speaker", gender: "Female" },
  { name: "Mr. Amit Verma", designation: "VP - Engineering", company: "TCS Digital", role: "Guest of Honour", gender: "Male" },
  { name: "Ms. Neha Patil", designation: "Director - Talent Acquisition", company: "Capgemini India", role: "Judge", gender: "Female" },
].map((g) => ({ ...g, image: genderIcon(g.gender) }));

// accepts the guest object of the API in any common naming
const normalizeGuests = (list) =>
  (Array.isArray(list) ? list : [])
    .map((g) => {
      const raw = g.image || g.photo || g.guestImage || g.imageUrl || "";
      return {
        name: g.name || g.guestName || "",
        designation: g.designation || g.guestDesignation || "",
        company: g.company || g.companyName || g.organization || "",
        role: g.role || g.guestType || "",
        image: raw && raw.startsWith("/") ? `${API_BASE}${raw}` : raw,
      };
    })
    .filter((g) => g.name);

const initialsOf = (name) =>
  String(name || "")
    .replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

const buildEvent = (picked) => {
  const e = { ...defaultEvent, ...(picked || {}) };
  const [datePart, timePart = "10:00"] = String(e.date || "").split("T");

  // the gallery on the page shows the POSTERS (Poster 1 + Poster 2) only.
  // pictures added on "Upload Event Images" are shown in the "View Event Images" modal.
  const posters =
    Array.isArray(e.images) && e.images.length ? e.images : [e.image, e.image2].filter(Boolean);
  const images = posters.length
    ? posters
    : [makeBanner(e.title || "Event", 0), makeBanner(e.title || "Event", 1)];

  return {
    id: e.id ?? e.eventId ?? 0,
    title: e.title || defaultEvent.title,
    startDate: datePart || "2026-09-01",
    endDate: e.endDate ? String(e.endDate).split("T")[0] : (datePart || "2026-09-01"),
    time: (timePart || "10:00").slice(0, 5),
    venue: e.location || defaultEvent.location,
    mode: e.mode || "Offline",
    entry: Number(e.entry) || defaultEvent.entry,
    contact: e.contactNo || e.contact || "-",
    org: e.org || "ITNetworkZ Infosystems Pvt Ltd",
    about: e.description || defaultEvent.description,
    instructions: e.instructions || [
      "Carry a valid photo ID card to the venue.",
      "Reach the venue 30 minutes before the start time.",
      "Registration fee once paid is non-refundable.",
      "For any query, call the contact number given above.",
    ],
    images,
    banner: e.banner || "",
    guests: USE_DUMMY_GUESTS ? dummyGuests : normalizeGuests(picked?.guests),
  };
};

/* participants already registered (static) */
const people = [
  ["Rahul Patil", "Male", "Student", "COEP Pune", ""],
  ["Sneha Joshi", "Female", "Student", "VNIT Nagpur", "Team Alpha"],
  ["Amit Shah", "Male", "Working Professional", "TCS", ""],
  ["Priya Deshmukh", "Female", "Fresher", "IIT Bombay", "Team Alpha"],
  ["Karan Mehta", "Male", "Student", "NIT Trichy", ""],
  ["Anjali Verma", "Female", "Working Professional", "Infosys", "Team Beta"],
  ["Rohan Kulkarni", "Male", "Fresher", "BITS Pilani", "Team Beta"],
  ["Neha Singh", "Female", "Student", "VJTI Mumbai", ""],
];
const statuses = ["Participant", "Winner", "Participant", "Runner-up", "Participant", "Participant", "Participant", "Participant"];
const initialParticipants = people.map(([name, gender, category, college, group], i) => ({
  id: i + 1,
  status: statuses[i],
  groupName: group,
  name,
  gender,
  category,
  college,
  profile: "",
}));

const emptyMember = (id) => ({
  id,
  name: "", gender: "", dob: "", age: "", email: "", mobile: "", address: "",
  profileFile: null,
  category: "Student",
  collegeName: "", stream: "", branch: "", academicYear: "",
  organizationName: "", designation: "", experience: "",
});

const Field = ({ cls = "", label, error, hint, children }) => (
  <div className={`evp-field ${cls}${error ? " evp-invalid" : ""}`}>
    <label>{label}</label>
    {children}
    {error ? (
      <small className="evp-err" role="alert">{error}</small>
    ) : hint ? (
      <small>{hint}</small>
    ) : null}
  </div>
);

// numbered heading used inside the registration form
const Step = ({ no, title, note }) => (
  <div className="evp-step">
    <span className="evp-step-no">{no}</span>
    <div>
      <h4>{title}</h4>
      {note && <small>{note}</small>}
    </div>
  </div>
);

/* ==========================================================================
   PARTY POPPER  -  confetti burst from both bottom corners
   plays on every page load and again after a successful registration
   ========================================================================== */
const PARTY_COLORS = ["#009688", "#26a69a", "#00796b", "#5fb8ad", "#ffc107", "#ff7043", "#ec407a", "#ffffff"];

const PartyPopper = ({ burstKey }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!burstKey) return undefined;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;

    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const parts = [];
    const shoot = (x, y, angle, count) => {
      for (let i = 0; i < count; i += 1) {
        const a = angle + (Math.random() - 0.5) * 0.95;
        const speed = 9 + Math.random() * 12;
        parts.push({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.4,
          flip: Math.random() * Math.PI * 2,
          color: PARTY_COLORS[Math.floor(Math.random() * PARTY_COLORS.length)],
          round: Math.random() < 0.25,
          life: 0,
        });
      }
    };

    const fire = (count) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      shoot(0, h, -Math.PI / 3, count);
      shoot(w, h, (-2 * Math.PI) / 3, count);
    };

    fire(70);
    const timers = [setTimeout(() => fire(50), 350), setTimeout(() => fire(35), 750)];

    let raf;
    let last = performance.now();
    const startedAt = last;
    const tick = (now) => {
      const dt = Math.min((now - last) / 16.67, 2);
      last = now;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, window.innerWidth, h);

      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        p.vy += 0.32 * dt;
        p.vx *= 0.99;
        p.vy *= 0.995;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.flip += 0.18 * dt;
        p.life += dt;

        if (p.life > 200 || p.y > h + 40) {
          parts.splice(i, 1);
        } else {
          ctx.save();
          ctx.globalAlpha = p.life > 140 ? Math.max(0, 1 - (p.life - 140) / 60) : 1;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, Math.cos(p.flip));
          ctx.fillStyle = p.color;
          if (p.round) {
            ctx.beginPath();
            ctx.arc(0, 0, p.h / 1.6, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          }
          ctx.restore();
        }
      }

      if (parts.length || now - startedAt < 1200) {
        raf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, h);
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      window.removeEventListener("resize", resize);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
  }, [burstKey]);

  return (
    <>
      <canvas ref={canvasRef} className="evp-party" aria-hidden="true" />
      <span key={`l${burstKey}`} className="evp-popper left" aria-hidden="true">🎉</span>
      <span key={`r${burstKey}`} className="evp-popper right" aria-hidden="true">🎉</span>
    </>
  );
};

/* ==========================================================================
   COMPONENT
   ========================================================================== */
const Event = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  // opened from the events list -> router state; opened directly / after a refresh -> GET api/home/events/{nID}
  // If the router state has no poster images, the full event is loaded too, so Poster 1 + Poster 2 always show.
  const [loadedEvent, setLoadedEvent] = useState(null);
  const nID = params.get("nID");
  const stateEvent = location.state?.event;
  const needsPosters = !stateEvent?.images?.length && !stateEvent?.image2;

  const event = useMemo(() => {
    const base =
      stateEvent && needsPosters && loadedEvent
        ? { ...stateEvent, images: loadedEvent.images }
        : stateEvent ?? loadedEvent;
    return buildEvent(base);
  }, [stateEvent, needsPosters, loadedEvent]);

  useEffect(() => {
    if ((stateEvent && !needsPosters) || !nID) return undefined;
    let cancelled = false;
    getPublicEventById(nID)
      .then((ev) => {
        if (!cancelled && ev) setLoadedEvent(formatPublicEvent(ev));
      })
      .catch((err) => console.error("Load Event Error:", err));
    return () => {
      cancelled = true;
    };
  }, [stateEvent, needsPosters, nID]);
  const qrSrc = useMemo(() => makeQr(event.id + 3), [event.id]);

  // gallery (posters)
  const [imgIdx, setImgIdx] = useState(0);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [uploaded, setUploaded] = useState([]); // pictures added on "Upload Event Images"
  const [evImgOpen, setEvImgOpen] = useState(false); // "View Event Images" modal
  const [evImgIdx, setEvImgIdx] = useState(0);
  const [attQr, setAttQr] = useState(""); // attendance QR of this event
  const [qrOpen, setQrOpen] = useState(false);
  const [profilePreview, setProfilePreview] = useState("");
  const [bannerFailed, setBannerFailed] = useState(false); // banner url could not be loaded
  const [bannerLoaded, setBannerLoaded] = useState(false);
  const hasBanner = Boolean(event.banner) && !bannerFailed;

  // chief guest / speakers / judges modal
  const [guestOpen, setGuestOpen] = useState(false);
  const [guestIdx, setGuestIdx] = useState(0);
  const [guestImgFailed, setGuestImgFailed] = useState({});
  const [guestImgLoaded, setGuestImgLoaded] = useState({});
  const [guestLoading, setGuestLoading] = useState(false); // skeleton while the modal opens
  const guestCount = event.guests.length;
  const GUEST_DELAY = 4500; // auto slide time in ms

  // registration form
  const [regType, setRegType] = useState("Individual");
  const [groupName, setGroupName] = useState("");
  const [teamLead, setTeamLead] = useState("");
  const [members, setMembers] = useState([emptyMember(1)]);
  const [nextId, setNextId] = useState(2);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [participants, setParticipants] = useState(initialParticipants);

  // payment proof: UPI / UTR number + transaction receipt
  const [utrNumber, setUtrNumber] = useState("");
  const [receiptFile, setReceiptFile] = useState(null);
  const [payErrors, setPayErrors] = useState({});
  const [upiCopied, setUpiCopied] = useState(false);

  // incharge dropdown (domain -> name + number, fetched from the API)
  const [incharges, setIncharges] = useState([]);
  const [inchargeId, setInchargeId] = useState("");
  const [inchargeLoading, setInchargeLoading] = useState(false);
  const [inchargeError, setInchargeError] = useState("");
  const selectedIncharge = incharges.find((x) => String(x.id) === String(inchargeId));

  // party popper: plays on every page load (starts at 1) and after each successful registration
  const [partyKey, setPartyKey] = useState(1);

  // scroll animations: reveal blocks when they come into view, progress bar, back-to-top button
  const pageRef = useRef(null);
  const progressRef = useRef(null);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return undefined;
    const els = root.querySelectorAll(".evp-reveal:not(.evp-in)");
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("evp-in"));
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("evp-in");
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [event.id]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, doc.scrollTop / max)) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${p})`;
      setShowTop(doc.scrollTop > 400);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // total fee shown above the Book Now button
  const totalFee = event.entry * members.length;

  // gallery = poster pictures of the event (Poster 1 + Poster 2)
  const images = event.images;
  const imageCount = images.length;

  // "View Event Images" = pictures uploaded on the "Upload Event Images" page
  const evImgCount = uploaded.length;

  // pictures + attendance QR are kept in this browser (static, no backend)
  const eventKey = event.id || params.get("nID") || 0;
  useEffect(() => {
    let cancelled = false;
    setUploaded([]);
    setAttQr("");
    getEventImages(eventKey).then((list) => { if (!cancelled) setUploaded(list); });
    getAttendanceQr(eventKey, { title: event.title, start: event.startDate, end: event.endDate }).then((png) => { if (!cancelled) setAttQr(png); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventKey]);

  // incharges of this event
  useEffect(() => {
    let cancelled = false;
    let timer;
    setInchargeId("");
    setInchargeError("");
    setInchargeLoading(true);

    if (USE_DUMMY_INCHARGES) {
      timer = setTimeout(() => {
        if (cancelled) return;
        setIncharges(dummyIncharges);
        setInchargeLoading(false);
      }, 600);
    } else {
      fetch(`${INCHARGE_API}?eventId=${eventKey}`)
        .then((r) => {
          if (!r.ok) throw new Error("Failed");
          return r.json();
        })
        .then((data) => {
          if (cancelled) return;
          setIncharges(normalizeIncharges(Array.isArray(data) ? data : data?.data || data?.incharges));
        })
        .catch(() => {
          if (!cancelled) setInchargeError("Could not load the incharge list. Please try again later.");
        })
        .finally(() => {
          if (!cancelled) setInchargeLoading(false);
        });
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [eventKey]);

  // keep the slider on a picture that exists
  useEffect(() => {
    if (imgIdx >= imageCount) setImgIdx(0);
  }, [imageCount, imgIdx]);

  // new event opened -> start from the first picture / clean form
  useEffect(() => {
    setImgIdx(0);
    setEvImgIdx(0);
    setEvImgOpen(false);
    setBannerFailed(false);
    setBannerLoaded(false);
    setGuestOpen(false);
    setGuestImgFailed({});
    window.scrollTo({ top: 0 });
  }, [event.id, params]);

  // keyboard for the fullscreen pictures
  useEffect(() => {
    if (!galleryOpen && !profilePreview && !qrOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setGalleryOpen(false);
        setProfilePreview("");
        setQrOpen(false);
      }
      if (galleryOpen && e.key === "ArrowLeft") changeImage(-1);
      if (galleryOpen && e.key === "ArrowRight") changeImage(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [galleryOpen, profilePreview, qrOpen, imgIdx, imageCount]);

  const changeImage = (step) =>
    setImgIdx((i) => (i + step + imageCount) % imageCount);

  // "View Event Images" modal (uploaded event pictures)
  const changeEvImg = (step) =>
    setEvImgIdx((i) => (evImgCount ? (i + step + evImgCount) % evImgCount : 0));

  const openEventImages = () => {
    setEvImgIdx(0);
    setEvImgOpen(true);
  };

  useEffect(() => {
    if (!evImgOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setEvImgOpen(false);
      if (e.key === "ArrowLeft") changeEvImg(-1);
      if (e.key === "ArrowRight") changeEvImg(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evImgOpen, evImgCount]);

  const changeGuest = (step) =>
    setGuestIdx((i) => (guestCount ? (i + step + guestCount) % guestCount : 0));

  const openGuests = () => {
    setGuestIdx(0);
    setGuestImgLoaded({});
    setGuestLoading(true);
    setGuestOpen(true);
  };

  // skeleton shows for a moment when the modal opens
  useEffect(() => {
    if (!guestOpen) return undefined;
    const t = setTimeout(() => setGuestLoading(false), 1100);
    return () => clearTimeout(t);
  }, [guestOpen]);

  // guest modal: auto slide + keyboard
  useEffect(() => {
    if (!guestOpen || guestLoading || guestCount < 2) return undefined;
    const t = setInterval(() => setGuestIdx((i) => (i + 1) % guestCount), GUEST_DELAY);
    return () => clearInterval(t);
  }, [guestOpen, guestLoading, guestCount, guestIdx]);

  useEffect(() => {
    if (!guestOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setGuestOpen(false);
      if (e.key === "ArrowLeft") changeGuest(-1);
      if (e.key === "ArrowRight") changeGuest(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guestOpen, guestCount]);

  /* ---------------- error helpers ---------------- */
  const clearError = (key) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const clearErrorsStartingWith = (prefix) =>
    setErrors((prev) => {
      const next = {};
      Object.keys(prev).forEach((k) => {
        if (!k.startsWith(prefix)) next[k] = prev[k];
      });
      return next;
    });

  const scrollToFirstError = () =>
    setTimeout(() => {
      document.querySelector(".evp-invalid")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);

  /* ---------------- members ---------------- */
  const updateMember = (id, patch) =>
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const onMemberChange = (id, idx, e) => {
    const { name, value } = e.target;
    let v = value;
    if (name === "name") v = value.replace(/[^A-Za-z ]/g, "");
    if (name === "mobile") v = value.replace(/[^0-9]/g, "");
    const patch = { [name]: v };
    if (name === "dob") {
      patch.age = ageFromDob(value);
      clearError(`participants.${idx}.age`);
    }
    updateMember(id, patch);
    clearError(`participants.${idx}.${name}`);
  };

  const onProfileChange = (id, idx, e) => {
    const file = e.target.files[0] || null;
    const problem = validateProfileFile ? validateProfileFile(file) : null;
    const key = `participants.${idx}.profileFile`;
    if (problem) {
      e.target.value = "";
      updateMember(id, { profileFile: null });
      setErrors((prev) => ({ ...prev, [key]: problem }));
      return;
    }
    clearError(key);
    updateMember(id, { profileFile: file });
  };

  const onCategoryChange = (id, idx, category) => {
    updateMember(id, { category });
    clearErrorsStartingWith(`participants.${idx}.`);
  };

  const addMember = () => {
    setMembers((p) => [...p, emptyMember(nextId)]);
    setNextId((n) => n + 1);
    clearError("participants");
  };

  const removeMember = () => {
    if (members.length <= 1) return;
    clearErrorsStartingWith(`participants.${members.length - 1}.`);
    setMembers((p) => p.slice(0, -1));
  };

  const chooseType = (type) => {
    setRegType(type);
    setErrors({});
    setMsg({ type: "", text: "" });
    if (type === "Individual") setMembers((p) => p.slice(0, 1));
  };

  /* ---------------- payment proof ---------------- */
  const onUtrChange = (e) => {
    setUtrNumber(e.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 22));
    setPayErrors((p) => ({ ...p, utr: "" }));
  };

  const clearReceipt = () => {
    const input = document.getElementById("evp-receipt");
    if (input) input.value = "";
    setReceiptFile(null);
  };

  const onReceiptChange = (e) => {
    const file = e.target.files[0] || null;
    if (file) {
      const okType = /^(image\/(jpeg|png)|application\/pdf)$/.test(file.type);
      if (!okType || file.size > 2 * 1024 * 1024) {
        e.target.value = "";
        setReceiptFile(null);
        setPayErrors((p) => ({
          ...p,
          receipt: !okType ? "Only JPG, PNG or PDF files are allowed." : "File size must be 2 MB or less.",
        }));
        return;
      }
    }
    setReceiptFile(file);
    setPayErrors((p) => ({ ...p, receipt: "" }));
  };

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setUpiCopied(true);
      setTimeout(() => setUpiCopied(false), 1800);
    } catch (err) {
      /* clipboard not available - ignore */
    }
  };

  /* ---------------- Book Now ---------------- */
  const handleBook = async (e) => {
    e.preventDefault();
    if (submitting || !event) return;
    setMsg({ type: "", text: "" });

    const values = { eventId: event.id, regType, groupName, teamLead, participants: members };

    // 1) Client-side validation (Joi schema)
    if (validateRegistration) {
      const { isValid, errors: found } = validateRegistration(values);
      setErrors(found);
      if (!isValid) {
        const first = Object.values(found).find(Boolean);
        setMsg({
          type: "error",
          text: first ? String(first) : "Please correct the highlighted fields and try again.",
        });
        scrollToFirstError();
        return;
      }
    }

    // payment proof: UTR is optional, but when typed it must look valid
    if (utrNumber && utrNumber.length < 6) {
      setPayErrors({ utr: "Enter a valid UPI / UTR number (6 to 22 letters or digits)." });
      setMsg({ type: "error", text: "Please correct the UPI / UTR number in Payment Details." });
      document.getElementById("evp-payment")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    // 2) POST https://localhost:7151/api/event-registration
    setSubmitting(true);
    try {
      // incharge is sent along with the registration (not part of the Joi validation)
      const apiResult = await submitEventRegistration({
        ...values,
        inchargeId: selectedIncharge ? selectedIncharge.id : null,
        inchargeDomain: selectedIncharge ? selectedIncharge.domain : "",
        utrNumber: utrNumber.trim(),
        receiptFile,
      });

      // API answered 200 but reported a failure
      if (apiResult && apiResult.success === false) {
        setMsg({ type: "error", text: apiResult.message || "Registration failed. Please try again." });
        return;
      }

      const added = members.map((m, i) => ({
        id: Date.now() + i,
        status: "Participant",
        groupName: regType === "Group" ? groupName.trim() : "",
        name: m.name.trim(),
        gender: m.gender,
        category: m.category,
        college: m.category === "Working Professional" ? m.organizationName : m.collegeName,
        profile: m.profileFile ? URL.createObjectURL(m.profileFile) : "",
      }));
      setParticipants((prev) => [...prev, ...added]);

      const count = Number(apiResult?.totalParticipants ?? members.length);
      const total = Number(apiResult?.totalAmount ?? event.entry * members.length);
      setMsg({
        type: "ok",
        text:
          `${apiResult?.message || "Thank you! Registration successful."}` +
          (apiResult?.registrationId ? ` Registration ID: ${apiResult.registrationId}.` : "") +
          ` ${count} participant${count > 1 ? "s" : ""} registered for "${event.title}".` +
          (total ? ` Total fee: ₹ ${total.toFixed(2)}` : " This event is free."),
      });

      setPartyKey((k) => k + 1);

      setMembers([emptyMember(nextId)]);
      setNextId((n) => n + 1);
      setGroupName("");
      setTeamLead("");
      setInchargeId("");
      setUtrNumber("");
      clearReceipt();
      setPayErrors({});
      setRegType("Individual");
      setErrors({});
      window.scrollTo({ top: document.getElementById("evp-register")?.offsetTop - 20 || 0, behavior: "smooth" });
    } catch (err) {
      console.error(err);
      // backend validation errors are mapped onto the form fields
      const { message, fieldErrors } = parseRegistrationError(err);
      if (Object.keys(fieldErrors).length) {
        setErrors(fieldErrors);
        scrollToFirstError();
      }
      setMsg({ type: "error", text: message });
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------------- participants table ---------------- */
  const columns = useMemo(
    () => [
      { header: "Sr. No.", id: "srNo", enableSorting: false, meta: { className: "text-center", width: "90px" }, cell: ({ row }) => row.index + 1 },
      {
        header: "Status",
        accessorKey: "status",
        meta: { className: "text-center", width: "140px" },
        cell: (i) => {
          const v = i.getValue();
          const cls = v === "Winner" ? "evp-winner" : v === "Runner-up" ? "evp-runnerup" : "evp-participant";
          return <span className={`evp-status ${cls}`}>{v || "Participant"}</span>;
        },
      },
      { header: "Group Name", accessorKey: "groupName", meta: { className: "text-center", width: "160px" } },
      {
        header: "Profile",
        id: "profile",
        enableSorting: false,
        meta: { className: "text-center", width: "110px" },
        cell: ({ row }) => {
          const src = getProfileImage(row.original.profile, row.original.gender);
          return (
            <img
              src={src}
              alt="Profile"
              className="evp-profile-img"
              title="Click to view"
              onClick={() => setProfilePreview(src)}
            />
          );
        },
      },
      {
        header: "Name",
        accessorKey: "name",
        meta: { className: "text-center", width: "220px" },
        cell: ({ row }) => `${row.original.gender === "Male" ? "Mr." : "Ms."} ${row.original.name}`,
      },
      { header: "College / Fresher / Organization", accessorKey: "college", meta: { className: "text-center", width: "260px" } },
    ],
    []
  );

  /* ---------------- UI ---------------- */
  const [, leafMonth, leafDay] = String(event.startDate).split("-");
  const goRegister = () =>
    document.getElementById("evp-register")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="evp-page" ref={pageRef}>
      <div className="evp-container">
        <button type="button" className="evp-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> Back
        </button>

        {/* ===== PAGE HEADING ===== */}
        <div className="evp-heading">
          <span className="evp-eyebrow"><Sparkles size={13} /> You&apos;re Invited</span>
          <h2>Event Registration</h2>
          <p>Register yourself or your team for this event</p>
          <div className="evp-line" />
        </div>

        {/* ===== EVENT BANNER (image comes from the events API) ===== */}
        <div className={`evp-banner ${hasBanner ? (bannerLoaded ? "loaded" : "loading") : "empty"}`}>
          {hasBanner ? (
            <img
              src={event.banner}
              alt={`${event.title} banner`}
              onLoad={() => setBannerLoaded(true)}
              onError={() => setBannerFailed(true)}
            />
          ) : (
            <div className="evp-banner-empty">
              <Images size={30} />
              <strong>Image Yet to be Upload</strong>
              <span>Banner size 1128 x 251 px (JPG, JPEG or PNG)</span>
            </div>
          )}
        </div>

        {/* ===== EVENT HERO ===== */}
        <div className="evp-hero evp-reveal">
          <div className="evp-info">
            <div className="evp-badge">
              <CalendarCheck size={14} /> Event Details
            </div>

            {attQr && (
              <div className="evp-qr-card">
                <div className="evp-qr-head">
                  <h4>Event Attendance QR Code</h4>
                  <span className="evp-live">LIVE</span>
                </div>
                <button type="button" className="evp-qr-box" onClick={() => setQrOpen(true)} title="Click to enlarge the QR code">
                  <img src={attQr} alt="Event attendance QR code" />
                </button>
                <p>Scan this QR code to mark your attendance.</p>
              </div>
            )}
            <div className="evp-title-row">
              <div className="evp-date-leaf" aria-hidden="true">
                <span>{MONTHS[Number(leafMonth) - 1] || ""}</span>
                <b>{leafDay}</b>
              </div>
              <h2 className="evp-event-title">{event.title}</h2>
            </div>

            <div className="evp-chips">
              <span className="evp-chip"><Globe size={13} /> {event.mode}</span>
              <span className="evp-chip evp-chip-fee"><IndianRupee size={13} /> {event.entry ? event.entry.toFixed(2) : "Free"}</span>
              <span className="evp-chip evp-chip-time"><Clock size={13} /> {fmtTime(event.time)}</span>
            </div>

            <div className="evp-meta-grid">
              <div className="evp-meta">
                <span className="evp-meta-icon"><Calendar size={16} /></span>
                <div>
                  <span className="evp-meta-label">Event Date</span>
                  <span className="evp-meta-value">
                    {fmtDate(event.startDate)} - {fmtDate(event.endDate)}
                  </span>
                </div>
              </div>
              <div className="evp-meta">
                <span className="evp-meta-icon"><Clock size={16} /></span>
                <div>
                  <span className="evp-meta-label">Time</span>
                  <span className="evp-meta-value">{fmtTime(event.time)}</span>
                </div>
              </div>
              <div className="evp-meta">
                <span className="evp-meta-icon"><MapPin size={16} /></span>
                <div>
                  <span className="evp-meta-label">Venue</span>
                  <span className="evp-meta-value">{event.venue}</span>
                </div>
              </div>
              <div className="evp-meta">
                <span className="evp-meta-icon"><Globe size={16} /></span>
                <div>
                  <span className="evp-meta-label">Mode</span>
                  <span className="evp-meta-value">{event.mode}</span>
                </div>
              </div>
              <div className="evp-meta">
                <span className="evp-meta-icon"><IndianRupee size={16} /></span>
                <div>
                  <span className="evp-meta-label">Entry Fee</span>
                  <span className="evp-meta-value">{event.entry ? `₹ ${event.entry.toFixed(2)}` : "Free"}</span>
                </div>
              </div>
              <div className="evp-meta">
                <span className="evp-meta-icon"><Users size={16} /></span>
                <div>
                  <span className="evp-meta-label">Chief Guest / Speakers / Judges</span>
                  <button type="button" className="evp-guest-btn" onClick={openGuests}>
                    <span className="evp-guest-btn-ic"><Users size={13} /></span>
                    <span>View Guest</span>
                    {guestCount > 0 && <b>{guestCount}</b>}
                    <ChevronRight size={14} className="evp-guest-btn-go" />
                  </button>
                </div>
              </div>
            </div>

            <button type="button" className="evp-cta" onClick={goRegister}>
              <Ticket size={16} /> Register Now <ChevronRight size={16} />
            </button>
          </div>

          {/* gallery (Poster 1 + Poster 2) */}
          <div className="evp-gallery-area">
            <div className="evp-gallery">
              {imageCount > 1 && (
                <button type="button" className="evp-arrow evp-prev" onClick={() => changeImage(-1)} aria-label="Previous poster">
                  <ChevronLeft size={18} />
                </button>
              )}

              <div className="evp-image-box" onClick={() => setGalleryOpen(true)} title="Click to view poster">
                <img className="evp-image-bg" src={images[imgIdx]} alt="" aria-hidden="true" />
                <img className="evp-image-main" src={images[imgIdx]} alt={event.title} />
              </div>

              {imageCount > 1 && (
                <button type="button" className="evp-arrow evp-next" onClick={() => changeImage(1)} aria-label="Next poster">
                  <ChevronRight size={18} />
                </button>
              )}

              <div className="evp-counter">{imgIdx + 1} / {imageCount}</div>
            </div>

            {imageCount > 1 && (
              <div className="evp-thumbs">
                {images.map((src, i) => (
                  <button
                    type="button"
                    key={`thumb-${i}`}
                    className={i === imgIdx ? "on" : ""}
                    onClick={() => setImgIdx(i)}
                    aria-label={`Show poster ${i + 1}`}
                  >
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            )}

            {/* opens the pictures uploaded on "Upload Event Images" in a modal */}
            <button type="button" className="evp-view-images" onClick={openEventImages}>
              <Images size={16} />
              <span>View Event Images</span>
              <b>{evImgCount}</b>
            </button>
          </div>
        </div>

        {/* ===== EVENT DESCRIPTION ===== */}
        <div className="evp-desc-card evp-desc-top evp-reveal">
          <h4 className="evp-org">
            <Building2 size={20} /> {event.org}
          </h4>

          <div className="evp-two-cards">
            <div className="evp-detail evp-reveal evp-from-left" style={{ "--rd": "0.1s" }}>
              <div className="evp-detail-head">
                <span className="evp-detail-icon"><Info size={17} /></span>
                <div>
                  <h3>About</h3>
                  <span>Event Overview</span>
                </div>
              </div>
              <div className="evp-detail-body">{event.about}</div>
            </div>

            <div className="evp-detail evp-reveal evp-from-right" style={{ "--rd": "0.22s" }}>
              <div className="evp-detail-head">
                <span className="evp-detail-icon alt"><ClipboardList size={17} /></span>
                <div>
                  <h3>Instructions</h3>
                  <span>Important Information</span>
                </div>
              </div>
              <div className="evp-detail-body">
                <ul>
                  {event.instructions.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* ===== REGISTRATION CARD (event form) ===== */}
        <div className="evp-reg-card evp-reveal" id="evp-register">
          <div className="evp-reg-header">
            <span className="evp-reg-icon"><UserPlus size={20} /></span>
            <div className="evp-reg-head-text">
              <h3>Registration Details</h3>
            </div>
          </div>

          <form id="evp-reg-form" className="evp-reg-body" onSubmit={handleBook} noValidate>
            {msg.text && <div className={`evp-msg ${msg.type}`}>{msg.text}</div>}

            {/* registration type */}
            <Step no="1" title="Registration type" note="Choose how you want to register" />
            <div className="evp-type-wrap">
              <div className="evp-type">
                <label className={`evp-check ${regType === "Group" ? "on" : ""}`}>
                  <input type="checkbox" checked={regType === "Group"} onChange={() => chooseType("Group")} />
                  <span>Group Registration</span>
                </label>
                <label className={`evp-check ${regType === "Individual" ? "on" : ""}`}>
                  <input type="checkbox" checked={regType === "Individual"} onChange={() => chooseType("Individual")} />
                  <span>Individual Registration</span>
                </label>
              </div>
            </div>

            {/* group name + team lead */}
            {regType === "Group" && (
              <div className="evp-row evp-two">
                <Field label="Group Name *" error={errors.groupName}>
                  <input
                    value={groupName}
                    onChange={(e) => {
                      setGroupName(e.target.value);
                      clearError("groupName");
                    }}
                    maxLength={100}
                    placeholder="Enter Group Name"
                  />
                </Field>
                <Field label="Team Lead Name" error={errors.teamLead}>
                  <input
                    value={teamLead}
                    onChange={(e) => {
                      setTeamLead(e.target.value.replace(/[^A-Za-z ]/g, ""));
                      clearError("teamLead");
                    }}
                    maxLength={100}
                    placeholder="Enter Team Lead Name"
                  />
                </Field>
              </div>
            )}

            {/* participant forms */}
            <Step
              no="2"
              title={regType === "Group" ? "Participant details" : "Your details"}
              note={regType === "Group" ? "Add every team member using the + button" : "Fill in your personal and academic details"}
            />
            {members.map((m, idx) => {
              const err = (f) => errors[`participants.${idx}.${f}`];
              const onChange = (e) => onMemberChange(m.id, idx, e);
              const isProfessional = m.category === "Working Professional";

              return (
                <div className="evp-member" key={m.id}>
                  {regType === "Group" && <div className="evp-member-title">Participant {idx + 1}</div>}

                  <div className="evp-grid evp-g12">
                    <Field cls="evp-c5" label="Full Name *" error={err("name")}>
                      <input name="name" value={m.name} onChange={onChange} maxLength={30} />
                    </Field>
                    <Field cls="evp-c3" label="Gender *" error={err("gender")}>
                      <select name="gender" value={m.gender} onChange={onChange}>
                        <option value="">Select</option>
                        <option>Male</option>
                        <option>Female</option>
                      </select>
                    </Field>
                    <Field cls="evp-c2" label="DOB *" error={err("dob")}>
                      <input
                        type="date"
                        name="dob"
                        value={m.dob}
                        onChange={onChange}
                        max={new Date().toISOString().slice(0, 10)}
                      />
                    </Field>
                    <Field cls="evp-c2" label="Age *" error={err("age")}>
                      <input value={m.age} readOnly placeholder="Auto" />
                    </Field>

                    <Field cls="evp-c4" label="Email *" error={err("email")}>
                      <input type="email" name="email" value={m.email} onChange={onChange} maxLength={100} />
                    </Field>
                    <Field cls="evp-c4" label="WhatsApp No *" error={err("mobile")}>
                      <input name="mobile" value={m.mobile} onChange={onChange} inputMode="numeric" maxLength={20} />
                    </Field>
                    <Field cls="evp-c4" label="Address *" error={err("address")}>
                      <input name="address" value={m.address} onChange={onChange} maxLength={50} />
                    </Field>

                    <Field cls="evp-c4" label="Profile Image" error={err("profileFile")} hint="JPG, JPEG, PNG or SVG">
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.svg"
                        onChange={(e) => onProfileChange(m.id, idx, e)}
                      />
                    </Field>

                    {/* category */}
                    <div className="evp-field evp-c12">
                      <label>Registration Category *</label>
                      <div className="evp-categories">
                        {["Student", "Fresher", "Working Professional"].map((c) => (
                          <label key={c} className={`evp-radio ${m.category === c ? "on" : ""}`}>
                            <input
                              type="radio"
                              name={`category_${m.id}`}
                              checked={m.category === c}
                              onChange={() => onCategoryChange(m.id, idx, c)}
                            />
                            <span>{c}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Student / Fresher */}
                    {!isProfessional && (
                      <>
                        <Field cls="evp-c6" label="College Name *" error={err("collegeName")}>
                          <input name="collegeName" value={m.collegeName} onChange={onChange} maxLength={150} placeholder="Ex: SMT College of Pharma, Nagpur" />
                        </Field>
                        <Field cls="evp-c6" label="Stream *" error={err("stream")}>
                          <input name="stream" value={m.stream} onChange={onChange} maxLength={100} placeholder={m.category === "Student" ? "Ex: BTECH" : "Ex: B.Pharm"} />
                        </Field>
                        <Field cls="evp-c6" label="Branch *" error={err("branch")}>
                          <input name="branch" value={m.branch} onChange={onChange} maxLength={100} placeholder="Ex: Computer Science" />
                        </Field>
                        <Field cls="evp-c6" label={m.category === "Student" ? "Academic Year *" : "Passout Year *"} error={err("academicYear")}>
                          <input name="academicYear" value={m.academicYear} onChange={onChange} maxLength={50} placeholder={m.category === "Student" ? "Ex: 2nd Year" : "Ex: 2021"} />
                        </Field>
                      </>
                    )}

                    {/* Working professional */}
                    {isProfessional && (
                      <>
                        <Field cls="evp-c4" label="Organization Name *" error={err("organizationName")}>
                          <input name="organizationName" value={m.organizationName} onChange={onChange} maxLength={150} placeholder="Ex: Abc Pvt. Ltd." />
                        </Field>
                        <Field cls="evp-c4" label="Designation *" error={err("designation")}>
                          <input name="designation" value={m.designation} onChange={onChange} maxLength={100} placeholder="Ex: Software Engineer" />
                        </Field>
                        <Field cls="evp-c4" label="Experience *" error={err("experience")}>
                          <input name="experience" value={m.experience} onChange={onChange} maxLength={50} placeholder="Ex: 1.5" />
                        </Field>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {/* booking summary */}
            <Step no="3" title="Review and book" note="Check the fee and confirm your booking" />
            <div className="evp-incharge">
              <div className="evp-incharge-head">
                <span className="evp-incharge-ic"><Phone size={15} /></span>
                <div>
                  <h5>Event incharge</h5>
                  <small>Select a domain to see who to contact</small>
                </div>
              </div>
              <div className="evp-incharge-row">
                <Field label="Select Domain" error={inchargeError}>
                  <select
                    value={inchargeId}
                    onChange={(e) => setInchargeId(e.target.value)}
                    disabled={inchargeLoading || incharges.length === 0}
                  >
                    <option value="">
                      {inchargeLoading ? "Loading domains..." : incharges.length ? "Select Domain" : "No domains available"}
                    </option>
                    {incharges.map((x) => (
                      <option key={x.id} value={x.id}>{x.domain}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Incharge Name">
                  <input value={selectedIncharge?.name || ""} readOnly placeholder="Auto" />
                </Field>
                <Field label="Incharge Number">
                  <input value={selectedIncharge?.mobile || ""} readOnly placeholder="Auto" />
                </Field>
              </div>
            </div>

            <div className="evp-total">
              <div>
                <span>Participants</span>
                <b>{members.length}</b>
              </div>
              <div>
                <span>Fee per person</span>
                <b>{event.entry ? `₹ ${event.entry.toFixed(2)}` : "Free"}</b>
              </div>
              <div className="evp-total-sum">
                <span>Total payable</span>
                <b>{totalFee ? `₹ ${totalFee.toFixed(2)}` : "Free"}</b>
              </div>
            </div>

            {/* buttons */}
            <div className="evp-actions">
              {regType === "Group" && (
                <div className="evp-member-actions">
                  <button type="button" className="evp-add-btn" title="Add participant" onClick={addMember}>
                    <Plus size={16} />
                  </button>
                  <button type="button" className="evp-remove-btn" title="Remove participant" onClick={removeMember} disabled={members.length === 1}>
                    <X size={18} />
                  </button>
                </div>
              )}
            </div>
          </form>
        </div>

        {/* ===== PAYMENT + PARTICIPANTS ===== */}
        <div className="evp-desc-card evp-reveal" id="evp-payment">
          {/* ===== PAYMENT ===== */}
          <h3 className="evp-payment-title">Payment Details</h3>

          {event.entry === 0 ? (
            <p className="evp-empty">This event is free. No payment is required.</p>
          ) : (
            <>
              {/* ROW 1: payment mode + phone | QR code | UPI ID */}
              <div className="evp-pay-row evp-pay-row3">
                <div className="evp-pay-tile evp-reveal evp-zoom" style={{ "--rd": "0.05s" }}>
                  <span className="evp-pay-tile-label">Payment Mode</span>
                  <span className="evp-pay-brand">G Pay</span>
                  <div className="evp-pay-sub">
                    <span>Phone Number</span>
                    <strong><Phone size={14} /> 98765 43210</strong>
                  </div>
                </div>

                <div className="evp-pay-tile evp-pay-tile-qr evp-reveal evp-zoom" style={{ "--rd": "0.17s" }}>
                  <span className="evp-pay-tile-label">QR Code</span>
                  <img src={qrSrc} alt="Scan this QR code for Payment" title="Scan this QR code for Payment" />
                  <small>Scan to pay</small>
                </div>

                <div className="evp-pay-tile evp-reveal evp-zoom" style={{ "--rd": "0.29s" }}>
                  <span className="evp-pay-tile-label">UPI ID</span>
                  <div className="evp-upi">
                    <strong>{UPI_ID}</strong>
                    <button type="button" className={`evp-copy${upiCopied ? " done" : ""}`} onClick={copyUpi} title="Copy UPI ID" aria-label="Copy UPI ID">
                      {upiCopied ? <Check size={15} /> : <Copy size={15} />}
                    </button>
                  </div>
                  <small>{upiCopied ? "UPI ID copied" : "Copy the UPI ID and pay from any UPI app"}</small>
                </div>
              </div>

              {/* ROW 2: bank details | UTR number + receipt */}
              <div className="evp-pay-row evp-pay-row2">
                <div className="evp-pay-tile evp-bank evp-reveal evp-from-left">
                  <span className="evp-pay-tile-label">Bank Details</span>
                  <div className="evp-two">
                    <div className="evp-info-box"><span>Account Holder</span><strong>ITNetworkZ Infosystems Pvt Ltd</strong></div>
                    <div className="evp-info-box"><span>Account No.</span><strong>1234 5678 9012</strong></div>
                    <div className="evp-info-box"><span>Bank Name</span><strong>State Bank of India</strong></div>
                    <div className="evp-info-box"><span>Branch</span><strong>Laxmi Nagar, Nagpur</strong></div>
                    <div className="evp-info-box"><span>IFSC Code</span><strong>SBIN0001234</strong></div>
                    <div className="evp-info-box"><span>Address</span><strong>Plot 5, RPTS Rd, Laxmi Nagar, Nagpur - 440022</strong></div>
                  </div>
                </div>

                <div className="evp-pay-tile evp-pay-confirm evp-reveal evp-from-right" style={{ "--rd": "0.14s" }}>
                  <span className="evp-pay-tile-label">Payment Confirmation</span>

                  <Field label="Add UPI / UTR Number" error={payErrors.utr} hint="Reference number shown after you pay">
                    <input
                      value={utrNumber}
                      onChange={onUtrChange}
                      maxLength={22}
                      placeholder="Ex: 412345678901"
                      autoComplete="off"
                    />
                  </Field>

                  <div className={`evp-field${payErrors.receipt ? " evp-invalid" : ""}`}>
                    <label htmlFor="evp-receipt">Upload Transaction Receipt</label>
                    <label htmlFor="evp-receipt" className={`evp-upload${receiptFile ? " has-file" : ""}`}>
                      <span className="evp-upload-ic"><Upload size={16} /></span>
                      <span className="evp-upload-text">
                        <strong>{receiptFile ? receiptFile.name : "Choose receipt file"}</strong>
                        <small>{receiptFile ? `${(receiptFile.size / 1024).toFixed(0)} KB` : "JPG, PNG or PDF - max 2 MB"}</small>
                      </span>
                      <input id="evp-receipt" type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={onReceiptChange} />
                    </label>
                    {receiptFile && (
                      <button type="button" className="evp-upload-remove" onClick={clearReceipt}>
                        <X size={13} /> Remove file
                      </button>
                    )}
                    {payErrors.receipt && <small className="evp-err" role="alert">{payErrors.receipt}</small>}
                  </div>
                </div>
              </div>

              {/* This button lives outside the <form>, so form="evp-reg-form" links it to the form */}
              <div style={{ textAlign: "center" }}>
                <button type="submit" form="evp-reg-form" className="evp-book-btn" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="evp-spin" /> Submitting...
                    </>
                  ) : (
                    <>
                      <Ticket size={16} /> Book Now
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {/* ===== PARTICIPANTS TABLE ===== */}
          <div className="evp-section-title evp-after evp-reveal">
            <Users size={19} /> Participants
            <span>Registered for this event</span>
          </div>
          <div className="evp-table evp-reveal">
            {participants.length ? (
              <DataTable columns={columns} data={participants} centerToolbar />
            ) : (
              <p className="evp-empty">No participants have registered yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* ===== FULLSCREEN POSTER (click on the gallery) ===== */}
      {galleryOpen && (
        <div className="evp-overlay" onClick={() => setGalleryOpen(false)}>
          <button type="button" className="evp-close" onClick={() => setGalleryOpen(false)} aria-label="Close preview">
            <X size={20} />
          </button>
          {imageCount > 1 && (
            <button type="button" className="evp-modal-arrow evp-modal-prev" onClick={(e) => { e.stopPropagation(); changeImage(-1); }} aria-label="Previous poster">
              <ChevronLeft size={20} />
            </button>
          )}
          <img className="evp-full-img" src={images[imgIdx]} alt={event.title} onClick={(e) => e.stopPropagation()} />
          {imageCount > 1 && (
            <button type="button" className="evp-modal-arrow evp-modal-next" onClick={(e) => { e.stopPropagation(); changeImage(1); }} aria-label="Next poster">
              <ChevronRight size={20} />
            </button>
          )}
          {imageCount > 1 && (
            <>
              <div className="evp-modal-counter">{imgIdx + 1} / {imageCount}</div>
              <div className="evp-modal-thumbs" onClick={(e) => e.stopPropagation()}>
                {images.map((src, i) => (
                  <button
                    type="button"
                    key={`mthumb-${i}`}
                    className={i === imgIdx ? "on" : ""}
                    onClick={() => setImgIdx(i)}
                    aria-label={`Show poster ${i + 1}`}
                  >
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ===== EVENT IMAGES MODAL (pictures from "Upload Event Images") ===== */}
      {evImgOpen && (
        <div className="evp-overlay" onClick={() => setEvImgOpen(false)}>
          <button type="button" className="evp-close" onClick={() => setEvImgOpen(false)} aria-label="Close event images">
            <X size={20} />
          </button>

          {evImgCount === 0 ? (
            <div onClick={(e) => e.stopPropagation()} style={{ color: "#fff", textAlign: "center" }}>
              <Images size={34} />
              <p style={{ marginTop: 10 }}>No event images have been uploaded yet.</p>
            </div>
          ) : (
            <>
              {evImgCount > 1 && (
                <button type="button" className="evp-modal-arrow evp-modal-prev" onClick={(e) => { e.stopPropagation(); changeEvImg(-1); }} aria-label="Previous image">
                  <ChevronLeft size={20} />
                </button>
              )}

              <img
                className="evp-full-img"
                src={uploaded[evImgIdx]}
                alt={`${event.title} - image ${evImgIdx + 1}`}
                onClick={(e) => e.stopPropagation()}
              />

              {evImgCount > 1 && (
                <button type="button" className="evp-modal-arrow evp-modal-next" onClick={(e) => { e.stopPropagation(); changeEvImg(1); }} aria-label="Next image">
                  <ChevronRight size={20} />
                </button>
              )}

              <div className="evp-modal-counter">{evImgIdx + 1} / {evImgCount}</div>

              {evImgCount > 1 && (
                <div className="evp-modal-thumbs" onClick={(e) => e.stopPropagation()}>
                  {uploaded.map((src, i) => (
                    <button
                      type="button"
                      key={`evthumb-${i}`}
                      className={i === evImgIdx ? "on" : ""}
                      onClick={() => setEvImgIdx(i)}
                      aria-label={`Show image ${i + 1}`}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ===== CHIEF GUEST / SPEAKERS / JUDGES MODAL ===== */}
      {guestOpen && (
        <div className="evp-overlay evp-guest-overlay" onClick={() => setGuestOpen(false)}>
          <div
            className="evp-guest-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="evp-guest-top">
              <div className="evp-guest-top-title">
                <span className="evp-guest-top-icon"><Users size={20} /></span>
                <div>
                  <h3>Chief Guest / Speakers / Judges</h3>
                  <span>{event.title}</span>
                </div>
              </div>
              <button type="button" className="evp-guest-x" onClick={() => setGuestOpen(false)} aria-label="Close guests">
                <X size={18} />
              </button>
            </div>

            <div className="evp-guest-body">
              {guestLoading ? (
                /* ---------- skeleton ---------- */
                <div className="evp-guest-stage">
                  {[-1, 1, 0].map((d) => (
                    <div className="evp-gcard evp-gskel" key={d} style={{ "--d": d, "--ad": Math.abs(d) }}>
                      <div className="evp-sk evp-sk-photo" />
                      <div className="evp-sk evp-sk-pill" />
                      <div className="evp-sk evp-sk-line w70" />
                      <div className="evp-sk evp-sk-line w50" />
                      <div className="evp-sk evp-sk-box" />
                    </div>
                  ))}
                </div>
              ) : guestCount === 0 ? (
                <p className="evp-guest-empty">Guests will be announced soon.</p>
              ) : (
                <div className="evp-guest-stage">
                  {event.guests.map((g, i) => {
                    let d = i - guestIdx;
                    if (d > guestCount / 2) d -= guestCount;
                    if (d < -guestCount / 2) d += guestCount;
                    const ad = Math.abs(d);
                    const showImg = g.image && !guestImgFailed[i];
                    return (
                      <div
                        key={`${g.name}-${i}`}
                        className={`evp-gcard${d === 0 ? " active" : ""}${ad > 2 ? " far" : ""}`}
                        style={{ "--d": d, "--ad": ad, zIndex: 20 - ad }}
                        onClick={() => d !== 0 && setGuestIdx(i)}
                      >
                        <div className={`evp-gcard-photo${showImg && !guestImgLoaded[i] ? " sk" : ""}`}>
                          {showImg ? (
                            <img
                              src={g.image}
                              alt={g.name}
                              onLoad={() => setGuestImgLoaded((p) => ({ ...p, [i]: true }))}
                              onError={() => setGuestImgFailed((p) => ({ ...p, [i]: true }))}
                            />
                          ) : (
                            <span className="evp-guest-initials">{initialsOf(g.name)}</span>
                          )}
                        </div>
                        {g.role && <span className="evp-guest-role">{g.role}</span>}
                        <h4 className="evp-guest-name">{g.name}</h4>
                        {g.designation && <p className="evp-guest-desig">{g.designation}</p>}
                        {g.company && (
                          <p className="evp-guest-company"><Building2 size={14} /> {g.company}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {!guestLoading && guestCount > 1 && (
                <>
                  <button type="button" className="evp-guest-arrow prev" onClick={() => changeGuest(-1)} aria-label="Previous guest">
                    <ChevronLeft size={22} />
                  </button>
                  <button type="button" className="evp-guest-arrow next" onClick={() => changeGuest(1)} aria-label="Next guest">
                    <ChevronRight size={22} />
                  </button>
                </>
              )}
            </div>

            {!guestLoading && guestCount > 1 && (
              <>
                <div className="evp-guest-foot">
                  <button type="button" className="evp-guest-nav" onClick={() => changeGuest(-1)}>
                    <ChevronLeft size={15} /> Previous
                  </button>
                  <div className="evp-guest-mid">
                    <div className="evp-guest-dots">
                      {event.guests.map((g, i) => (
                        <button
                          type="button"
                          key={`${g.name}-dot-${i}`}
                          className={i === guestIdx ? "on" : ""}
                          onClick={() => setGuestIdx(i)}
                          aria-label={`Show ${g.name}`}
                        />
                      ))}
                    </div>
                    <div className="evp-guest-count">
                      {guestIdx + 1} / {guestCount}
                    </div>
                  </div>
                  <button type="button" className="evp-guest-nav" onClick={() => changeGuest(1)}>
                    Next <ChevronRight size={15} />
                  </button>
                </div>
                <div className="evp-guest-progress"><span key={guestIdx} style={{ animationDuration: `${GUEST_DELAY}ms` }} /></div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ===== FULLSCREEN ATTENDANCE QR ===== */}
      {qrOpen && attQr && (
        <div className="evp-overlay" onClick={() => setQrOpen(false)}>
          <button type="button" className="evp-close evp-close-solid" onClick={() => setQrOpen(false)} aria-label="Close QR">
            <X size={20} />
          </button>
          <div className="evp-qr-modal" onClick={(e) => e.stopPropagation()}>
            <img src={attQr} alt="Event attendance QR code" />
          </div>
        </div>
      )}

      {/* ===== FULLSCREEN PROFILE IMAGE ===== */}
      {profilePreview && (
        <div className="evp-overlay" onClick={() => setProfilePreview("")}>
          <button type="button" className="evp-close" onClick={() => setProfilePreview("")} aria-label="Close preview">
            <X size={20} />
          </button>
          <img className="evp-full-img profile" src={profilePreview} alt="Profile" onClick={(e) => e.stopPropagation()} />
        </div>
      )}

      {/* ===== SCROLL PROGRESS BAR + BACK TO TOP (on <body>) ===== */}
      {createPortal(
        <>
          <div className="evp-progress" aria-hidden="true">
            <span ref={progressRef} />
          </div>
          <button
            type="button"
            className={`evp-totop${showTop ? " show" : ""}`}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            title="Back to top"
            aria-label="Back to top"
            tabIndex={showTop ? 0 : -1}
          >
            <ArrowUp size={20} />
          </button>
        </>,
        document.body
      )}

      {/* ===== PARTY POPPER (rendered on <body> so it covers the whole screen) ===== */}
      {createPortal(<PartyPopper burstKey={partyKey} />, document.body)}

      {/* ===== FLOATING FEEDBACK + SURVEY ICONS (rendered on <body>) ===== */}
      {createPortal(
        <>
          <button
            type="button"
            className="evp-fab"
            onClick={() => navigate(`/eventfeedback?nID=${eventKey}`, { state: { eventTitle: event.title } })}
            title="Event Feedback"
            aria-label="Open event feedback"
          >
            <span className="evp-fab-pulse" aria-hidden="true"></span>
            <MessagesSquare size={24} color="#ffffff" />
            <span className="evp-fab-tip">Event Feedback</span>
          </button>

          <button
            type="button"
            className="evp-fab evp-fab-survey"
            onClick={() => navigate(`/EventSurvey?nID=${eventKey}`, { state: { eventTitle: event.title } })}
            title="Event Survey"
            aria-label="Open event survey"
          >
            <span className="evp-fab-pulse" aria-hidden="true"></span>
            <ClipboardCheck size={24} color="#ffffff" />
            <span className="evp-fab-tip">Event Survey</span>
          </button>
        </>,
        document.body
      )}
    </div>
  );
};

export default Event;