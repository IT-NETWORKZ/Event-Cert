import React, { useMemo, useState } from "react";
import "./DataTable.css";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowUp, ArrowDown, ChevronsUpDown } from "lucide-react";
import Button from "../../common/button/Button"

const T4_HEADER = "Text4 / Verification ID";

function DataTable({ columns = [], data = [], onExportExcel, onViewAllDetails }) {
  const [sorting, setSorting] = useState([]);
  const [globalFilter, setGlobalFilter] = useState("");

  // 1. Properly anchor and memoize the data and column configurations
  const memoizedData = useMemo(() => data, [data]);
  // "Text4 / Verification ID" column:
  //  - if the page already has a Text4 / Verification ID column, only its heading is renamed
  //  - otherwise, if the rows carry that field, the column is added at the end
  const memoizedColumns = useMemo(() => {
    const isT4 = (c) => {
      const k = String(c.accessorKey || c.id || "").toLowerCase();
      return k === "text4" || k === "verificationid";
    };

    if (columns.some(isT4)) {
      return columns.map((c) => (isT4(c) ? { ...c, header: T4_HEADER } : c));
    }

    const hasField = data.some(
      (r) => r && (r.text4 !== undefined || r.Text4 !== undefined || r.verificationId !== undefined)
    );
    if (!hasField) return columns;

    return [
      ...columns,
      {
        id: "text4VerificationId",
        header: T4_HEADER,
        accessorFn: (r) => r.text4 ?? r.Text4 ?? r.verificationId ?? "",
        cell: ({ getValue }) => getValue() || "-",
        meta: { width: "190px" },
      },
    ];
  }, [columns, data]);

  const table = useReactTable({
    data: memoizedData,
    columns: memoizedColumns,
    state: {
      sorting,
      globalFilter,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 25,
      },
    },
  });

  const currentPage = table.getState().pagination.pageIndex;
  const pageCount = table.getPageCount();
  const pageSize = table.getState().pagination.pageSize;
  const rows = table.getRowModel().rows;

  // 2. Compute how many blank filler rows are needed so every page renders
  // the same number of rows -> table height stays constant -> no "shake"
  // when navigating pages (only applied when there IS data to show).
  const fillerCount =
    pageCount > 1 && rows.length > 0 ? Math.max(0, pageSize - rows.length) : 0;

 const pageNumbers = useMemo(() => {
  const pages = [];

  if (pageCount <= 5) {
    for (let i = 0; i < pageCount; i++) {
      pages.push(i);
    }
  } else if (currentPage < 4) {
    // First five pages
    for (let i = 0; i < 5; i++) {
      pages.push(i);
    }
  } else {
    // First page + current page range + last page
    pages.push(0);

    const start = Math.max(1, currentPage - 1);
    const end = Math.min(pageCount - 2, currentPage + 1);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
  }

  return pages;
}, [pageCount, currentPage]);

  return (
    <div className="table-wrapper container-fluid">
      {/* Action Controls Header Area */}
      <div className="table-header-control-bar d-flex justify-content-between align-items-center mb-0 flex-wrap gap-3">
        <div className="d-flex gap-2">
          {onExportExcel && (
            <Button
              type="button"
              className="btn btn-success action-btn-green"
              onClick={onExportExcel}
            >
              Export to Excel
            </Button>
          )}

          {onViewAllDetails && (
            <Button
              type="button"
              className="btn btn-success action-btn-green"
              onClick={onViewAllDetails}
            >
              All Event Reg. Details
            </Button>
          )}
        </div>
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 w-100 mb-3">

          {/* Left Side - Dropdown + Entries per page */}
          <div className="table-length d-flex align-items-center gap-2">
          <select
  className="form-select form-select-sm"
  style={{ width: "80px" }}
  value={table.getState().pagination.pageSize}
  onChange={(e) => {
    const value = e.target.value;
    table.setPageSize(value === "all" ? data.length || 1 : Number(value));
    table.setPageIndex(0);
  }}
>
  <option value={25}>25</option>
  <option value={50}>50</option>
  <option value={100}>100</option>
  <option value={200}>200</option>
  <option value={300}>300</option>
  <option value={400}>400</option>
  <option value={500}>500</option>
  <option value="all">All</option>
</select>
             

            <span className="text-muted small text-nowrap">
              Entries per page
            </span>
          </div>

          {/* Right Side - Search Bar */}
          <div className="table-search" style={{ width: "250px", maxWidth: "100%" }}>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Search..."
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
            />
          </div>

        </div>
      </div>

      {/* Main Structurally Clean Table */}
      <div className="table-responsive table-card-border w-100">
        <table className="table table-hover align-middle data-table m-0">
          <colgroup>
            {memoizedColumns.map((col) => (
              <col
                key={col.id || col.accessorKey}
                style={{ width: col.meta?.width || "150px" }}
              />
            ))}
          </colgroup>

          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const alignmentClass =
                    header.column.columnDef.meta?.className || "text-center";

                  return (
                    <th
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className={alignmentClass}
                      style={{
                        cursor: header.column.getCanSort() ? "pointer" : "default",
                        verticalAlign: "middle",
                      }}
                    >
                      <div
                        className={`th-content-wrapper d-flex align-items-center justify-content-center gap-1`}
                      >
                        <span className="th-text">
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                        </span>

                        {header.column.getCanSort() && (
                          <span className="sort-arrow-side d-inline-flex align-items-center">
                            {header.column.getIsSorted() === "asc" && (
                              <ArrowUp size={13} className="active-arrow" />
                            )}

                            {header.column.getIsSorted() === "desc" && (
                              <ArrowDown size={13} className="active-arrow" />
                            )}

                            {!header.column.getIsSorted() && (
                              <ChevronsUpDown size={13} className="dimmed-arrow" />
                            )}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody>
            {rows && rows.length > 0 ? (
              <>
                {rows.map((row) => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell) => {
                      const alignmentClass =
                        cell.column.columnDef.meta?.className || "text-center";

                      return (
                        <td
                          key={cell.id}
                          className={alignmentClass}
                          style={{ verticalAlign: "middle" }}
                        >
                          <div className="td-content-clip d-flex align-items-center justify-content-center">
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* Filler rows */}
                {Array.from({ length: fillerCount }).map((_, idx) => (
                  <tr
                    key={`filler-${idx}`}
                    className="filler-row"
                    aria-hidden="true"
                  >
                    {memoizedColumns.map((col, colIdx) => (
                      <td key={col.id || col.accessorKey || colIdx}>&nbsp;</td>
                    ))}
                  </tr>
                ))}
              </>
            ) : (
              <tr>
                <td
                  colSpan={memoizedColumns.length || 1}
                  className="no-data text-center py-5 text-muted"
                >
                  No records found matching criteria
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Structured Footer Controls */}
      <div className="table-pagination d-flex justify-content-between align-items-center mt-3 pt-2 flex-wrap gap-2">
        <span className="small text-muted">
          Showing <strong className="text-dark">{rows.length}</strong> of{" "}
          <strong className="text-dark">{table.getFilteredRowModel().rows.length}</strong> entries
        </span>

        <nav aria-label="Table navigation">
          <ul className="pagination pagination-sm m-0 gap-1">
            <li className={`page-item ${!table.getCanPreviousPage() ? "disabled" : ""}`}>
              <button
                type="button"
                className="page-link custom-page-btn"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                &lsaquo;
              </button>
            </li>

        {/* Page Numbers */}
{pageNumbers.map((pageIdx, index) => (
  <React.Fragment key={pageIdx}>
    {/* Show dots when pages are skipped */}
    {index > 0 && pageIdx - pageNumbers[index - 1] > 1 && (
      <li className="page-item disabled">
        <span className="page-link custom-page-btn">
          ...
        </span>
      </li>
    )}

    <li
      className={`page-item ${
        currentPage === pageIdx ? "active" : ""
      }`}
    >
      <button
        type="button"
        className="page-link custom-page-btn"
        onClick={() => table.setPageIndex(pageIdx)}
      >
        {pageIdx + 1}
      </button>
    </li>
  </React.Fragment>
))}

{/* Last Page */}
{pageCount > 5 && currentPage < pageCount - 3 && (
  <>
    <li className="page-item disabled">
      <span className="page-link custom-page-btn">...</span>
    </li>

    <li className="page-item">
      <button
        type="button"
        className="page-link custom-page-btn"
        onClick={() => table.setPageIndex(pageCount - 1)}
      >
        {pageCount}
      </button>
    </li>
  </>
)}

            <li className={`page-item ${!table.getCanNextPage() ? "disabled" : ""}`}>
              <button
                type="button"
                className="page-link custom-page-btn"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                &rsaquo;
              </button>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}

export default DataTable;