import React, { useEffect, useMemo, useState } from "react";
import DataTable from "../../components/common/Table/DataTable";
import { getSuperAdminAdmins } from "../../api/authService"; // update path if needed
import "../../css/CRegistrationList.css";


const fmt = (iso) => {
  if (!iso) return "";
  const [y, m, d] = String(iso).split("T")[0].split("-");
  return d && m && y ? `${d}-${m}-${y}` : iso;
};

// age from the date of birth
const ageOf = (iso) => {
  if (!iso) return "";
  const dob = new Date(iso);
  if (Number.isNaN(dob.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age;
};

// Map API `admins` objects to the table's expected fields
const mapAdminRows = (admins = []) =>
  admins.map((a, idx) => ({
    id: a.userId ?? idx + 1,
    regDate: a.createdAt || a.registrationDate || "",
    eventCount: a.eventCount ?? 0,
    cardCount: a.cardCount ?? a.certificateCount ?? 0,
    customCount: a.customCount ?? 0,
    prefix: a.prefix || "",
    name: a.fullName || "",
    designation: a.designation || "",
    email: a.email || "",
    mobile: a.phoneNumber || "",
    dob: a.dob || "",
    org: a.organizationName || "",
    department: a.department || "",
    city: a.city || "",
    profileImageUrl: a.profileImageUrl || null,
    nBit: Boolean(a.nBit),
    enabled: a.isProfileCreated ?? true,
  }));

const CRegistrationList = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchAdmins = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await getSuperAdminAdmins();
        if (!active) return;
        const list = Array.isArray(res?.admins) ? res.admins : [];
        setRows(mapAdminRows(list));
      } catch (err) {
        if (!active) return;
        setError(
          err?.response?.data?.message || err?.message || "Failed to load admins."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchAdmins();
    return () => {
      active = false;
    };
  }, []);

  const toggleStatus = (id) => {
    // TODO: call your enable / disable API here
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const columns = useMemo(
    () => [
      {
        id: "srNo",
        header: "Sr. No.",
        enableSorting: false,
        cell: ({ row }) => row.index + 1,
        meta: { className: "text-center", width: "80px" },
      },
      {
        accessorKey: "regDate",
        header: "Registration Date",
        cell: ({ getValue }) => fmt(getValue()),
        meta: { className: "text-center", width: "150px" },
      },
      {
        accessorKey: "eventCount",
        header: "Event Count",
        meta: { className: "text-center", width: "110px" },
      },
      {
        accessorKey: "cardCount",
        header: "Certificate / Cards Count",
        meta: { className: "text-center", width: "170px" },
      },
      {
        accessorKey: "customCount",
        header: "Custom Cards Count",
        meta: { className: "text-center", width: "150px" },
      },
      {
        id: "name",
        header: "Name",
        accessorFn: (r) => `${r.prefix || ""} ${r.name || ""}`.trim(),
        cell: ({ getValue }) => (
          <button
            type="button"
            className="crl-name"
            onClick={() => console.log("Open profile", getValue())}
          >
            {getValue()}
          </button>
        ),
        meta: { className: "text-center", width: "190px" },
      },
      {
        accessorKey: "designation",
        header: "Designation",
        meta: { className: "text-center", width: "150px" },
      },
      {
        accessorKey: "email",
        header: "Email Id",
        meta: { className: "text-center", width: "270px" },
      },
      {
        accessorKey: "mobile",
        header: "Mobile No.",
        meta: { className: "text-center", width: "150px" },
      },
      {
        accessorKey: "dob",
        header: "DOB",
        cell: ({ getValue }) => fmt(getValue()),
        meta: { className: "text-center", width: "130px" },
      },
      {
        id: "age",
        header: "Age",
        accessorFn: (r) => ageOf(r.dob),
        meta: { className: "text-center", width: "80px" },
      },
      {
        accessorKey: "org",
        header: "Org. Name",
        meta: { className: "text-center", width: "170px" },
      },
      {
        accessorKey: "department",
        header: "Department",
        meta: { className: "text-center", width: "200px" },
      },
      {
        accessorKey: "city",
        header: "City",
        meta: { className: "text-center", width: "130px" },
      },
      {
        id: "status",
        header: "Status",
        accessorFn: (r) => (r.enabled ? "Enabled" : "Disabled"),
        cell: ({ row }) => (
          <button
            type="button"
            className={`crl-status ${row.original.enabled ? "on" : "off"}`}
            onClick={() => toggleStatus(row.original.id)}
            title="Click to change status"
          >
            {row.original.enabled ? "Enabled" : "Disabled"}
          </button>
        ),
        meta: { className: "text-center", width: "130px" },
      },
    ],
    []
  );

  const handleExportExcel = () => {
    // TODO: connect your export-to-Excel logic
    console.log("Export admin registrations", rows);
  };

  return (
    <div className="container-fluid py-4 registration-page-wrapper">
      <div className="container-fluid px-md-4">
        {/* Heading */}
        <div className="crl-head">
          <h4 className="header-title">Admin Registration Details</h4>
          <div className="crl-line"></div>
        </div>

        {/* Table card */}
        <div className="crl-card">
          <div className="table-responsive-scroll-wrapper">
            {loading ? (
              <div className="p-4 text-center">Loading admins...</div>
            ) : error ? (
              <div className="p-4 text-center text-danger">{error}</div>
            ) : (
              <DataTable
                columns={columns}
                data={rows}
                onExportExcel={handleExportExcel}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CRegistrationList;
