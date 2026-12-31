import api, { tokenStore, storage } from "./axiosClient";

const save = (data) => {
  tokenStore.set(data);
  const user = {
    userId: data.userId,
    fullName: data.fullName,
    email: data.email,
    role: data.role,
    profilePicUrl: data.profilePicUrl,
  };
  storage.setItem("user", JSON.stringify(user));
  return user;
};


// ---------- role guard: each login form only accepts its own kind of account ----------
const isSuperAdminRole = (role) => String(role || "").toLowerCase().replace(/[\s_-]/g, "") === "superadmin";

// shaped like an axios error, so existing `err.response.data.message` handling shows it
const loginRejected = () => {
  const message = "Invalid email or password.";
  const err = new Error(message);
  err.response = { status: 401, data: { message } };
  return err;
};

// wrong login page: the server already issued tokens, so revoke them and never save them
const rejectLogin = async (data) => {
  try {
    await api.post("/auth/logout", { refreshToken: data?.refreshToken });
  } catch {
    /* ignore - nothing was saved locally anyway */
  }
  throw loginRejected();
};

// # ADMIN API //
// LOGIN: saves the tokens
export const login = async (email, password) => {
  const { data } = await api.post("/auth/login", { email, password });
  if (isSuperAdminRole(data?.role)) return rejectLogin(data); // SuperAdmin must use /cpanel
  return save(data);
};

// REGISTER: creates the account, does NOT save the tokens
export const register = async (payload) => {
  const { data } = await api.post("/auth/register", payload);
  return data;
};

export const googleLogin = async (idToken) => {
  const { data } = await api.post("/auth/google-login", { idToken });
  if (isSuperAdminRole(data?.role)) return rejectLogin(data);
  return save(data);
};

// export const forgotPassword = (email) =>
//   api.post("/auth/forgot-password", { email });

// Admin Forgot Password API
export const adminForgotPassword = async (email) => {
  const response = await api.post("/auth/admin/forgot-password", {
    email,
  });
  return response.data;
};

// Admin Reset Password API
export const adminResetPassword = async (token, newPassword, confirmPassword) => {
  const response = await api.post("/auth/admin/reset-password", {
    token,
    newPassword,
    confirmPassword,
  });
  return response.data;
};



// export const resetPassword = (token, newPassword) =>
//   api.post("/auth/reset-password", { token, newPassword });


// Admin logout: clear the session, then always land on the public home page "/"
// (SuperAdmin has its own superAdminlogout and keeps going to /cpanel)
export const logout = async () => {
  try {
    await api.post("/auth/logout", { refreshToken: tokenStore.refresh });
  } catch {
    // Ignore any network errors, always ensure local clearance happens
  } finally {
    tokenStore.clear(); // Clears accessToken, refreshToken, and user from localStorage
    // full redirect: wins over any route guard that would send the admin to /cpanel
    window.location.replace("/");
  }
};

// Admin Subscription Plans API
export const adminGetSubscriptionPlans = async () => {
  const { data } = await api.get("/admin/subscription/plans");
  return data; // { success, message, data: [...] }
};


// # SUPERADMIN API //
export const superAdminLogin = async (email, password) => {
  const { data } = await api.post("/auth/superadmin/login", { email, password });
  if (!isSuperAdminRole(data?.role)) return rejectLogin(data); // only SuperAdmin may use /cpanel
  return save(data);
};

// SuperAdmin Forgot Password 
export const superAdminForgotPassword = async (email) => {
  const { data } = await api.post("/auth/superadmin/forgot-password", { 
    Email: email 
  });
  return data;
};

// SuperAdmin Reset Password
export const superAdminResetPassword = async (token, newPassword, confirmPassword) => {
  const { data } = await api.post("/auth/superadmin/reset-password", {
    Token: token,
    NewPassword: newPassword,
    ConfirmPassword: confirmPassword,
  });
  return data;
};

// SuperAdmin Logout
export const superAdminlogout = async () => {
  try {
   
    await api.post("/auth/logout", { refreshToken: tokenStore.refresh });
  } catch (err) {
    
    console.error("Logout request failed, clearing local session anyway.", err);
  } finally {
    tokenStore.clear(); 
  }
};


// SuperAdmin - AddEvent Get all plans
export const getSuperAdminPlans = async () => {
  const { data } = await api.get("/superadmin/plans");
  const list = Array.isArray(data) ? data : data?.data || [];
  return [...list].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
};

// Fetch one plan using its ID
export const getPlanById = async (planId) => {
  const { data } = await api.get(`/superadmin/plans/${planId}`);
  return data;
};

// Create a new subscription plan
export const createPlans = async (payload) => {
  const { data } = await api.post("/superadmin/plans", payload);
  return data;
};

// Update an existing subscription plan
export const updatePlan = async (planId, payload) => {
  const { data } = await api.put(
    `/superadmin/plans/${planId}`,
    payload
  );
  return data;
};


// SuperAdmin - AddEvent - Toggle plan status (Enable / Disable)
export const togglePlanStatus = async (planId, currentStatus) => {
  // Toggle the current status to send the opposite boolean in the body
  const payload = { isActive: !currentStatus };
  const { data } = await api.patch(`/superadmin/plans/${planId}/status`, payload);
  return data;
};

// SuperAdmin - Get all admins list
export const getSuperAdminAdmins = async () => {
  const { data } = await api.get("/superadmin/admins");
  return data;
};


