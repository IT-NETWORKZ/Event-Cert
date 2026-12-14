import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx"; // npm i xlsx
import {
  FaCloudUploadAlt,
  FaFileExcel,
  FaImage,
  FaVideo,
  FaPaperPlane,
  FaChartBar,
  FaHistory,
  FaRedoAlt,
  FaTimes,
  FaArrowLeft,
  FaInfoCircle,
  FaUsers,
  FaCheckCircle,
  FaExclamationCircle,
  FaUserCheck,
  FaTrashAlt,
  FaListUl,
  FaLayerGroup,
  FaPlus,
  FaSyncAlt,
  FaDownload,
  FaCalendarAlt,
} from "react-icons/fa";
import DataTable from "../../common/Table/DataTable";
import {
  getApiError,
  getActiveRecipients,
  getInactiveRecipients,
  importRecipients,
  enableRecipients,
  removeRecipients,
  getWhatsappTemplates,
  saveCardDesign,
  uploadBulkVideo,
  createBulkJob,
  getBulkJob,
  getBulkJobs,
  getBulkJobRecipients,
  toImageUrl,
} from "../../../api/adminService"; // adjust path to your service file
import "./UploadShare.css";

/* ------------------------------------------------------------------
   Upload & Share - connected to the same API as Custom+
   view = "main"   -> form + ACTIVE recipients      GET  api/admin/recipients/active
          "status" -> Sent Report (all jobs)        GET  api/admin/bulk-jobs
          "past"   -> Record List (all jobs)        GET  api/admin/bulk-jobs
          "receiver" -> sends of one receiver
          "resend" -> INACTIVE users (enable/remove) GET api/admin/recipients/inactive
------------------------------------------------------------------- */

// value = number sent to api/admin/whatsapp-templates?templateType=..&sendType=..  (same as Custom+)
const TEMPLATE_TYPES = [
  { value: "1", label: "Utility" },
  { value: "2", label: "Marketing" },
];
const IMAGE_TYPES = [
  { value: "1", label: "Only Text" },
  { value: "2", label: "Text + Image" },
  { value: "3", label: "Text + Video" },
  { value: "4", label: "Text + Document" },
];

// api/admin/cards needs: Invitation | Greeting | Certificate
const CARD_TEMPLATE_TYPE = "Greeting";
// api/admin/bulk-jobs channel: Email | WhatsApp | Both
// no template parameters filled -> Email only, parameters filled -> Email + WhatsApp (Both)
const CHANNEL_EMAIL = "Email";
const CHANNEL_BOTH = "Both";
const MAX_FILE_MB = 5; // WhatsApp image limit (API limit is 10 MB)
const MAX_VIDEO_MB = 16; // WhatsApp video limit

// WhatsApp template parameters {{1}} .. {{4}}; {{1}} is always the user's name
const PARAM_MAX = 4;
const NAME_PARAM = 1;
const PARAM_REGEX = /\{\{\s*(\d+)\s*\}\}/g;
const getParamIndexes = (message) => {
  const found = new Set();
  String(message || "").replace(PARAM_REGEX, (m, n) => {
    found.add(Number(n));
    return m;
  });
  return [...found].filter((n) => n >= 1 && n <= PARAM_MAX).sort((a, b) => a - b);
};
const fillMessage = (message, params) =>
  String(message || "").replace(PARAM_REGEX, (m, n) => {
    const v = params[Number(n) - 1];
    return v && v.trim() ? v : m;
  });

// uploaded file -> what api/admin/cards + bulk-jobs expect (PNG / JPG / PDF only)
const getFileKind = (file) => {
  const type = String(file?.type || "").toLowerCase();
  const name = String(file?.name || "").toLowerCase();
  if (type === "image/png" || name.endsWith(".png")) return { format: "PNG", outputType: "Image" };
  if (type === "image/jpeg" || /\.(jpe?g)$/.test(name)) return { format: "JPG", outputType: "Image" };
  if (type === "application/pdf" || name.endsWith(".pdf")) return { format: "PDF", outputType: "PDF" };
  return null;
};

// Only Text and Text + Video sends do not need a file, but api/admin/bulk-jobs still wants a cardDesignId.
// A 1x1 transparent PNG is saved once as a design (POST api/admin/cards) and its id is reused.
const PLACEHOLDER_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=";
const placeholderKey = () => {
  let uid = "anon";
  try {
    uid = JSON.parse(localStorage.getItem("user") || "{}")?.userId || "anon";
  } catch {
    /* ignore */
  }
  return `us-placeholder-design:${uid}`;
};
const getPlaceholderDesignId = async (forceNew = false) => {
  const key = placeholderKey();
  if (!forceNew) {
    const cached = Number(localStorage.getItem(key));
    if (cached > 0) return cached;
  }
  const bin = atob(PLACEHOLDER_PNG);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  const design = await saveCardDesign({
    blob: new Blob([bytes], { type: "image/png" }),
    designName: "text-only",
    fileName: "text-only.png",
    templateType: CARD_TEMPLATE_TYPE,
    uploadFormat: "PNG",
    outputFormat: "PNG",
    format: "png",
  });
  localStorage.setItem(key, String(design.cardDesignId));
  return design.cardDesignId;
};

const toLocalInputValue = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const formatDateTime = (v) => {
  if (!v) return "-";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString();
};

const exportExcel = (rows, fileName) => {
  const sheet = XLSX.utils.json_to_sheet(rows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Sheet1");
  XLSX.writeFile(book, fileName);
};

// headings must match the backend importer (Name required; Email or Mobile required per row)
const downloadSampleExcel = () => {
  const sheet = XLSX.utils.aoa_to_sheet([["Name", "Email", "Mobile", "GroupName", "Text1", "Text2", "Text3", "Text4"]]);
  sheet["!cols"] = [{ wch: 20 }, { wch: 26 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Sheet1");
  XLSX.writeFile(book, "sample-data.xlsx");
};

const recipientExport = (rows) =>
  rows.map((r) => ({ Name: r.name, Email: r.email, Mobile: r.mobile, GroupName: r.groupName, Text1: r.text1, Text2: r.text2, Text3: r.text3, Text4: r.text4 }));

/* ---------- small shared pieces ---------- */
const PageTitle = ({ icon, subtitle, children, onBack }) => (
  <div className="us-title-row">
    <div className="us-title-left">
      <span className="us-title-icon">{icon}</span>
      <div>
        <h2 className="us-title">{children}</h2>
        {subtitle && <p className="us-sub">{subtitle}</p>}
      </div>
    </div>
    {onBack && (
      <button type="button" className="us-btn us-btn-outline" onClick={onBack}>
        <FaArrowLeft /> <span>Back</span>
      </button>
    )}
  </div>
);

const Msg = ({ msg }) =>
  msg?.text ? (
    <div className={`us-status ${msg.type || ""}`} role="status">
      {msg.type === "ok" ? <FaCheckCircle /> : msg.type === "error" ? <FaExclamationCircle /> : <FaSyncAlt className="us-spin" />}
      <span>{msg.text}</span>
    </div>
  ) : null;

// header checkbox + row checkboxes (selection kept in the parent)
const useSelectColumn = (rows, selected, setSelected, key = "id") =>
  useMemo(
    () => ({
      id: "select",
      enableSorting: false,
      header: () => (
        <label className="us-check-head">
          <input
            type="checkbox"
            checked={rows.length > 0 && selected.size === rows.length}
            onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r[key])) : new Set())}
          />
          Select All
        </label>
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={selected.has(row.original[key])}
          onChange={() =>
            setSelected((prev) => {
              const next = new Set(prev);
              next.has(row.original[key]) ? next.delete(row.original[key]) : next.add(row.original[key]);
              return next;
            })
          }
        />
      ),
      meta: { width: "130px", className: "text-center" },
    }),
    [rows, selected, setSelected, key]
  );

const srNo = {
  id: "srNo",
  header: "Sr. No.",
  enableSorting: false,
  cell: ({ row }) => row.index + 1,
  meta: { width: "90px", className: "text-center" },
};

/* ---------- sent records (every user of every bulk job) ---------- */

// status text -> ok / err / wait / none
const statusKind = (st) => {
  const v = String(st || "").trim();
  if (!v) return "none";
  if (/^(sent|success|complete|deliver|done|read)/i.test(v)) return "ok";
  if (/(fail|error|cancel|reject|invalid)/i.test(v)) return "err";
  return "wait";
};

// one record -> "ok" (delivered) | "err" (failed) | "wait" (pending)
const recordKind = (r) => {
  const k = statusKind(r.status);
  if (k !== "none") return k;
  const parts = [statusKind(r.emailStatus), statusKind(r.whatsappStatus)];
  if (parts.includes("err")) return "err";
  if (parts.includes("ok")) return "ok";
  return "wait";
};

// text shown in "Response Msg": error, otherwise the Email / WhatsApp result
const responseMsg = (r) => {
  if (r.error) return r.error;
  const parts = [];
  if (r.emailStatus) parts.push(`Email: ${r.emailStatus}`);
  if (r.whatsappStatus) parts.push(`WhatsApp: ${r.whatsappStatus}`);
  return parts.length ? parts.join(", ") : r.status || "-";
};

// D:\...\wwwroot\generated\Ram.jpg -> /generated/Ram.jpg (same as Custom+)
const generatedUrl = (path) => {
  const p = String(path || "").replace(/\\/g, "/");
  const i = p.toLowerCase().indexOf("generated/");
  return i >= 0 ? `/${p.slice(i)}` : p;
};

// loads all jobs, then the users of every job (a few at a time)
const useSentRecords = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setMsg({ type: "", text: "" });
    try {
      const jobs = await getBulkJobs(); // GET api/admin/bulk-jobs
      const all = [];
      const queue = [...jobs];
      const worker = async () => {
        while (queue.length) {
          const job = queue.shift();
          try {
            const list = await getBulkJobRecipients(job.id); // GET api/admin/bulk-jobs/{id}/recipients
            list.forEach((r) => all.push({ ...r, jobId: job.id, jobDate: job.scheduledAtUtc || job.createdAt }));
          } catch (err) {
            console.error(err);
          }
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      // newest first
      all.sort((x, y) => new Date(y.processedAt || y.jobDate || 0) - new Date(x.processedAt || x.jobDate || 0));
      setRecords(all.map((r, i) => ({ ...r, rowKey: `${r.jobId}-${r.id}-${i}` })));
    } catch (err) {
      console.error(err);
      setMsg({ type: "error", text: getApiError(err, "Could not load sent records.") });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { records, loading, msg, reload: load };
};

// centered title with underline + round back button (same look on every sub page)
const ReportHead = ({ title, onBack }) => (
  <header className="us-head">
    <span className="us-head-spacer" aria-hidden="true" />
    <div className="us-head-title">
      <h2>{title}</h2>
      <span className="us-underline" />
    </div>
    <button type="button" className="us-back" onClick={onBack} aria-label="Back" title="Back">
      <FaArrowLeft />
    </button>
  </header>
);

const RefreshBtn = ({ onClick, loading }) => (
  <button type="button" className="us-btn us-btn-outline" onClick={onClick} disabled={loading}>
    <FaSyncAlt className={loading ? "us-spin" : ""} /> <span>Refresh</span>
  </button>
);

/* ================= SENT REPORT (Status) =================
   one row per receiver: Delivered / Failed / Total Sent                */
const SentReport = ({ onBack, onOpenReceiver }) => {
  const { records, loading, msg, reload } = useSentRecords();

  // group the records by receiver
  const receivers = useMemo(() => {
    const map = new Map();
    records.forEach((r) => {
      const key = String(r.id || r.mobile || r.email || r.name);
      if (!map.has(key)) map.set(key, { id: r.id || "-", key, name: r.name, delivered: 0, failed: 0, records: [] });
      const g = map.get(key);
      const kind = recordKind(r);
      if (kind === "ok") g.delivered += 1;
      if (kind === "err") g.failed += 1;
      g.records.push(r);
    });
    return [...map.values()].map((g) => ({ ...g, total: g.delivered + g.failed }));
  }, [records]);

  const totalDelivered = receivers.reduce((n, g) => n + g.delivered, 0);
  const totalFailed = receivers.reduce((n, g) => n + g.failed, 0);

  const columns = useMemo(
    () => [
      srNo,
      { accessorKey: "id", header: "Receiver ID", meta: { width: "170px", className: "text-center" } },
      { accessorKey: "name", header: "Name", meta: { width: "260px", className: "text-center" } },
      { accessorKey: "delivered", header: "Delivered", meta: { width: "130px", className: "text-center" } },
      { accessorKey: "failed", header: "Failed", meta: { width: "110px", className: "text-center" } },
      {
        accessorKey: "total",
        header: "Total Sent",
        cell: ({ getValue, row }) => (
          <button type="button" className="us-link" onClick={() => onOpenReceiver(row.original)}>
            {getValue()}
          </button>
        ),
        meta: { width: "130px", className: "text-center" },
      },
    ],
    [onOpenReceiver]
  );

  return (
    <div className="us-panel us-report">
      <ReportHead title="Sent Report" onBack={onBack} />
      <div className="us-pills">
        <span className="us-pill us-pill-blue">Total Users: {receivers.length}</span>
        <span className="us-pill us-pill-green">Total Delivered: {totalDelivered}</span>
        <span className="us-pill us-pill-red">Total Failed: {totalFailed}</span>
      </div>
      <div className="us-actions us-actions-end">
        <RefreshBtn onClick={reload} loading={loading} />
      </div>
      <Msg msg={msg} />
      {loading ? <p className="us-loading">Loading...</p> : <DataTable columns={columns} data={receivers} />}
    </div>
  );
};

/* ================= RECEIVER DETAILS (Total Sent link) ================= */
const ReceiverDetails = ({ receiver, onBack }) => {
  const rows = receiver.records;
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const selectCol = useSelectColumn(rows, selected, setSelected, "rowKey");
  const columns = useMemo(
    () => [
      selectCol,
      srNo,
      { accessorKey: "name", header: "Name", meta: { width: "220px", className: "text-center" } },
      { accessorKey: "email", header: "Email Id", meta: { width: "280px", className: "text-center" } },
      { accessorKey: "mobile", header: "WhatsApp No.", meta: { width: "170px", className: "text-center" } },
      {
        id: "result",
        header: "Status",
        accessorFn: (r) => responseMsg(r),
        meta: { width: "240px", className: "text-center" },
      },
      {
        id: "date",
        header: "Send Date",
        accessorFn: (r) => r.processedAt || r.jobDate || "",
        cell: ({ row }) => formatDateTime(row.original.processedAt || row.original.jobDate),
        meta: { width: "170px", className: "text-center" },
      },
    ],
    [selectCol]
  );

  // Enable Users: make the ticked receivers Active again (POST api/admin/recipients/bulk/enable)
  const handleEnable = async () => {
    if (busy) return;
    const ids = [...new Set(rows.filter((r) => selected.has(r.rowKey)).map((r) => Number(r.id)))].filter((n) => n > 0);
    if (!ids.length) return setMsg({ type: "error", text: "Please select at least one user." });
    try {
      setBusy(true);
      setMsg({ type: "", text: "" });
      const { enabled } = await enableRecipients(ids);
      setSelected(new Set());
      setMsg({ type: "ok", text: `${enabled} user${enabled === 1 ? "" : "s"} enabled.` });
    } catch (err) {
      console.error(err);
      setMsg({ type: "error", text: getApiError(err, "Could not enable users.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="us-panel us-report">
      <ReportHead title="Details" onBack={onBack} />
      <div className="us-actions">
        <button type="button" className="us-btn us-btn-success" onClick={handleEnable} disabled={busy}>
          <FaUserCheck /> {busy ? "Enabling..." : "Enable Users"}
        </button>
        <button
          type="button"
          className="us-btn us-btn-primary"
          disabled={!rows.length}
          onClick={() =>
            exportExcel(
              rows.map((r) => ({ Name: r.name, Email: r.email, Mobile: r.mobile, Status: responseMsg(r), SendDate: formatDateTime(r.processedAt || r.jobDate) })),
              "details.xlsx"
            )
          }
        >
          <FaFileExcel /> Export to Excel
        </button>
      </div>
      <Msg msg={msg} />
      <DataTable columns={columns} data={rows} />
    </div>
  );
};

/* ================= RECORD LIST (Past Records) =================
   every message sent: Name, Email, WhatsApp, Response Msg, Send Date, Image */
const RecordList = ({ onBack }) => {
  const { records, loading, msg, reload } = useSentRecords();
  const [selected, setSelected] = useState(new Set());

  const selectCol = useSelectColumn(records, selected, setSelected, "rowKey");
  const columns = useMemo(
    () => [
      selectCol,
      srNo,
      { accessorKey: "name", header: "Name", meta: { width: "170px", className: "text-center" } },
      { accessorKey: "email", header: "Email Id", meta: { width: "230px", className: "text-center" } },
      { accessorKey: "mobile", header: "WhatsApp No.", meta: { width: "160px", className: "text-center" } },
      {
        id: "response",
        header: "Response Msg",
        accessorFn: (r) => responseMsg(r),
        meta: { width: "220px", className: "text-center" },
      },
      {
        id: "date",
        header: "Send Date",
        accessorFn: (r) => r.processedAt || r.jobDate || "",
        cell: ({ row }) => formatDateTime(row.original.processedAt || row.original.jobDate),
        meta: { width: "170px", className: "text-center" },
      },
      {
        id: "image",
        header: "Image",
        enableSorting: false,
        cell: ({ row }) => {
          const path = row.original.filePath;
          if (!path) return "-";
          const url = toImageUrl(generatedUrl(path));
          if (/\.(mp4|3gp)$/i.test(path))
            return <a href={url} target="_blank" rel="noreferrer" className="us-link">Video</a>;
          return /\.pdf$/i.test(path) ? (
            <a href={url} target="_blank" rel="noreferrer" className="us-link">PDF</a>
          ) : (
            <a href={url} target="_blank" rel="noreferrer">
              <img src={url} alt="" className="us-thumb" />
            </a>
          );
        },
        meta: { width: "110px", className: "text-center" },
      },
    ],
    [selectCol]
  );

  const exportRows = (selected.size ? records.filter((r) => selected.has(r.rowKey)) : records).map((r) => ({
    Name: r.name,
    Email: r.email,
    Mobile: r.mobile,
    Response: responseMsg(r),
    SendDate: formatDateTime(r.processedAt || r.jobDate),
  }));

  return (
    <div className="us-panel us-report">
      <ReportHead title="Record List" onBack={onBack} />
      <div className="us-actions">
        <button type="button" className="us-btn us-btn-success" disabled={!records.length} onClick={() => exportExcel(exportRows, "record-list.xlsx")}>
          <FaFileExcel /> Export to Excel
        </button>
        <RefreshBtn onClick={reload} loading={loading} />
      </div>
      <Msg msg={msg} />
      {loading ? <p className="us-loading">Loading...</p> : <DataTable columns={columns} data={records} />}
    </div>
  );
};

/* ================= RESEND RECORDS (Details: disabled users) ================= */
const ResendRecords = ({ onBack }) => {
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null); // "enable" | "remove"
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await getInactiveRecipients()); // GET api/admin/recipients/inactive
      setSelected(new Set());
    } catch (err) {
      console.error(err);
      setMsg({ type: "error", text: getApiError(err, "Could not load records.") });
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const selectCol = useSelectColumn(rows, selected, setSelected);
  const columns = useMemo(
    () => [
      selectCol,
      srNo,
      { accessorKey: "name", header: "Name", meta: { width: "220px", className: "text-center" } },
      { accessorKey: "email", header: "Email Id", meta: { width: "290px", className: "text-center" } },
      { accessorKey: "mobile", header: "WhatsApp No.", meta: { width: "190px", className: "text-center" } },
    ],
    [selectCol]
  );

  const handleEnable = async () => {
    if (busy) return;
    if (!selected.size) return setMsg({ type: "error", text: "Please select at least one user." });
    try {
      setBusy("enable");
      setMsg({ type: "", text: "" });
      const { enabled } = await enableRecipients([...selected]);
      await load();
      setMsg({ type: "ok", text: `${enabled} user${enabled === 1 ? "" : "s"} enabled. They are back in Upload & Share.` });
    } catch (err) {
      console.error(err);
      setMsg({ type: "error", text: getApiError(err, "Could not enable users.") });
    } finally {
      setBusy(null);
    }
  };

  const handleRemove = async () => {
    if (busy) return;
    if (!selected.size) return setMsg({ type: "error", text: "Please select at least one user." });
    if (!window.confirm(`Remove ${selected.size} selected user(s)? This cannot be undone.`)) return;
    try {
      setBusy("remove");
      setMsg({ type: "", text: "" });
      const { deleted, inUse, warning } = await removeRecipients([...selected]);
      await load();
      setMsg({
        type: inUse > 0 ? "error" : "ok",
        text: `${deleted} user${deleted === 1 ? "" : "s"} removed.` + (inUse > 0 ? ` ${warning || `${inUse} could not be removed (used in a pending job).`}` : ""),
      });
    } catch (err) {
      console.error(err);
      setMsg({ type: "error", text: getApiError(err, "Could not remove users.") });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="us-panel us-report">
      <ReportHead title="Details" onBack={onBack} />
      <div className="us-actions">
        <button type="button" className="us-btn us-btn-success" onClick={handleEnable} disabled={!!busy}>
          <FaUserCheck /> {busy === "enable" ? "Enabling..." : "Enable Users"}
        </button>
        <button type="button" className="us-btn us-btn-primary" onClick={() => exportExcel(recipientExport(rows), "inactive-users.xlsx")} disabled={!rows.length}>
          <FaFileExcel /> Export to Excel
        </button>
        <button type="button" className="us-btn us-btn-danger" onClick={handleRemove} disabled={!!busy}>
          <FaTrashAlt /> {busy === "remove" ? "Removing..." : "Remove Users"}
        </button>
        <RefreshBtn onClick={load} loading={loading} />
      </div>
      <Msg msg={msg} />
      {loading ? <p className="us-loading">Loading...</p> : <DataTable columns={columns} data={rows} />}
    </div>
  );
};

/* ================= MAIN: Upload & Share ================= */
const UploadShare = () => {
  const [view, setView] = useState("main");
  const [receiver, setReceiver] = useState(null); // receiver opened from Sent Report

  const [templateType, setTemplateType] = useState("");
  const [imageType, setImageType] = useState("");
  const [whatsappTemplate, setWhatsappTemplate] = useState("");
  const [params, setParams] = useState(["", "", "", ""]); // values for {{1}}..{{4}}
  const [scheduleDate, setScheduleDate] = useState("");

  const [templates, setTemplates] = useState([]);
  const [tplLoading, setTplLoading] = useState(false);

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [selected, setSelected] = useState(new Set());
  const [excelFile, setExcelFile] = useState(null);
  const [mediaFile, setMediaFile] = useState(null);
  const [videoFile, setVideoFile] = useState(null); // Text + Video only
  const [status, setStatus] = useState({ type: "", text: "" }); // import / send messages
  const [sending, setSending] = useState(false);

  const excelRef = useRef(null);
  const mediaRef = useRef(null);
  const videoRef = useRef(null);
  const pollRef = useRef(0);

  // ---------- Active recipients (GET api/admin/recipients/active) ----------
  const loadUsers = useCallback(async () => {
    const list = await getActiveRecipients();
    setUsers(list);
    return list;
  }, []);

  useEffect(() => {
    if (view !== "main") return;
    setUsersLoading(true);
    loadUsers()
      .catch((err) => {
        console.error(err);
        setStatus({ type: "error", text: getApiError(err, "Could not load users.") });
      })
      .finally(() => setUsersLoading(false));
  }, [view, loadUsers]);

  // ---------- WhatsApp templates (GET api/admin/whatsapp-templates) ----------
  useEffect(() => {
    if (!templateType || !imageType) {
      setTemplates([]);
      return undefined;
    }
    let cancelled = false;
    setTplLoading(true);
    getWhatsappTemplates({ templateType, sendType: imageType })
      .then((list) => !cancelled && setTemplates(list))
      .catch((err) => {
        if (cancelled) return;
        console.error(err);
        setTemplates([]);
        setStatus({ type: "error", text: getApiError(err, "Could not load WhatsApp templates.") });
      })
      .finally(() => !cancelled && setTplLoading(false));
    return () => {
      cancelled = true;
    };
  }, [templateType, imageType]);

  const selectedTemplate = useMemo(() => templates.find((t) => t.name === whatsappTemplate) || null, [templates, whatsappTemplate]);
  const paramIndexes = useMemo(() => getParamIndexes(selectedTemplate?.message), [selectedTemplate]);
  const inputIndexes = useMemo(() => paramIndexes.filter((n) => n !== NAME_PARAM), [paramIndexes]);

  useEffect(() => {
    setParams(["", "", "", ""]);
  }, [whatsappTemplate]);

  // WhatsApp is added only when a template is chosen AND all its parameters are filled
  const whatsappReady = useMemo(
    () => !!selectedTemplate && inputIndexes.every((n) => (params[n - 1] || "").trim()),
    [selectedTemplate, inputIndexes, params]
  );
  const channelLabel = whatsappReady ? "Email + WhatsApp" : "Email only";

  const previewName = useMemo(() => String(users.find((u) => selected.has(u.id))?.name || "").trim(), [users, selected]);
  const previewText = useMemo(
    () => fillMessage(selectedTemplate?.message, params.map((v, i) => (i === NAME_PARAM - 1 ? previewName : v))),
    [selectedTemplate, params, previewName]
  );
  const setParam = (i, v) => setParams((prev) => prev.map((x, idx) => (idx === i ? v : x)));

  const selectCol = useSelectColumn(users, selected, setSelected);
  const columns = useMemo(
    () => [
      selectCol,
      srNo,
      { accessorKey: "name", header: "Name", meta: { width: "220px" } },
      { accessorKey: "email", header: "Email Id", meta: { width: "300px" } },
      { accessorKey: "mobile", header: "WhatsApp No.", meta: { width: "200px" } },
    ],
    [selectCol]
  );

  // ---------- Add = upload the Excel to the API, then reload (POST api/admin/recipients/import) ----------
  const handleAdd = async () => {
    if (!excelFile) return setStatus({ type: "error", text: "Choose an Excel file first." });
    try {
      setStatus({ type: "", text: "" });
      const { inserted, duplicates, invalid, errors } = await importRecipients(excelFile);
      await loadUsers();
      setSelected(new Set());
      setExcelFile(null);
      if (excelRef.current) excelRef.current.value = "";

      let text = `${inserted} imported, ${duplicates} duplicate, ${invalid} invalid.`;
      if (errors.length) text += ` ${errors.slice(0, 3).join(" ")}${errors.length > 3 ? ` (+${errors.length - 3} more)` : ""}`;
      setStatus({ type: inserted > 0 ? "ok" : "error", text });
    } catch (err) {
      console.error(err);
      setStatus({ type: "error", text: getApiError(err, "Import failed.") });
    }
  };

  // ---------- watch the job until the server has sent everything ----------
  const isActiveStatus = (st) => !/^(complete|success|sent|done|fail|cancel|error|partial)/i.test(String(st || ""));
  const trackJob = async (id) => {
    const token = ++pollRef.current;
    const deadline = Date.now() + 5 * 60 * 1000;
    let job = null;
    while (Date.now() < deadline && token === pollRef.current) {
      try {
        job = await getBulkJob(id);
      } catch {
        job = null;
      }
      if (job && !isActiveStatus(job.status)) break;
      if (job) setStatus({ type: "", text: `Processing: ${job.sent + job.failed} of ${job.total} done (${job.sent} sent, ${job.failed} failed)...` });
      await new Promise((r) => setTimeout(r, 3000));
    }
    if (token !== pollRef.current || !job) return;
    if (isActiveStatus(job.status)) {
      setStatus({ type: "", text: `Still processing on the server (${job.sent + job.failed} of ${job.total} done). Check Status later.` });
    } else if (job.failed === 0 && job.total > 0) {
      setStatus({ type: "ok", text: `Done: ${job.sent} of ${job.total} sent.` });
    } else {
      setStatus({ type: "error", text: `${job.sent} sent, ${job.failed} failed of ${job.total}. Open Status for the reason.` });
    }
  };

  // ---------- Send: upload the file (POST api/admin/cards) -> queue the job (POST api/admin/bulk-jobs) ----------
  const handleSend = async () => {
    if (sending) return;
    const ids = [...selected].map(Number).filter((n) => n > 0);
    const sendType = Number(imageType) || 0; // 1 text, 2 image, 3 video, 4 document

    // template + parameters are optional: nothing filled -> mail only, filled -> mail + WhatsApp
    // Only Text / Text + Video (WhatsApp) need NO file: text is sent as it is, video is the one configured on the server
    const fileNotNeeded = whatsappReady && (sendType === 1 || sendType === 3);
    if (!mediaFile && !fileNotNeeded) {
      return setStatus({
        type: "error",
        text: sendType === 4 && whatsappReady ? "Please choose the image / PDF to send as a document." : "Please choose an image / PDF file.",
      });
    }
    if (!ids.length) return setStatus({ type: "error", text: "Tick at least one user first." });

    let kind = null;
    if (mediaFile) {
      kind = getFileKind(mediaFile);
      if (!kind) return setStatus({ type: "error", text: "Only PNG, JPG or PDF files can be sent." });
      if (mediaFile.size > MAX_FILE_MB * 1024 * 1024) return setStatus({ type: "error", text: `File size should be a maximum of ${MAX_FILE_MB} MB.` });
    }

    // optional video for Text + Video (without one, the server sends its configured video)
    const useVideo = whatsappReady && sendType === 3 && !!videoFile;
    if (useVideo) {
      const isMp4 = videoFile.type === "video/mp4" || /\.mp4$/i.test(videoFile.name);
      if (!isMp4) return setStatus({ type: "error", text: "Only an MP4 video can be sent." });
      if (videoFile.size > MAX_VIDEO_MB * 1024 * 1024) return setStatus({ type: "error", text: `Video size should be a maximum of ${MAX_VIDEO_MB} MB.` });
    }

    let scheduledAt;
    if (scheduleDate) {
      const when = new Date(scheduleDate);
      if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now() + 60 * 1000)
        return setStatus({ type: "error", text: "Schedule Date must be in the future." });
      scheduledAt = when.toISOString();
    }

    const sendWhatsapp = whatsappReady;
    const parameterValues = {};
    if (sendWhatsapp) {
      inputIndexes.forEach((n) => {
        parameterValues[String(n)] = (params[n - 1] || "").trim();
      });
    }
    const templateId = sendWhatsapp ? Number(selectedTemplate.id) : 0;

    // Text + Document is sent as a PDF, everything else keeps the format of the chosen file
    const asPdf = sendWhatsapp && sendType === 4;
    const outputType = !kind ? "Image" : asPdf ? "PDF" : kind.outputType;
    const outputFormat = !kind ? "PNG" : asPdf ? "PDF" : kind.format;

    let videoUrl = "";
    const buildJob = (cardDesignId) => ({
      videoUrl,
      cardDesignId,
      templateId: templateId > 0 ? templateId : null,
      outputType,
      outputFormat,
      channels: sendWhatsapp ? CHANNEL_BOTH : CHANNEL_EMAIL,
      recipientIds: ids,
      parameterValues,
      scheduledAt,
    });

    try {
      setSending(true);
      let job;

      if (useVideo) {
        setStatus({ type: "", text: "Uploading video..." });
        videoUrl = await uploadBulkVideo(videoFile); // POST api/admin/videos
        if (!videoUrl) throw new Error("The video upload did not return a link. Please try again.");
      }

      if (kind) {
        setStatus({ type: "", text: "Uploading file..." });
        const design = await saveCardDesign({
          blob: mediaFile,
          designName: mediaFile.name.replace(/\.[^.]+$/, "") || "upload",
          fileName: mediaFile.name,
          templateType: CARD_TEMPLATE_TYPE,
          uploadFormat: kind.format,
          outputFormat,
          format: kind.format.toLowerCase(),
        });
        setStatus({ type: "", text: `Queueing for ${ids.length} user${ids.length === 1 ? "" : "s"}...` });
        job = await createBulkJob(buildJob(design.cardDesignId));
      } else {
        // no file: use the saved 1x1 placeholder design (recreated once if it was deleted)
        setStatus({ type: "", text: `Queueing for ${ids.length} user${ids.length === 1 ? "" : "s"}...` });
        try {
          job = await createBulkJob(buildJob(await getPlaceholderDesignId()));
        } catch (err) {
          if (err?.response && err.response.status < 500) {
            job = await createBulkJob(buildJob(await getPlaceholderDesignId(true)));
          } else {
            throw err;
          }
        }
      }

      const when = scheduledAt ? ` for ${new Date(scheduledAt).toLocaleString()}` : "";
      setStatus({
        type: "ok",
        text: `${ids.length} user${ids.length === 1 ? "" : "s"} queued${when} (${sendWhatsapp ? "Email + WhatsApp" : "Email only"}).`,
      });
      setSelected(new Set());
      setMediaFile(null);
      setVideoFile(null);
      if (mediaRef.current) mediaRef.current.value = "";
      if (videoRef.current) videoRef.current.value = "";

      if (!scheduledAt && job?.jobId) trackJob(job.jobId); // not for scheduled sends
    } catch (err) {
      console.error(err);
      const text = err?.response ? getApiError(err, "Request failed.") : err?.message || "Request failed.";
      setStatus({ type: "error", text });
    } finally {
      setSending(false);
    }
  };

  // X = clear the ticked users and the chosen files
  const handleClear = () => {
    pollRef.current++;
    setSelected(new Set());
    setExcelFile(null);
    setMediaFile(null);
    setVideoFile(null);
    setStatus({ type: "", text: "" });
    if (excelRef.current) excelRef.current.value = "";
    if (mediaRef.current) mediaRef.current.value = "";
    if (videoRef.current) videoRef.current.value = "";
  };

  const openReceiver = (r) => {
    setReceiver(r);
    setView("receiver");
  };

  if (view === "status")
    return (
      <div className="us-wrap">
        <SentReport onBack={() => setView("main")} onOpenReceiver={openReceiver} />
      </div>
    );
  if (view === "receiver" && receiver)
    return (
      <div className="us-wrap">
        <ReceiverDetails receiver={receiver} onBack={() => setView("status")} />
      </div>
    );
  if (view === "past")
    return (
      <div className="us-wrap">
        <RecordList onBack={() => setView("main")} />
      </div>
    );
  if (view === "resend")
    return (
      <div className="us-wrap">
        <ResendRecords onBack={() => setView("main")} />
      </div>
    );

  return (
    <div className="us-wrap">
      <div className="us-panel">
        <PageTitle icon={<FaCloudUploadAlt />} subtitle="Upload an Excel list and share text, images, PDFs or videos on WhatsApp">Upload &amp; Share</PageTitle>

        <div className="us-form">
          <div className="us-grid-3">
            <div className="us-field">
              <label>
                <FaLayerGroup /> Select Template Type
              </label>
              <select
                value={templateType}
                onChange={(e) => {
                  setTemplateType(e.target.value);
                  setWhatsappTemplate("");
                }}
              >
                <option value="">-- Select Type --</option>
                {TEMPLATE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div className="us-field">
              <label>
                <FaImage /> Select Image / Video Type
              </label>
              <select
                value={imageType}
                onChange={(e) => {
                  setImageType(e.target.value);
                  setWhatsappTemplate("");
                }}
              >
                <option value="">-- Select Type --</option>
                {IMAGE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div className="us-field">
              <label>
                <FaListUl /> Select WhatsApp Template
              </label>
              <select value={whatsappTemplate} onChange={(e) => setWhatsappTemplate(e.target.value)} disabled={!templateType || !imageType || tplLoading}>
                <option value="">
                  {!templateType || !imageType ? "-- Select both types first --" : tplLoading ? "Loading..." : templates.length ? "-- Select Template --" : "No templates found"}
                </option>
                {templates.map((t) => (
                  <option key={t.id} value={t.name}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>

          {selectedTemplate && (
            <div className="us-tpl">
              <div className="us-preview">{previewText}</div>
              {inputIndexes.length > 0 && (
                <div className="us-params">
                  {inputIndexes.map((n) => (
                    <div className="us-field" key={n}>
                      <label>Parameter {`{{${n}}}`}</label>
                      <input type="text" value={params[n - 1]} onChange={(e) => setParam(n - 1, e.target.value)} placeholder={`Value for {{${n}}}`} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="us-upload-row">
            <div className="us-field">
              <label>
                <FaFileExcel /> Upload Excel
              </label>
              <div className="us-inline">
                <input ref={excelRef} type="file" accept=".xlsx" onChange={(e) => setExcelFile(e.target.files?.[0] || null)} />
                <button type="button" className="us-btn us-btn-primary" onClick={handleAdd}>
                  <FaPlus /> Add
                </button>
                <button type="button" className="us-btn us-btn-outline" onClick={downloadSampleExcel}>
                  <FaDownload /> <span>Sample</span>
                </button>
              </div>
            </div>
            <div className="us-field">
              {imageType === "3" ? (
                <>
                  <label>
                    <FaVideo /> Upload Video <small style={{ fontWeight: 400, color: "#6c757d" }}>(MP4, max {MAX_VIDEO_MB} MB - optional)</small>
                  </label>
                  <div className="us-inline">
                    <input ref={videoRef} type="file" accept="video/mp4,.mp4" onChange={(e) => setVideoFile(e.target.files?.[0] || null)} />
                    <button type="button" className="us-btn us-btn-primary" onClick={handleSend} disabled={sending}>
                      <FaPaperPlane /> {sending ? "Sending..." : "Send"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <label>
                    <FaImage /> Upload Image / PDF <small style={{ fontWeight: 400, color: "#6c757d" }}>(not needed for Only Text)</small>
                  </label>
                  <div className="us-inline">
                    <input ref={mediaRef} type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => setMediaFile(e.target.files?.[0] || null)} />
                    <button type="button" className="us-btn us-btn-primary" onClick={handleSend} disabled={sending}>
                      <FaPaperPlane /> {sending ? "Sending..." : "Send"}
                    </button>
                  </div>
                </>
              )}
            </div>
            <div className="us-field">
              <label>
                <FaCalendarAlt /> Schedule Date
              </label>
              <input type="datetime-local" className="us-date" min={toLocalInputValue(new Date())} value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} />
            </div>
          </div>

          <div className="us-note">
            <div className="us-note-title">
              <FaInfoCircle /> Note
            </div>
            <ul>
              <li>Select a template and fill its parameters to send on Email + WhatsApp. Without parameters the file is sent on Email only.</li>
              <li>Only Text needs no file. Text + Video: choose an MP4 (max {MAX_VIDEO_MB} MB) or leave it empty to send the default video of the server. Image and Document need a PNG, JPG or PDF (max {MAX_FILE_MB} MB).</li>
              <li>Schedule Date is optional - leave it empty to send now. Use Text3 as a unique ID.</li>
            </ul>
          </div>

          <p className="us-channel">
            Send via: <b className={whatsappReady ? "both" : ""}>{channelLabel}</b>
          </p>

          <Msg msg={status} />

          <div className="us-actions">
            <button type="button" className="us-btn us-btn-success" onClick={() => setView("status")}>
              <FaChartBar /> Status
            </button>
            <button type="button" className="us-btn us-btn-outline" onClick={() => setView("past")}>
              <FaHistory /> Past Records
            </button>
            <button type="button" className="us-btn us-btn-outline" onClick={() => setView("resend")}>
              <FaRedoAlt /> Resend Records
            </button>
            <button type="button" className="us-btn us-btn-outline" onClick={() => exportExcel(recipientExport(users), "upload-share.xlsx")} disabled={!users.length}>
              <FaFileExcel /> Export to Excel
            </button>
            <button type="button" className="us-btn us-btn-danger us-btn-icon" onClick={handleClear} aria-label="Clear" title="Clear">
              <FaTimes />
            </button>
          </div>
        </div>

        {usersLoading ? <p className="us-loading">Loading users...</p> : <DataTable columns={columns} data={users} />}
      </div>
    </div>
  );
};

export default UploadShare;
