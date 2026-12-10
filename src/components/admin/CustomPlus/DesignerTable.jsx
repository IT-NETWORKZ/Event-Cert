import React, { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx"; // npm i xlsx
import DataTable from "../../common/Table/DataTable";
import "../../../css/DesignerTable.css";
import { useNavigate } from "react-router-dom";
import { useCanvas } from "../../../context/CanvasContext"; // same context FabricCanvas uses (adjust path if needed)
import { getApiError, getActiveRecipients, disableRecipients, getWhatsappTemplates, createBulkJob, getBulkJob, getBulkJobRecipients, importRecipients, saveCardDesign, setRecipientStatus, toImageUrl } from "../../../api/adminService"; // adjust path to your service file
import DraftModal from "../CustomPlus/DraftModal/DraftModal";

// Demo rows shown until the first Excel file is added
export const SAMPLE_ROWS = [
  { id: 1, isSample: true, name: "Rahul Patil", email: "rahul@gmail.com", mobile: "9876543210", text1: "VIP", text2: "Pune", text3: "A1", groupName: "Group A" },
  { id: 2, isSample: true, name: "Sneha Joshi", email: "sneha@gmail.com", mobile: "9123456780", text1: "Guest", text2: "Nashik", text3: "B2", groupName: "Group B" },
  { id: 3, isSample: true, name: "Rahul Patil", email: "rahul.p@gmail.com", mobile: "9988776655", text1: "Guest", text2: "Mumbai", text3: "C3", groupName: "" },
  { id: 4, isSample: true, name: "Amit Shah", email: "sneha@gmail.com", mobile: "9123456780", text1: "VIP", text2: "Pune", text3: "A4", groupName: "Group A" },
];

// value = number sent to api/admin/whatsapp-templates?templateType=..&sendType=..
const TEMPLATE_TYPES = [
  { value: "1", label: "Utility" },
  { value: "2", label: "Marketing" },
];
// same order / numbers as SEND_TYPES in the Add Template page – adjust if your numbers differ
const IMAGE_TYPES = [
  { value: "1", label: "Only Text" },
  { value: "2", label: "Text + Image" },
  { value: "3", label: "Text + Video" },
  { value: "4", label: "Text + Document" },
];

// WhatsApp template parameters: {{1}} .. {{4}}
const PARAM_MAX = 4;
const PARAM_REGEX = /\{\{\s*(\d+)\s*\}\}/g;

// which of {{1}}..{{4}} the message uses, e.g. [1, 2]
const getParamIndexes = (message) => {
  const found = new Set();
  String(message || "").replace(PARAM_REGEX, (match, n) => {
    found.add(Number(n));
    return match;
  });
  return [...found].filter((n) => n >= 1 && n <= PARAM_MAX).sort((a, b) => a - b);
};

// message with the typed values put in (empty ones stay as {{n}})
const fillMessage = (message, params) =>
  String(message || "").replace(PARAM_REGEX, (match, n) => {
    const v = params[Number(n) - 1];
    return v && v.trim() ? v : match;
  });

// Example values shown under each parameter box. They are picked from the words around {{n}}
// in the template message, so every template gets sensible examples (works for any template).
const SUGGESTION_RULES = [
  { test: /(certificate|course|workshop|training|program|programme|participation|webinar|seminar|competition|event|exam|test)\b[^.]*$/, list: ["Python Workshop", "Web Development Training", "Annual Tech Fest 2026"] },
  { test: /(regards|thanks|thank you|sincerely|from|team|organi[sz]ed by|issued by)\W*$/, list: ["IT-Networkz Infosystem Pvt. Ltd.", "Team ITNetworkZ", "Admin Team"] },
  { test: /(date|dated|held on|on|from|till|until)\W*$/, list: ["10 Nov 2026", "15 Dec 2026", "01 Jan 2027"] },
  { test: /(venue|location|place|city|at|in)\W*$/, list: ["Nagpur", "Main Auditorium", "Pune"] },
  { test: /(amount|fee|fees|price|rs|inr|paid|payment|₹)\W*$/, list: ["500", "1500", "2999"] },
  { test: /(otp|code|id|number|no|ticket|certificate no|roll)\W*$/, list: ["CERT-2026-001", "123456", "A1024"] },
  { test: /(link|url|visit|website|click|download)\W*$/, list: ["https://certwala.com", "https://it-networkz.com"] },
  { test: /(mobile|phone|contact|call|whatsapp)\W*$/, list: ["9876543210", "9123456780"] },
  { test: /(email|e-mail|mail)\W*$/, list: ["info@it-networkz.com", "support@certwala.com"] },
  { test: /(dear|hi|hello|name)\W*$/, list: ["Rahul Patil", "Sneha Joshi"] },
];
const DEFAULT_SUGGESTIONS = ["Sample value", "Sample text 1", "Sample text 2"];

const getSuggestions = (message, n) => {
  const text = String(message || "");
  const idx = text.search(new RegExp("\\{\\{\\s*" + n + "\\s*\\}\\}"));
  if (idx < 0) return DEFAULT_SUGGESTIONS;
  // last ~45 characters before {{n}}, without other {{x}} markers
  const before = text.slice(Math.max(0, idx - 45), idx).replace(/\{\{\s*\d+\s*\}\}/g, " ").toLowerCase();
  const rule = SUGGESTION_RULES.find((r) => r.test.test(before.trim()));
  return rule ? rule.list : DEFAULT_SUGGESTIONS;
};

const chipStyle = {
  border: "1px dashed #93c5fd",
  background: "#eff6ff",
  color: "#1d4ed8",
  borderRadius: 999,
  fontSize: 12,
  padding: "2px 10px",
  cursor: "pointer",
};

// {{1}} is never typed: it is filled with the user's name from the table
const NAME_PARAM = 1;

const modalOverlayStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(15, 23, 42, 0.55)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 2000,
  padding: 16,
};
const modalBoxStyle = {
  background: "#fff",
  borderRadius: 14,
  width: "min(820px, 100%)",
  maxHeight: "85vh",
  display: "flex",
  flexDirection: "column",
  boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
};
const modalHeadStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "14px 18px",
  borderBottom: "1px solid #e5e7eb",
};
const modalBodyStyle = { padding: 16, overflowY: "auto", display: "grid", gap: 12 };
const tplCardStyle = {
  border: "1px solid #e5e7eb",
  borderRadius: 10,
  padding: "10px 14px",
  display: "flex",
  gap: 12,
  alignItems: "flex-start",
  justifyContent: "space-between",
};
const tplBadgeStyle = {
  display: "inline-block",
  background: "#eff6ff",
  color: "#1d4ed8",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 600,
  padding: "2px 8px",
  marginRight: 6,
};

const previewBoxStyle = {
  whiteSpace: "pre-wrap",
  background: "#f0fdf4",
  border: "1px solid #bbf7d0",
  borderRadius: 10,
  padding: "10px 14px",
  fontSize: 14,
  lineHeight: 1.5,
};
const paramGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
  gap: 12,
  marginTop: 10,
};

// "png" or "jpg" – the canvas export in the parent must use the same format
const IMAGE_FORMAT = "png";
// 1 = real canvas size. Keep files small (WhatsApp images max 5 MB, API limit 10 MB)
const EXPORT_MULTIPLIER = 1;
// api/admin/cards needs a TemplateType: Invitation | Greeting | Certificate
const CARD_TEMPLATE_TYPE = "Certificate";

// api/admin/bulk-jobs: channel used for the send (Email | WhatsApp | Both)
const JOB_CHANNELS = "WhatsApp";

// Date object -> value for <input type="datetime-local"> (local time, no seconds)
const toLocalInputValue = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const emptyForm = {
  excelFile: null,
  templateType: "",
  imageType: "",
  whatsappTemplate: "",
  scheduleDate: "", // local date + time, empty = send now
};

const emptyFilters = {
  duplicateName: false,
  duplicateEmail: false,
  duplicateMobile: false,
  groupName: false,
};

// Headings must match the backend importer (Name is required; Email or Mobile is required per row)
const downloadSampleExcel = () => {
  const sheet = XLSX.utils.aoa_to_sheet([["Name", "Email", "Mobile", "GroupName", "Text1", "Text2", "Text3", "Text4"]]);
  sheet["!cols"] = [{ wch: 20 }, { wch: 26 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Sample");
  XLSX.writeFile(book, "sample-data.xlsx");
};

// Returns a function that is true for rows whose value appears more than once
const buildDuplicateChecker = (rows, key) => {
  const counts = {};
  rows.forEach((r) => {
    const v = String(r[key] || "").trim().toLowerCase();
    if (v) counts[v] = (counts[v] || 0) + 1;
  });
  return (row) => counts[String(row[key] || "").trim().toLowerCase()] > 1;
};

// Replaces {{NAME}}, {{EMAIL}}, {{MOBILE}}, {{GROUPNAME}}, {{TEXT1}}..{{TEXT4}} in every text object
// of the canvas with the user's values. Returns a function that puts the original text back.
const fillPlaceholders = (canvas, row) => {
  const values = {
    NAME: row.name,
    EMAIL: row.email,
    MOBILE: row.mobile,
    GROUPNAME: row.groupName,
    TEXT1: row.text1,
    TEXT2: row.text2,
    TEXT3: row.text3,
    TEXT4: row.text4,
  };
  const originals = [];

  const walk = (objects) =>
    objects.forEach((obj) => {
      if (Array.isArray(obj._objects)) walk(obj._objects); // groups
      if (typeof obj.text !== "string") return;
      const next = obj.text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
        const v = values[key.toUpperCase()];
        return v === undefined || v === null ? match : String(v);
      });
      if (next !== obj.text) {
        originals.push([obj, obj.text]);
        obj.set("text", next);
      }
    });

  walk(canvas.getObjects());
  canvas.renderAll();

  return () => {
    originals.forEach(([obj, text]) => obj.set("text", text));
    canvas.renderAll();
  };
};

// "Rahul Patil" -> "Rahul Patil.png"; the same name again -> "Rahul Patil_2.png"
const uniqueFileName = (name, ext, used) => {
  const base =
    String(name || "user")
      .replace(/[\\/:*?"<>|]+/g, "_")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[. ]+$/, "") || "user";
  const key = base.toLowerCase();
  used[key] = (used[key] || 0) + 1;
  return used[key] === 1 ? `${base}.${ext}` : `${base}_${used[key]}.${ext}`;
};

/* The canvas comes from CanvasContext (set by FabricCanvas), so nothing needs to be passed in. */
const DesignerTable = ({
  rows = SAMPLE_ROWS,
  setRows = () => { },
  selectedIds = [],
  setSelectedIds = () => { },
}) => {
  const [form, setForm] = useState(emptyForm);
  const [filters, setFilters] = useState(emptyFilters);
  const [status, setStatus] = useState({ type: "", text: "" });
  const [draftOpen, setDraftOpen] = useState(false); // Draft popup
  const [disabling, setDisabling] = useState(false); // red X (disable ticked users)
  const [togglingId, setTogglingId] = useState(null); // row whose Active / Inactive button is updating

  const [saving, setSaving] = useState(null); // "image" | "pdf" | null
  const [savedFiles, setSavedFiles] = useState([]); // [{ name, url }] saved by the last Send
  const [generatedFiles, setGeneratedFiles] = useState([]); // [{ name, url }] made by the server (wwwroot/generated)
  const pollRef = useRef(0); // a new Send cancels the previous status polling
  const [templates, setTemplates] = useState([]); // WhatsApp templates for the chosen type + image type
  const [tplLoading, setTplLoading] = useState(false);
  const [params, setParams] = useState(["", "", "", ""]); // values for {{1}}..{{4}} ({{1}} is the user's name)

  // View All popup: every template from api/admin/whatsapp-templates
  const [viewAllOpen, setViewAllOpen] = useState(false);
  const [allTemplates, setAllTemplates] = useState([]);
  const [allLoading, setAllLoading] = useState(false);
  const [allError, setAllError] = useState("");
  const [allSearch, setAllSearch] = useState("");
  const canvas = useCanvas()?.canvas; // Fabric canvas of the active page

  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // Loads the ACTIVE recipients from the API (GET api/admin/recipients/active).
  // Disabled users move to the Retrieve Records page.
  const loadRecipients = () => getActiveRecipients();

  useEffect(() => {
    loadRecipients()
      .then((list) => {
        if (list.length) setRows(list);
      })
      .catch((err) => console.error(err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Loads the WhatsApp templates whenever Template Type and Image Type are both chosen
  useEffect(() => {
    const { templateType, imageType } = form;
    if (!templateType || !imageType) {
      setTemplates([]);
      return undefined;
    }

    let cancelled = false;
    setTplLoading(true);
    getWhatsappTemplates({ templateType, sendType: imageType })
      .then((list) => {
        if (!cancelled) setTemplates(list);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(err);
        setTemplates([]);
        setStatus({ type: "error", text: getApiError(err, "Could not load WhatsApp templates.") });
      })
      .finally(() => {
        if (!cancelled) setTplLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.templateType, form.imageType]);

  // selected template, the {{n}} it uses and the typed values (in order)
  const selectedTemplate = useMemo(
    () =>
      templates.find((t) => t.name === form.whatsappTemplate) ||
      allTemplates.find((t) => t.name === form.whatsappTemplate) ||
      null,
    [templates, allTemplates, form.whatsappTemplate]
  );
  const paramIndexes = useMemo(() => getParamIndexes(selectedTemplate?.message), [selectedTemplate]);
  // inputs shown to the user: everything except {{1}} (that one is the user's name)
  const inputIndexes = useMemo(() => paramIndexes.filter((n) => n !== NAME_PARAM), [paramIndexes]);

  // {{1}} shows the first ticked user's name; nothing ticked -> stays {{1}} (name not visible)
  const previewName = useMemo(() => {
    const row = rows.find((r) => selectedIds.includes(r.id));
    return String(row?.name || "").trim();
  }, [rows, selectedIds]);
  const previewParams = useMemo(
    () => params.map((v, i) => (i === NAME_PARAM - 1 ? previewName : v)),
    [params, previewName]
  );

  // new template chosen -> clear the typed values
  useEffect(() => {
    setParams(["", "", "", ""]);
  }, [form.whatsappTemplate]);

  const setParam = (index, value) =>
    setParams((prev) => prev.map((v, i) => (i === index ? value : v)));

  // Activate / deactivate one recipient
  const toggleStatus = async (row) => {
    if (row.isSample || togglingId !== null) return;
    const next = !row.isActive;
    setTogglingId(row.id);

    // flip the button label right away (rolled back below if the API fails)
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, isActive: next } : r)));

    try {
      await setRecipientStatus(row.id, next);
      if (!next) {
        // this list shows active users only: show "Inactive" for a moment, then the user moves to Past Records
        setTimeout(() => {
          setRows((prev) => prev.filter((r) => r.id !== row.id));
          setSelectedIds((prev) => prev.filter((id) => id !== row.id));
        }, 700);
      }
    } catch (err) {
      console.error(err);
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, isActive: !next } : r)));
      setStatus({ type: "error", text: getApiError(err, "Could not update status.") });
      window.scrollTo({ top: 0, behavior: "smooth" }); // the message is at the top of the page
    } finally {
      setTogglingId(null);
    }
  };

  // ---------- Red X button: disable the ticked users -> they move to Past Records ----------
  // POST api/admin/recipients/bulk/disable  { recipientIds: [..] }
  const handleDisableTicked = async () => {
    if (disabling) return;
    const ticked = rows.filter((r) => selectedIds.includes(r.id));
    if (!ticked.length) {
      setStatus({ type: "error", text: "Tick at least one user first, then click the red X." });
      return;
    }
    // demo rows are never sent to the API
    const ids = ticked.filter((r) => !r.isSample).map((r) => r.id);
    if (!ids.length) {
      setStatus({ type: "error", text: "Sample rows cannot be disabled. Upload your Excel file and click Add first." });
      return;
    }
    try {
      setDisabling(true);
      setStatus({ type: "", text: "" });
      const { disabled } = await disableRecipients(ids);
      const list = await loadRecipients();
      setRows(list);
      setSelectedIds([]);
      setStatus({
        type: "ok",
        text: `${disabled} user${disabled === 1 ? "" : "s"} moved to Past Records. Enable them there to bring them back.`,
      });
    } catch (err) {
      console.error(err);
      setStatus({ type: "error", text: getApiError(err, "Could not disable users.") });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setDisabling(false);
    }
  };

  const setField = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));
  const toggleFilter = (name) => setFilters((prev) => ({ ...prev, [name]: !prev[name] }));

  // ---------- Apply filters (all ticked filters must match) ----------
  const filteredData = useMemo(() => {
    const isDupName = buildDuplicateChecker(rows, "name");
    const isDupEmail = buildDuplicateChecker(rows, "email");
    const isDupMobile = buildDuplicateChecker(rows, "mobile");

    return rows.filter((row) => {
      if (filters.duplicateName && !isDupName(row)) return false;
      if (filters.duplicateEmail && !isDupEmail(row)) return false;
      if (filters.duplicateMobile && !isDupMobile(row)) return false;
      if (filters.groupName && !row.groupName) return false;
      return true;
    });
  }, [rows, filters]);

  // ---------- Row selection ----------
  const allSelected =
    filteredData.length > 0 && filteredData.every((r) => selectedIds.includes(r.id));

  const toggleAll = () => {
    const ids = filteredData.map((r) => r.id);
    setSelectedIds(
      allSelected
        ? selectedIds.filter((id) => !ids.includes(id))
        : [...new Set([...selectedIds, ...ids])]
    );
  };

  const toggleRow = (id) =>
    setSelectedIds(
      selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]
    );

  // ---------- Table columns ----------
  const columns = useMemo(
    () => [
      {
        id: "select",
        enableSorting: false,
        header: () => (
          <label className="dsg-select-all">
            <input type="checkbox" checked={allSelected} onChange={toggleAll} />
            <span>Select All</span>
          </label>
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={selectedIds.includes(row.original.id)}
            onChange={() => toggleRow(row.original.id)}
          />
        ),
        meta: { width: "130px", className: "text-center" },
      },
      {
        id: "srNo",
        header: "Sr. No.",
        enableSorting: false,
        cell: ({ row }) => row.index + 1,
        meta: { width: "90px", className: "text-center" },
      },
      { accessorKey: "name", header: "Name", meta: { width: "170px", className: "text-center" } },
      { accessorKey: "email", header: "Email", meta: { width: "210px", className: "text-center" } },
      { accessorKey: "mobile", header: "Mobile", meta: { width: "140px", className: "text-center" } },
      { accessorKey: "groupName", header: "Group Name", meta: { width: "140px", className: "text-center" } },
      { accessorKey: "text1", header: "Text1", meta: { width: "110px", className: "text-center" } },
      { accessorKey: "text2", header: "Text2", meta: { width: "110px", className: "text-center" } },
      { accessorKey: "text3", header: "Text3", meta: { width: "110px", className: "text-center" } },
      { accessorKey: "text4", header: "Text4", meta: { width: "110px", className: "text-center" } },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.isSample ? (
            "-"
          ) : (
            <button
              type="button"
              className="dsg-pill"
              disabled={togglingId === row.original.id}
              style={row.original.isActive ? undefined : { background: "#8a9a98", boxShadow: "none" }}
              onClick={() => toggleStatus(row.original)}
              title={row.original.isActive ? "Click to make Inactive" : "Click to make Active"}
            >
              {togglingId === row.original.id ? "..." : row.original.isActive ? "Active" : "Inactive"}
            </button>
          ),
        meta: { width: "110px", className: "text-center" },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedIds, filteredData, togglingId]
  );

  // ---------- Export to Excel (ticked rows, or every row shown in the table) ----------
  const handleExport = () => {
    const source = selectedIds.length ? filteredData.filter((r) => selectedIds.includes(r.id)) : filteredData;
    if (!source.length) {
      setStatus({ type: "error", text: "No records to export." });
      return;
    }
    const data = source.map((r, i) => ({
      "Sr. No.": i + 1,
      Name: r.name || "",
      Email: r.email || "",
      Mobile: r.mobile || "",
      GroupName: r.groupName || "",
      Text1: r.text1 || "",
      Text2: r.text2 || "",
      Text3: r.text3 || "",
      Text4: r.text4 || "",
    }));
    const sheet = XLSX.utils.json_to_sheet(data);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Custom+");
    XLSX.writeFile(book, "custom-plus-users.xlsx");
  };

  // ---------- Button handlers ----------
  const handleDraft = () => setDraftOpen(true);
  const handleDraftClose = () => setDraftOpen(false);

  // Uploads the Excel file to the API, then reloads the saved recipients
  const handleAdd = async () => {
    if (!form.excelFile) {
      setStatus({ type: "error", text: "Choose an Excel file first." });
      return;
    }

    try {
      setStatus({ type: "", text: "" });
      const { inserted, duplicates, invalid, errors } = await importRecipients(form.excelFile);

      const list = await loadRecipients();
      setRows(list);
      setSelectedIds([]);
      setField("excelFile", null);

      let text = `${inserted} imported, ${duplicates} duplicate, ${invalid} invalid.`;
      if (errors.length) text += ` ${errors.slice(0, 3).join(" ")}${errors.length > 3 ? ` (+${errors.length - 3} more)` : ""}`;
      setStatus({ type: inserted > 0 ? "ok" : "error", text });
    } catch (err) {
      console.error(err);
      setStatus({ type: "error", text: getApiError(err, "Import failed.") });
    }
  };

  // Text / Send Image / Send PDF: for EVERY ticked user ->
  //   1. fill {{NAME}} {{TEXT1}} ... on the canvas with that user's table data
  //   2. save the filled image on the server, named after the user (Rahul Patil.png)
  //   3. queue a bulk job for that user with their own saved design
  const sendForUsers = async (kind) => {
    if (saving) return;

    const targets = rows.filter((r) => selectedIds.includes(r.id));
    if (!targets.length) {
      setStatus({ type: "error", text: "Tick at least one row first." });
      return;
    }
    if (targets.some((r) => r.isSample)) {
      setStatus({ type: "error", text: "Sample rows cannot be sent. Upload your Excel file and click Add first." });
      return;
    }
    if (!selectedTemplate) {
      setStatus({ type: "error", text: "Select a WhatsApp template first." });
      return;
    }
    if (inputIndexes.some((n) => !(params[n - 1] || "").trim())) {
      setStatus({ type: "error", text: "Fill all the template parameters first." });
      return;
    }
    if (!canvas) {
      setStatus({ type: "error", text: "Canvas is not ready. Open the design canvas first." });
      return;
    }

    let scheduledAt;
    if (form.scheduleDate) {
      const when = new Date(form.scheduleDate);
      if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now() + 60 * 1000) {
        setStatus({ type: "error", text: "Schedule Date must be in the future." });
        return;
      }
      scheduledAt = when.toISOString();
    }

    const isPdf = kind === "pdf";
    const outputFormat = isPdf ? "PDF" : IMAGE_FORMAT.toUpperCase();
    const parameterValues = {};
    inputIndexes.forEach((n) => {
      parameterValues[String(n)] = (params[n - 1] || "").trim();
    });
    const templateId = Number(selectedTemplate.id);

    const used = {}; // same name twice -> Name, Name_2
    const saved = [];
    const failed = [];
    const jobs = []; // [{ id, name }] one bulk job per user

    try {
      setSaving(kind);
      setSavedFiles([]);
      setStatus({ type: "", text: "" });
      canvas.discardActiveObject();

      for (let i = 0; i < targets.length; i++) {
        const row = targets[i];
        setStatus({ type: "", text: `Sending ${i + 1} of ${targets.length}: ${row.name}...` });

        const restore = fillPlaceholders(canvas, row); // this user's data on the canvas
        try {
          const dataUrl = canvas.toDataURL({ format: "png", multiplier: EXPORT_MULTIPLIER });
          const blob = await (await fetch(dataUrl)).blob();

          const design = await saveCardDesign({
            blob,
            designName: row.name || "user", // server uses this as the file name
            fileName: uniqueFileName(row.name, "png", used),
            templateType: CARD_TEMPLATE_TYPE,
            uploadFormat: "PNG", // the saved source image is always a PNG
            outputFormat,
            canvasWidth: canvas.getWidth(),
            canvasHeight: canvas.getHeight(),
            canvasJson: canvas.toJSON(), // already holds this user's values
            format: "png",
          });

          const job = await createBulkJob({
            cardDesignId: design.cardDesignId,
            templateId: templateId > 0 ? templateId : null,
            outputType: isPdf ? "PDF" : "Image",
            outputFormat,
            channels: JOB_CHANNELS,
            recipientIds: [Number(row.id)],
            parameterValues,
            scheduledAt,
          });

          saved.push({ name: row.name, url: design?.imageUrl || "" });
          if (job?.jobId) jobs.push({ id: job.jobId, name: row.name });
        } catch (err) {
          console.error(err);
          const msg = err?.response ? getApiError(err, "Request failed.") : err?.message || "Request failed.";
          failed.push(`${row.name}: ${msg}`);
        } finally {
          restore(); // put the {{placeholders}} back
        }
      }

      setSavedFiles(saved);
      const when = scheduledAt ? ` for ${new Date(scheduledAt).toLocaleString()}` : "";
      if (failed.length) {
        setStatus({ type: "error", text: `${saved.length} queued${when}, ${failed.length} failed. ${failed.slice(0, 2).join(" ")}` });
      } else {
        setStatus({ type: "ok", text: `${saved.length} queued${when}. Files saved on the server by user name.` });
      }
    } finally {
      setSaving(null);
    }

    // watch the jobs until the server has generated the files (not for scheduled sends)
    if (!scheduledAt && jobs.length) trackJobs(jobs);
  };

  // sent / failed / total of all jobs, polled every 3 s (max 5 min), then the generated files are listed
  const isActiveStatus = (st) => !/^(complete|success|sent|done|fail|cancel|error|partial)/i.test(String(st || ""));
  const generatedUrl = (path) => {
    const p = String(path || "").replace(/\\/g, "/");
    const i = p.toLowerCase().indexOf("generated/");
    return i >= 0 ? `/${p.slice(i)}` : p; // D:\...\wwwroot\generated\Ram.jpg -> /generated/Ram.jpg
  };
  const trackJobs = async (jobs) => {
    const token = ++pollRef.current;
    setGeneratedFiles([]);
    const deadline = Date.now() + 5 * 60 * 1000;
    let latest = [];

    while (Date.now() < deadline && token === pollRef.current) {
      latest = await Promise.all(
        jobs.map(async (j) => {
          try {
            return { ...j, ...(await getBulkJob(j.id)) };
          } catch {
            return { ...j, status: "", total: 0, sent: 0, failed: 0 };
          }
        })
      );
      const sum = (k) => latest.reduce((n, j) => n + (Number(j[k]) || 0), 0);
      if (!latest.some((j) => isActiveStatus(j.status))) break;
      setStatus({ type: "", text: `Processing: ${sum("sent") + sum("failed")} of ${sum("total")} done (${sum("sent")} sent, ${sum("failed")} failed)...` });
      await new Promise((r) => setTimeout(r, 3000));
    }
    if (token !== pollRef.current) return;

    const sum = (k) => latest.reduce((n, j) => n + (Number(j[k]) || 0), 0);
    const total = sum("total");
    const sent = sum("sent");
    const failedCount = sum("failed");
    const stillRunning = latest.some((j) => isActiveStatus(j.status));
    const apiSaysFailed = latest.some((j) => /^fail/i.test(String(j.status || "")));

    if (stillRunning) {
      setStatus({ type: "", text: `Still processing on the server (${sent + failedCount} of ${total} done). Check Sent status later.` });
    } else if (failedCount === 0 && sent === total && total > 0) {
      setStatus({
        type: "ok",
        text: `Done: ${sent} of ${total} sent.${apiSaysFailed ? " (The API job status says Failed although every user succeeded - check the server worker.)" : ""}`,
      });
    } else {
      setStatus({ type: "error", text: `${sent} sent, ${failedCount} failed of ${total}. Open Sent status for the reason.` });
    }

    // files created by the server: wwwroot/generated
    const files = [];
    for (const j of latest) {
      try {
        const recs = await getBulkJobRecipients(j.id);
        recs.forEach((r) => {
          if (r.filePath) files.push({ name: r.filePath.split(/[\\/]/).pop(), url: generatedUrl(r.filePath) });
        });
      } catch {
        /* ignore - the list is only a convenience */
      }
    }
    if (token === pollRef.current) setGeneratedFiles(files);
  };
  const handleOnlyText = () => sendForUsers("text");
  const handleSendImage = () => sendForUsers("image");
  const handleSendPdf = () => sendForUsers("pdf");

  // Past Records page   -> /admin/custom-past-records
  // Retrieve Records    -> /admin/custom-retrieve-records
  const handlePastRecords = () => navigate("/admin/custom-past-records");
  const handleRetrieveRecords = () => navigate("/admin/custom-retrieve-records");
  const handleSentStatus = () => navigate("/admin/custom-status");
  // View All -> loads every template from api/admin/whatsapp-templates and shows them in a popup
  const handleViewAll = () => {
    setViewAllOpen(true);
    setAllSearch("");
    setAllError("");
    setAllLoading(true);
    getWhatsappTemplates({})
      .then((list) => setAllTemplates(Array.isArray(list) ? list : []))
      .catch((err) => {
        console.error(err);
        setAllTemplates([]);
        setAllError(getApiError(err, "Could not load WhatsApp templates."));
      })
      .finally(() => setAllLoading(false));
  };

  const closeViewAll = () => setViewAllOpen(false);

  // "Use" on a template in the popup -> selects it in the form
  const useTemplate = (t) => {
    const typeOk = (v) => v !== undefined && v !== null && TEMPLATE_TYPES.some((x) => x.value === String(v));
    const imageOk = (v) => v !== undefined && v !== null && IMAGE_TYPES.some((x) => x.value === String(v));
    setForm((prev) => ({
      ...prev,
      templateType: typeOk(t.templateType) ? String(t.templateType) : prev.templateType,
      imageType: imageOk(t.sendType) ? String(t.sendType) : prev.imageType,
      whatsappTemplate: t.name,
    }));
    setViewAllOpen(false);
  };

  useEffect(() => {
    if (!viewAllOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setViewAllOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewAllOpen]);

  const visibleAllTemplates = useMemo(() => {
    const q = allSearch.trim().toLowerCase();
    if (!q) return allTemplates;
    return allTemplates.filter(
      (t) =>
        String(t.name || "").toLowerCase().includes(q) ||
        String(t.message || "").toLowerCase().includes(q)
    );
  }, [allTemplates, allSearch]);

  return (
    <section className="dsg-section">
      {/* ================= FORM ================= */}
      <div className="dsg-form">
        {/* Row 1: action buttons */}
        <div className="dsg-row dsg-row-actions">
          <button type="button" className="dsg-pill" onClick={handleDraft}>
            Draft
          </button>

          {/* Schedule Date: empty = send now, otherwise the job runs at this date + time */}
          <div className="dsg-upload" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <label htmlFor="dsg-schedule-date" style={{ whiteSpace: "nowrap" }}>Schedule Date</label>
            <input
              id="dsg-schedule-date"
              type="datetime-local"
              className="dsg-input"
              style={{ width: "auto", minWidth: 210 }}
              min={toLocalInputValue(new Date())}
              value={form.scheduleDate}
              onChange={(e) => setField("scheduleDate", e.target.value)}
            />
          </div>

          <button type="button" className="dsg-pill dsg-pill-green" onClick={downloadSampleExcel}>
            Sample Excel
          </button>

          <div className="dsg-upload">
            <span>Upload Excel</span>
            <button
              type="button"
              className="dsg-pill dsg-choose"
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
            >
              Choose File
            </button>
            <span className="dsg-file-name" title={form.excelFile ? form.excelFile.name : ""}>
              {form.excelFile ? form.excelFile.name : "No file chosen"}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              style={{ display: "none" }}
              onChange={(e) => {
                setField("excelFile", e.target.files[0] || null);
                setStatus({ type: "", text: "" });
                e.target.value = ""; // same file can be chosen again
              }}
            />
          </div>

          <button type="button" className="dsg-pill" onClick={handleAdd}>Add</button>
          <button type="button" className="dsg-pill" onClick={handleOnlyText} disabled={!!saving}>
            {saving === "text" ? "Saving..." : "Only Text"}
          </button>
          <button type="button" className="dsg-pill" onClick={handleSendImage} disabled={!!saving}>
            {saving === "image" ? "Saving..." : "Send Image"}
          </button>
          <button type="button" className="dsg-pill" onClick={handleSendPdf} disabled={!!saving}>
            {saving === "pdf" ? "Saving..." : "Send PDF"}
          </button>
          <button type="button" className="dsg-pill" onClick={handlePastRecords}>Past Records</button>
          <button type="button" className="dsg-pill" onClick={handleRetrieveRecords}>Retrieve Records</button>
          <button type="button" className="dsg-pill" onClick={handleSentStatus}>Sent status</button>
        </div>

        {status.text && (
          <div className={`dsg-status ${status.type}`} role="status">
            {status.text}
          </div>
        )}

        {savedFiles.length > 0 && (
          <div style={{ marginTop: 8, fontSize: 13 }}>
            Saved:{" "}
            {savedFiles.slice(0, 10).map((f, i) => (
              <span key={i}>
                {i > 0 && ", "}
                {f.url ? (
                  <a href={toImageUrl(f.url)} target="_blank" rel="noreferrer">{f.name}</a>
                ) : (
                  f.name
                )}
              </span>
            ))}
            {savedFiles.length > 10 && ` (+${savedFiles.length - 10} more)`}
          </div>
        )}

        {generatedFiles.length > 0 && (
          <div style={{ marginTop: 8, fontSize: 13 }}>
            Generated:{" "}
            {generatedFiles.slice(0, 10).map((f, i) => (
              <span key={i}>
                {i > 0 && ", "}
                <a href={toImageUrl(f.url)} target="_blank" rel="noreferrer">{f.name}</a>
              </span>
            ))}
            {generatedFiles.length > 10 && ` (+${generatedFiles.length - 10} more)`}
          </div>
        )}

        {/* Row 2: selects */}
        <div className="dsg-row dsg-row-select">
          <div className="dsg-field">
            <label>Select Template Type</label>
            <select
              className="dsg-input"
              value={form.templateType}
              onChange={(e) => setForm((prev) => ({ ...prev, templateType: e.target.value, whatsappTemplate: "" }))}
            >
              <option value="">-- Select Type --</option>
              {TEMPLATE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div className="dsg-field">
            <label>Select Image Type</label>
            <select
              className="dsg-input"
              value={form.imageType}
              onChange={(e) => setForm((prev) => ({ ...prev, imageType: e.target.value, whatsappTemplate: "" }))}
            >
              <option value="">-- Select Type --</option>
              {IMAGE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <button type="button" className="dsg-pill dsg-pill-round" onClick={handleViewAll}>
            View<br />All
          </button>

          <div className="dsg-field">
            <label>Select Whatsapp Template</label>
            <select
              className="dsg-input"
              value={form.whatsappTemplate}
              onChange={(e) => setField("whatsappTemplate", e.target.value)}
              disabled={(!form.templateType || !form.imageType || tplLoading) && !selectedTemplate}
            >
              <option value="">
                {!form.templateType || !form.imageType
                  ? "-- Select type & image type first --"
                  : tplLoading
                    ? "Loading..."
                    : templates.length
                      ? "-- Select Template --"
                      : "-- No templates found --"}
              </option>
              {templates.map((t) => (
                <option key={t.id} value={t.name}>{t.name}</option>
              ))}
              {selectedTemplate && !templates.some((t) => t.name === selectedTemplate.name) && (
                <option value={selectedTemplate.name}>{selectedTemplate.name}</option>
              )}
            </select>
          </div>
        </div>

        {/* Selected template: message + parameter inputs */}
        {selectedTemplate && (
          <div style={{ marginTop: 14 }}>
            <label style={{ fontWeight: 600, display: "block", marginBottom: 6 }}>Message</label>
            <div style={previewBoxStyle}>
              {fillMessage(selectedTemplate.message, previewParams) || "(no message text in this template)"}
            </div>

            {paramIndexes.length === 0 && (
              <small style={{ display: "block", marginTop: 8 }}>This template has no parameters.</small>
            )}
            {paramIndexes.includes(NAME_PARAM) && (
              <small style={{ display: "block", marginTop: 8, color: "#475569" }}>
                {"{{1}}"} shows the user's name when you tick a row in the table.
              </small>
            )}
            {inputIndexes.length > 0 && (
              <div style={paramGridStyle}>
                {inputIndexes.map((n) => {
                  const suggestions = getSuggestions(selectedTemplate?.message, n);
                  return (
                    <div className="dsg-field" key={n}>
                      <label>{`{{${n}}}`}</label>
                      <input
                        type="text"
                        className="dsg-input"
                        placeholder={`e.g. ${suggestions[0]}`}
                        value={params[n - 1]}
                        onChange={(e) => setParam(n - 1, e.target.value)}
                      />
                      {/* example values - click one to fill the box */}
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                        {suggestions.map((sg) => (
                          <button
                            key={sg}
                            type="button"
                            style={chipStyle}
                            title="Click to use this example"
                            onClick={() => setParam(n - 1, sg)}
                          >
                            {sg}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Notes */}
        <div className="dsg-note">
          <strong>Note:</strong>
          <ul>
            <li>Image size should be a maximum of 1-2 MB.</li>
            <li>After selecting a template, kindly add parameters below for your WhatsApp messages.</li>
            <li>We can use Text3 as a unique ID.</li>
          </ul>
        </div>
      </div>

      {/* ================= FILTERS ================= */}
      <div className="dsg-filters">
        <span className="dsg-filters-label">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M3 4h18l-7 8v6l-4 2v-8L3 4z" />
          </svg>
          Filters:
        </span>

        <label className="dsg-chip">
          <input type="checkbox" checked={filters.duplicateName} onChange={() => toggleFilter("duplicateName")} />
          <span>Duplicate Name</span>
        </label>

        <label className="dsg-chip">
          <input type="checkbox" checked={filters.duplicateEmail} onChange={() => toggleFilter("duplicateEmail")} />
          <span>Duplicate Email</span>
        </label>

        <label className="dsg-chip">
          <input type="checkbox" checked={filters.duplicateMobile} onChange={() => toggleFilter("duplicateMobile")} />
          <span>Duplicate Mobile</span>
        </label>

        <label className="dsg-chip">
          <input type="checkbox" checked={filters.groupName} onChange={() => toggleFilter("groupName")} />
          <span>Group Name</span>
        </label>

        <button
          type="button"
          className="dsg-clear"
          onClick={handleDisableTicked}
          disabled={disabling}
          aria-label="Disable ticked users"
          title="Disable ticked users (they move to Past Records)"
        >
          X
        </button>

        <button type="button" className="dsg-pill dsg-pill-green" onClick={handleExport}>
          Export to Excel
        </button>
      </div>

      {/* ================= TABLE ================= */}
      <DataTable columns={columns} data={filteredData} centerToolbar />

      {/* ================= VIEW ALL TEMPLATES POPUP ================= */}
      {viewAllOpen && (
        <div style={modalOverlayStyle} onClick={closeViewAll}>
          <div style={modalBoxStyle} onClick={(e) => e.stopPropagation()}>
            <div style={modalHeadStyle}>
              <strong style={{ fontSize: 17 }}>
                All WhatsApp Templates{!allLoading && !allError ? ` (${allTemplates.length})` : ""}
              </strong>
              <button type="button" className="dsg-clear" onClick={closeViewAll} aria-label="Close">
                X
              </button>
            </div>

            <div style={modalBodyStyle}>
              <input
                type="text"
                className="dsg-input"
                placeholder="Search template name or message..."
                value={allSearch}
                onChange={(e) => setAllSearch(e.target.value)}
              />

              {allLoading && <div>Loading templates...</div>}
              {!allLoading && allError && <div style={{ color: "#dc2626" }}>{allError}</div>}
              {!allLoading && !allError && visibleAllTemplates.length === 0 && (
                <div>No templates found.</div>
              )}

              {!allLoading &&
                visibleAllTemplates.map((t, i) => (
                  <div key={t.id ?? `${t.name}-${i}`} style={tplCardStyle}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>{t.name}</div>
                      {(t.templateTypeName || t.templateType !== undefined) && (
                        <span style={tplBadgeStyle}>
                          {t.templateTypeName ||
                            TEMPLATE_TYPES.find((x) => x.value === String(t.templateType))?.label ||
                            String(t.templateType)}
                        </span>
                      )}
                      {(t.sendTypeName || t.sendType !== undefined) && (
                        <span style={tplBadgeStyle}>
                          {t.sendTypeName ||
                            IMAGE_TYPES.find((x) => x.value === String(t.sendType))?.label ||
                            String(t.sendType)}
                        </span>
                      )}
                      <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.5, marginTop: 6 }}>
                        {t.message || "(no message text)"}
                      </div>
                    </div>
                    <button type="button" className="dsg-pill" onClick={() => useTemplate(t)}>
                      Use
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= DRAFT POPUP ================= */}
      <DraftModal open={draftOpen} onClose={handleDraftClose} />
    </section>
  );
};

export default DesignerTable;