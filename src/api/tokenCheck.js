import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { tokenStore } from "./axiosClient";

// exp (seconds) of a JWT, or null when it cannot be read
const tokenExpiry = (token) => {
  try {
    const part = String(token).split(".")[1];
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    return Number(JSON.parse(json).exp) || null;
  } catch {
    return null;
  }
};

// true  -> the admin can call the API:
//          a live access token, or an expired one that can still be renewed with the refresh token
export const hasValidAdminToken = () => {
  const access = tokenStore.access;
  if (!access) return false;
  const exp = tokenExpiry(access);
  if (exp && exp * 1000 > Date.now() + 5000) return true;
  return Boolean(tokenStore.refresh); // axiosClient renews the access token on the next call
};

// Put this at the top of every admin page: no valid token -> back to the home page.
// It re-checks every 30 s and when the tab gets focus again (e.g. after a logout in another tab).
export const useAdminTokenCheck = (redirectTo = "/") => {
  const navigate = useNavigate();
  useEffect(() => {
    const check = () => {
      if (!hasValidAdminToken()) {
        tokenStore.clear();
        navigate(redirectTo, { replace: true });
      }
    };
    check();
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [navigate, redirectTo]);
};
