import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  Filter,
  History,
  UserCheck,
  FileSpreadsheet,
  Archive,
  X,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import DataTable from "../../common/Table/DataTable";
import {
  enableRecipients,
  disableRecipients,
  getActiveRecipients,
  getApiError,
  getInactiveRecipients,
} from "../../../api/adminService"; // adjust path to your service file
import "../../../css/ACustomPastRecords.css";
import "./CustomPastRecords.css";

// Past Records = every user you ever added (Active + Inactive).
//   KEEP     -> shown in the Custom+ table
//   INACTIVE -> shown on the Retrieve Records page
// Enable Users (green)  : ticked records -> Active (KEEP)
// Red cross button      : ticked records -> Inactive (moves to Retrieve Records page)
const emptyFilters = { duplicateName: false, duplicateEmail: false, duplicateMobile: false };

// true for rows whose value appears more than once
const buildDuplicateChecker = (rows, key) => {
  const counts = {};
  rows.forEach((r) => {
    const v = String(r[key] || "").trim().toLowerCase();
    if (v) counts[v] = (counts[v] || 0) + 1;
  });
  return (row) => counts[String(row[key] || "").trim().toLowerCase()] > 1;
};

const CustomPastRecords = () => {
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [loading, setLoading] = useState(true);
  const [enabling, setEnabling] = useState(false);
  const [disabling, setDisabling] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });

  const busy = loading || enabling || disabling;

  // ---------- Load (GET api/admin/recipients/active + /inactive) ----------
  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const [active, inactive] = await Promise.all([getActiveRecipients(), getInactiveRecipients()]);
      setRows([
        ...active.map((r) => ({ ...r, isActive: true })),
        ...inactive.map((r) => ({ ...r, isActive: false })),
      ]);
      setSelectedIds([]);
    } catch (err) {
      console.error(err);
      setStatus({ type: "error", text: getApiError(err, "Could not load past records.") });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  // ---------- Filters (every ticked filter must match) ----------
  const filtered = useMemo(() => {
    const isDupName = buildDuplicateChecker(rows, "name");
    const isDupEmail = buildDuplicateChecker(rows, "email");
    const isDupMobile = buildDuplicateChecker(rows, "mobile");
    return rows.filter(
      (r) =>
        (!filters.duplicateName || isDupName(r)) &&
        (!filters.duplicateEmail || isDupEmail(r)) &&
        (!filters.duplicateMobile || isDupMobile(r))
    );
  }, [rows, filters]);

  const toggleFilter = (name) => setFilters((prev) => ({ ...prev, [name]: !prev[name] }));

  // ---------- Selection ----------
  const allSelected = filtered.length > 0 && filtered.every((r) => selectedIds.includes(r.id));

  const toggleAll = () => setSelectedIds(allSelected ? [] : filtered.map((r) => r.id));

  const toggleRow = (id) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // ---------- Enable Users (same as Retrieve Records) ----------
  // PATCH api/admin/recipients/bulk/enable  { recipientIds: [..] }
  const handleEnable = async () => {
    if (!selectedIds.length) {
      setStatus({ type: "error", text: "Tick at least one record first." });
      return;
    }

    try {
      setEnabling(true);
      setStatus({ type: "", text: "" });

      const { enabled } = await enableRecipients(selectedIds);
      await loadRecords();

      setStatus({
        type: "ok",
        text: `${enabled} user${enabled === 1 ? "" : "s"} enabled successfully.`,
      });
    } catch (err) {
      console.error(err);
      setStatus({ type: "error", text: getApiError(err, "Could not enable users. Please try again.") });
    } finally {
      setEnabling(false);
    }
  };

  // ---------- Red cross: move ticked records to Retrieve Records page (make Inactive) ----------
  // PATCH api/admin/recipients/bulk/disable  { recipientIds: [..] }
  const handleDisable = async () => {
    if (!selectedIds.length) {
      setStatus({ type: "error", text: "Tick at least one record first." });
      return;
    }
    if (
      !window.confirm(
        `Move ${selectedIds.length} selected record${selectedIds.length === 1 ? "" : "s"} to Retrieve Records?`
      )
    ) {
      return;
    }

    try {
      setDisabling(true);
      setStatus({ type: "", text: "" });

      const res = await disableRecipients(selectedIds);
      const count = res?.disabled ?? selectedIds.length;
      await loadRecords();

      setStatus({
        type: "ok",
        text: `${count} record${count === 1 ? "" : "s"} moved to Retrieve Records.`,
      });
    } catch (err) {
      console.error(err);
      setStatus({ type: "error", text: getApiError(err, "Could not move records. Please try again.") });
    } finally {
      setDisabling(false);
    }
  };

  // ---------- Export to Excel (ticked rows, or every row shown) ----------
  const handleExport = () => {
    const source = selectedIds.length ? filtered.filter((r) => selectedIds.includes(r.id)) : filtered;
    if (!source.length) {
      setStatus({ type: "error", text: "No records to export." });
      return;
    }
    const data = source.map((r, i) => ({
      "Sr. No.": i + 1,
      Name: r.name || "",
      "Email Id": r.email || "",
      "WhatsApp No.": r.mobile || "",
      Status: r.isActive ? "KEEP" : "INACTIVE",
    }));
    const sheet = XLSX.utils.json_to_sheet(data);
    sheet["!cols"] = [{ wch: 8 }, { wch: 24 }, { wch: 30 }, { wch: 16 }, { wch: 12 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Past Records");
    XLSX.writeFile(book, "past-records.xlsx");
    setStatus({ type: "ok", text: `${source.length} record${source.length > 1 ? "s" : ""} exported.` });
  };

  // ---------- Columns ----------
  const columns = useMemo(
    () => [
      {
        id: "select",
        enableSorting: false,
        header: () => (
          <label className="pr2-select-all">
            <input type="checkbox" className="pr2-check" checked={allSelected} onChange={toggleAll} />
            <span>Select All</span>
          </label>
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            className="pr2-check"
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
      { accessorKey: "name", header: "Name", meta: { width: "200px", className: "text-center" } },
      { accessorKey: "email", header: "Email Id", meta: { width: "280px", className: "text-center" } },
      { accessorKey: "mobile", header: "WhatsApp No.", meta: { width: "170px", className: "text-center" } },
      {
        id: "status",
        header: "Status",
        accessorFn: (r) => (r.isActive ? "KEEP" : "INACTIVE"),
        cell: ({ row }) => (
          <span className={row.original.isActive ? "pr2-keep" : "pr2-off"}>
            {row.original.isActive ? "KEEP" : "INACTIVE"}
          </span>
        ),
        meta: { width: "120px", className: "text-center" },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedIds, filtered, allSelected]
  );

  return (
    <section className="pr-page">
      <div className="pr-card">
        <header className="pr-head">
          <span className="pr-head-spacer" aria-hidden="true" />
          <div className="pr-title-wrap">
            <h2 className="pr-title">
              <History size={24} />
              <span>Past Records</span>
            </h2>
            <span className="pr-underline" />
          </div>
          <button
            type="button"
            className="pr-back"
            onClick={() => navigate("/admin/customplus")}
            aria-label="Back to Custom Plus"
            title="Back"
          >
            <ArrowLeft size={20} />
          </button>
        </header>

        {/* Inactive Records -> Retrieve Records page */}
        <div className="pr2-top">
          <button type="button" className="pr-pill" onClick={() => navigate("/admin/custom-retrieve-records")}>
            <Archive size={18} />
            <span>Inactive Records</span>
          </button>
        </div>

        {/* Filters + actions */}
        <div className="pr2-bar">
          <span className="pr2-bar-label">
            <Filter size={16} />
            Filters:
          </span>

          <label className="pr2-chip">
            <input
              type="checkbox"
              className="pr2-check"
              checked={filters.duplicateName}
              onChange={() => toggleFilter("duplicateName")}
            />
            <span>Duplicate Name</span>
          </label>
          <label className="pr2-chip">
            <input
              type="checkbox"
              className="pr2-check"
              checked={filters.duplicateEmail}
              onChange={() => toggleFilter("duplicateEmail")}
            />
            <span>Duplicate Email</span>
          </label>
          <label className="pr2-chip">
            <input
              type="checkbox"
              className="pr2-check"
              checked={filters.duplicateMobile}
              onChange={() => toggleFilter("duplicateMobile")}
            />
            <span>Duplicate Mobile</span>
          </label>

          <button type="button" className="pr2-link" onClick={() => setFilters(emptyFilters)}>
            Clear filters
          </button>

          <button type="button" className="pr2-btn pr2-btn-green" onClick={handleEnable} disabled={busy}>
            {enabling ? <Loader2 size={17} className="pr2-spin" /> : <UserCheck size={17} />}
            <span>Enable Users</span>
          </button>

          <button type="button" className="pr2-btn pr2-btn-green" onClick={handleExport} disabled={busy}>
            <FileSpreadsheet size={17} />
            <span>Export to Excel</span>
          </button>

          {/* Red cross: move ticked records to Retrieve Records page */}
          <button
            type="button"
            className="pr2-btn pr2-btn-red pr2-btn-round"
            onClick={handleDisable}
            disabled={busy}
            aria-label="Move selected to Retrieve Records"
            title="Move selected to Retrieve Records"
          >
            {disabling ? <Loader2 size={18} className="pr2-spin" /> : <X size={18} />}
          </button>

          <button
            type="button"
            className="pr2-btn pr2-btn-ghost pr2-btn-round"
            onClick={loadRecords}
            disabled={busy}
            aria-label="Refresh"
            title="Refresh"
          >
            <RefreshCw size={17} className={loading ? "pr2-spin" : ""} />
          </button>
        </div>

        <p className="pr2-count">
          {selectedIds.length} selected / {filtered.length} total
        </p>

        {status.text && (
          <div className={`pr2-status ${status.type}`} role="status">
            {status.type === "ok" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{status.text}</span>
          </div>
        )}

        <div className="pr-table">
          {loading ? (
            <div className="pr-loading">
              <Loader2 size={22} className="pr2-spin" />
              <span>Loading records...</span>
            </div>
          ) : (
            <DataTable columns={columns} data={filtered} centerToolbar />
          )}
        </div>
      </div>
    </section>
  );
};

export default CustomPastRecords;