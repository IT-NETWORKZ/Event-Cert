import { useCallback, useEffect, useRef, useState } from "react";
import { getEvents } from "../../../api/adminService"; // same service AddEvent.jsx uses for the plan info

// Page where the admin buys a plan  <-- change to your real route (keep same as AddEvent.jsx)
export const BUY_PLAN_ROUTE = "/admin/buy-plan";

const pad = (n) => String(n).padStart(2, "0");
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
// "2026-08-10" -> "10/08/2026"
const fmtDate = (iso) => {
  const [y, m, d] = String(iso).split("-");
  return `${d}/${m}/${y}`;
};

// expiry ("yyyy-mm-dd" or "") -> { ok, message }
const evaluate = (expiry) => {
  if (!expiry) {
    return { ok: false, message: "You don't have an active plan. Please buy a plan to continue." };
  }
  if (expiry < todayStr()) {
    return { ok: false, message: `Your plan expired on ${fmtDate(expiry)}. Please buy a plan to continue.` };
  }
  return { ok: true, message: "" };
};

/**
 * Buy-plan validation.
 * The plan is loaded once when the page opens (and again when the tab gets
 * focus), so checkPlan() can answer INSTANTLY on a button click, with no
 * waiting for the API. It only calls the API on click if the first load has
 * not finished or has failed.
 */
const usePlanCheck = () => {
  const [plan, setPlan] = useState({ loaded: false, expiry: "" });
  const planRef = useRef(plan);
  planRef.current = plan;

  const refresh = useCallback(async () => {
    try {
      const res = await getEvents();
      const expiry = res?.planExpiryDate ? String(res.planExpiryDate).slice(0, 10) : "";
      setPlan({ loaded: true, expiry });
      return { loaded: true, expiry };
    } catch (err) {
      console.error("Plan check failed:", err);
      return { loaded: false, expiry: "" };
    }
  }, []);

  // load on page open + refresh when the admin comes back to this tab (e.g. after buying a plan)
  useEffect(() => {
    refresh();
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  const checkPlan = useCallback(async () => {
    // already known -> answer right now, refresh quietly in the background
    if (planRef.current.loaded) {
      refresh();
      return evaluate(planRef.current.expiry);
    }
    // not known yet -> ask the API once
    const fresh = await refresh();
    if (!fresh.loaded) {
      return { ok: false, message: "Could not verify your plan right now. Please try again." };
    }
    return evaluate(fresh.expiry);
  }, [refresh]);

  return { checkPlan };
};

export default usePlanCheck;
