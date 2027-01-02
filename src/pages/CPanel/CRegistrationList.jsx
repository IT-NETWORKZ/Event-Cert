import React, { useEffect, useMemo, useState } from "react";
import DataTable from "../../components/common/Table/DataTable";
import { getAdmins, setAdminStatus } from "../../api/adminListApi"; // adjust path if needed
import "../../css/CRegistrationList.css";

const statusLabel = (enabled) => {
  if (enabled === null) return "Unknown";
  return enabled ? "Enabled" : "Disabled";
};

const errorMessage = (err) =>
  err?.response?.data?.message || err?.message || "Something went wrong.";

const center = (width) => ({ className: "text-center", width });

const CRegistrationList = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    getAdmins()
      .then((list) => active && setRows(list))
      .catch((err) => active && setError(errorMessage(err)))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, []);

  const columns = useMemo(() => {
    const toggleStatus = async (admin) => {
      const next = !admin.enabled;
      setBusyId(admin.id);
      setError("");
      try {
        await setAdminStatus(admin.id, next);
        setRows((prev) => prev.map((r) => (r.id === admin.id ? { ...r, enabled: next } : r)));
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setBusyId(null);
      }
    };

    return [
      {
        id: "srNo",
        header: "Sr. No.",
        enableSorting: false,
        cell: ({ row }) => row.index + 1,
        meta: center("80px"),
      },
      { accessorKey: "firstName", header: "First Name", meta: center("180px") },
      { accessorKey: "lastName", header: "Last Name", meta: center("180px") },
      { accessorKey: "email", header: "Email Id", meta: center("280px") },
      { accessorKey: "mobile", header: "Mobile No.", meta: center("170px") },
      {
        id: "status",
        header: "Status",
        accessorFn: (r) => statusLabel(r.enabled),
        cell: ({ row }) => {
          const admin = row.original;
          return (
            <button
              type="button"
              className={`crl-status ${admin.enabled ? "on" : "off"}`}
              onClick={() => toggleStatus(admin)}
              disabled={busyId !== null || admin.enabled === null}
              title="Click to change status"
            >
              {busyId === admin.id ? "Saving..." : statusLabel(admin.enabled)}
            </button>
          );
        },
        meta: center("130px"),
      },
    ];
  }, [busyId]);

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

        {error && <div className="alert alert-danger">{error}</div>}

        {/* Table card */}
        <div className="crl-card">
          {loading ? (
            <div className="text-center py-5">Loading...</div>
          ) : (
            <div className="table-responsive-scroll-wrapper">
              <DataTable columns={columns} data={rows} onExportExcel={handleExportExcel} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CRegistrationList;