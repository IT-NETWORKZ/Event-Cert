// Verification search - connected to the API
//   GET https://localhost:7151/verification/search?search=Radhika
// (the base URL comes from src/api/axiosClient.js)
import api from "../../../../../api/axiosClient"; // adjust the path if this folder is somewhere else

/* ---------- helpers: the API row can be camelCase or PascalCase ---------- */


// first non-empty value of the given keys (case-insensitive)
const pickKey = (raw, ...names) => {
  const lower = {};
  Object.keys(raw || {}).forEach((k) => (lower[k.toLowerCase()] = raw[k]));
  for (const n of names) {
    const v = lower[n];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return null;
};

// "/uploads/x.png" -> "https://localhost:7151/uploads/x.png"
const toUrl = (path) => {
  if (!path) return "";
  const p = String(path).trim().replace(/\\/g, "/");
  if (!p) return "";
  if (/^(https?:|data:|blob:)/i.test(p)) return p;
  const origin = (api.defaults.baseURL || "").replace(/\/api\/?$/i, "").replace(/\/$/, "");
  return `${origin}${p.startsWith("/") ? "" : "/"}${p}`;
};

// "2026-10-08T10:20:00Z" -> "08-Oct-2026"  (anything that is not a date is returned as it is)
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const formatDate = (v) => {
  if (!v) return "-";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return `${String(d.getDate()).padStart(2, "0")}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
};

// fallback picture when the API sends no photo
const AVATAR = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <rect width="200" height="200" fill="#e4f0ee"/>
  <circle cx="100" cy="76" r="34" fill="#17998a"/>
  <path d="M34 190c4-42 32-64 66-64s62 22 66 64z" fill="#17998a"/>
</svg>`)}`;

// string or { url / imageUrl / path ... } -> url
const urlOf = (item) => {
  if (!item) return "";
  if (typeof item === "string") return item;
  return String(
    pickKey(item, "url", "imageurl", "path", "filepath", "generatedimagepath", "certificateurl", "fileurl", "src") || ""
  );
};

const IMAGE_LIST_KEYS = ["images", "gallery", "certificates", "certificateimages", "files", "documents", "attachments"];
const IMAGE_SINGLE_KEYS = ["cardimage", "certificateimage", "certificateurl", "imageurl", "generatedimagepath", "generatedfilepath", "filepath"];

// every certificate / gallery file of one record; PDFs are kept apart (they cannot be shown as <img>)
const collectFiles = (raw) => {
  const found = [];
  IMAGE_LIST_KEYS.forEach((key) => {
    const list = pickKey(raw, key);
    if (Array.isArray(list)) list.forEach((x) => found.push(urlOf(x)));
  });
  IMAGE_SINGLE_KEYS.forEach((key) => {
    const v = pickKey(raw, key);
    if (typeof v === "string") found.push(v);
  });

  const urls = [...new Set(found.map(toUrl).filter(Boolean))];
  return {
    images: urls.filter((u) => !/\.pdf(\?|$)/i.test(u)),
    files: urls.filter((u) => /\.pdf(\?|$)/i.test(u)),
  };
};

// one API row -> what the page shows
const toVerification = (raw, index) => {
  const { images, files } = collectFiles(raw);
  const event = pickKey(raw, "eventororganization", "event", "eventname", "eventtitle", "organization", "organizationname", "org");
  return {
    id: String(pickKey(raw, "verificationid", "verificationcode", "verificationno", "certificateid", "id", "recipientid") ?? index),
    name: String(pickKey(raw, "fullname", "name", "recipientname", "receivername", "participantname") ?? ""),
    certificate: String(pickKey(raw, "certificate", "certificatename", "certificatetitle", "designname", "templatename", "title") ?? "-"),
    event: String(event ?? "-"),
    issueDate: formatDate(pickKey(raw, "issuedate", "issuedat", "issuedon", "issueddate", "createdat", "processedat", "sentat", "date")),
    photo:
      toUrl(
        pickKey(raw, "photo", "photourl", "profilephoto", "profileimage", "profilepic", "registrationphoto", "userphoto", "image")
      ) || AVATAR,
    images,
    files,
  };
};

// list inside the response: [..] or { data / results / items / records / verifications: [..] }
const listOf = (data) => {
  if (Array.isArray(data)) return data;
  const inner =
    data?.data ?? data?.results ?? data?.items ?? data?.records ?? data?.verifications ?? data?.result ?? data?.rows;
  if (Array.isArray(inner)) return inner;
  if (inner && typeof inner === "object") return [inner];
  return [];
};

/* ---------- the search ---------- */

// GET /verification/search?search=<name or verification id>
// Name only -> search by name, ID only (or both) -> search by ID, then the name is checked on the result.
export const searchVerification = async ({ name = "", id = "" }) => {
  const n = name.trim();
  const i = id.trim();
  const search = i || n;

  let data;
  try {
    ({ data } = await api.get("/verification/search", { params: { search } }));
  } catch (err) {
    if (err?.response?.status === 404) return []; // "nothing found"
    throw err;
  }

  if (import.meta.env?.DEV) console.debug("[verification/search] raw:", data);

  let rows = listOf(data).map(toVerification);
  if (n && i) {
    const lowerName = n.toLowerCase();
    rows = rows.filter((r) => !r.name || r.name.toLowerCase().includes(lowerName));
  }
  return rows;
};

// readable message for the page
export const verificationError = (err) => {
  const d = err?.response?.data;
  if (typeof d === "string" && d.trim() && !/<\s*(html|!doctype)/i.test(d)) return d;
  return d?.message || d?.title || (err?.response ? "Could not search right now. Please try again." : "Could not reach the server. Please try again.");
};
