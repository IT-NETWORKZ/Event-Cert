import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { FaExclamationTriangle } from "react-icons/fa";
import "./PlanRequiredModal.css";

// Small popup shown when a plan is needed: message + "Buy Plan" + "Cancel"
const PlanRequiredModal = ({ open, message, onBuy, onClose }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="plan-modal-overlay" onClick={onClose}>
      <div
        className="plan-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="plan-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="plan-modal-icon">
          <FaExclamationTriangle />
        </div>
        <h3 id="plan-modal-title">Plan Required</h3>
        <p>{message}</p>
        <div className="plan-modal-actions">
          <button type="button" className="plan-modal-cancel" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="plan-modal-buy" onClick={onBuy}>
            Buy Plan
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default PlanRequiredModal;
