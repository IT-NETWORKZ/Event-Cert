import api from "./axiosClient";

// first value that is present among the possible field names
const pick = (obj, ...keys) => {
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== "") return obj[key];
  }
  return "";
};

// true / false, or null when the API sends no status
const toBool = (v) => {
  const s = String(v).trim().toLowerCase();
  if (["true", "1", "enabled", "active"].includes(s)) return true;
  if (["false", "0", "disabled", "inactive"].includes(s)) return false;
  return null;
};

// backend admin -> table row
export const normalizeAdmin = (a) => {
  // used only if the API sends one full name instead of first / last
  const [first = "", ...rest] = String(pick(a, "name", "fullName")).trim().split(/\s+/);

  return {
    id: pick(a, "userId", "userID", "id"),
    firstName: pick(a, "firstName", "fName") || first,
    lastName: pick(a, "lastName", "lName") || rest.join(" "),
    email: pick(a, "email", "emailId"),
    mobile: pick(a, "mobile", "mobileNo", "phoneNumber", "contactNo"),
    enabled: toBool(pick(a, "nBit", "isActive", "isEnabled", "enabled", "status", "isApproved")),
  };
};

// GET /superadmin/admins  -> { success, message, totalRecords, admins }
export const getAdmins = async () => {
  const { data } = await api.get("/superadmin/admins");
  if (data?.admins?.length) console.log("Sample admin from API:", data.admins[0]);
  return (data?.admins ?? []).map(normalizeAdmin);
};

// POST /superadmin/admins/{userId}/status   body: { nBit: true | false }
export const setAdminStatus = async (userId, enabled) => {
  const { data } = await api.post(`/superadmin/admins/${userId}/status`, { nBit: !!enabled });
  return data;
};
