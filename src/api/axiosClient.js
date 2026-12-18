// import axios from "axios";

// const KEYS = ["accessToken", "refreshToken", "user"];

// // never crashes the app.
// export const storage = {
//   getItem: (k) => {
//     try {
//       return localStorage.getItem(k);
//     } catch {
//       return null;
//     }
//   },
//   setItem: (k, v) => {
//     try {
//       localStorage.setItem(k, String(v));
//     } catch {
//       /* ignore */
//     } 
//   },
//   removeItem: (k) => {
//     try {
//       localStorage.removeItem(k);
//     } catch {
//       /* ignore */
//     }
//   },
// };

// // Clean up leftovers from the sessionStorage version, if any
// try {
//   KEYS.forEach((k) => sessionStorage.removeItem(k));
// } catch {
//   /* ignore */
// }

// const api = axios.create({
//    //baseURL: "https://eventcert.com/api",
//   baseURL: "https://localhost:7151",
//   withCredentials: true,
// });


// // Separate LIVE image path
// export const IMAGE_BASE_URL = (
//   import.meta.env.VITE_IMAGE_BASE_URL ||
//   "http://eventcert.com/home/rimg"
// ).replace(/\/$/, "");


// export const tokenStore = {
//   get access() {
//     return storage.getItem("accessToken");
//   },
//   get refresh() {
//     return storage.getItem("refreshToken");
//   },
//   set({ accessToken, refreshToken }) {
//     if (accessToken) storage.setItem("accessToken", accessToken);
//     if (refreshToken) storage.setItem("refreshToken", refreshToken);
//   },
//   clear() {
//     KEYS.forEach((k) => storage.removeItem(k));
//   },
// };

// // Send the user back to the right login page after the session dies
// const forceLogout = () => {
//   const path = window.location.pathname;
//   const wasCPanel = path.startsWith("/cpanel");
//   tokenStore.clear();

//   const target = wasCPanel ? "/cpanel" : "/";
//   if (path !== target) {
//     window.location.href = target;
//   }
// };

// // If another tab logs out (tokens removed), log out this tab too
// window.addEventListener("storage", (e) => {
//   if (e.key === "accessToken" && e.newValue === null) {
//     const path = window.location.pathname;
//     const isProtected =
//       path.startsWith("/admin") ||
//       (path.startsWith("/cpanel") && path !== "/cpanel");
//     if (isProtected) {
//       window.location.href = path.startsWith("/cpanel") ? "/cpanel" : "/";
//     }
//   }
// });

// // Attach the access token to every request
// api.interceptors.request.use((config) => {
//   if (tokenStore.access) {
//     config.headers.Authorization = `Bearer ${tokenStore.access}`;
//   }

//   return config;
// });

// // One refresh at a time (backend rotates refresh tokens)
// let refreshing = null;

// api.interceptors.response.use(
//   (res) => res,
//   async (error) => {
//     const original = error.config;
//     const url = original?.url || "";

//     // Some servers (IIS / hosting firewall) block PATCH with 403/405.
//     // Retry once as POST (the API has matching [HttpPost] routes).
//     const blockedStatus = error.response?.status;
//     if (
//       original &&
//       String(original.method).toLowerCase() === "patch" &&
//       (blockedStatus === 403 || blockedStatus === 405) &&
//       !original._patchAsPost
//     ) {
//       original._patchAsPost = true;
//       original.method = "post";
//       original.headers = { ...original.headers, "X-HTTP-Method-Override": "PATCH" };
//       return api(original);
//     }
//     const isAuthCall =
//       url.includes("/auth/login") ||
//       url.includes("/auth/superadmin/login") ||
//       url.includes("/auth/google-login") ||
//       url.includes("/auth/refresh-token");

//     if (error.response?.status === 401 && original && !isAuthCall) {
//       // Refresh token missing (deleted manually, expired cleanup, other tab logout)
//       if (!tokenStore.refresh) {
//         forceLogout();
//         return Promise.reject(error);
//       }

//       if (!original._retry) {
//         original._retry = true;
//         try {
//           refreshing ??= api
//             .post("/auth/refresh-token", {
//               accessToken: tokenStore.access,
//               refreshToken: tokenStore.refresh,
//             })
//             .finally(() => {
//               refreshing = null;
//             });

//           const { data } = await refreshing;
//           tokenStore.set(data);
//           original.headers.Authorization = `Bearer ${data.accessToken}`;
//           return api(original);
//         } catch (refreshError) {
//           // Refresh token invalid/expired/revoked
//           forceLogout();
//           return Promise.reject(refreshError);
//         }
//       }
//     }
//     return Promise.reject(error);
//   }
// );

// export default api;

import axios from "axios";

const KEYS = ["accessToken", "refreshToken", "user"];

// never crashes the app.
export const storage = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, String(v));
    } catch {
      /* ignore */
    } 
  },
  removeItem: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

// Clean up leftovers from the sessionStorage version, if any
try {
  KEYS.forEach((k) => sessionStorage.removeItem(k));
} catch {
  /* ignore */
}

const api = axios.create({
  baseURL: "https://eventcert.com/api",
  //  baseURL: "https://localhost:7151",
  withCredentials: true,
});


// Separate LIVE image path
export const IMAGE_BASE_URL = (
  import.meta.env.VITE_IMAGE_BASE_URL ||
  "http://eventcert.com/home/rimg"
).replace(/\/$/, "");


export const tokenStore = {
  get access() {
    return storage.getItem("accessToken");
  },
  get refresh() {
    return storage.getItem("refreshToken");
  },
  set({ accessToken, refreshToken }) {
    if (accessToken) storage.setItem("accessToken", accessToken);
    if (refreshToken) storage.setItem("refreshToken", refreshToken);
  },
  clear() {
    KEYS.forEach((k) => storage.removeItem(k));
  },
};

// Send the user back to the right login page after the session dies
const forceLogout = () => {
  const path = window.location.pathname;
  const wasCPanel = path.startsWith("/cpanel");
  tokenStore.clear();

  const target = wasCPanel ? "/cpanel" : "/";
  if (path !== target) {
    window.location.href = target;
  }
};

// If another tab logs out (tokens removed), log out this tab too
window.addEventListener("storage", (e) => {
  if (e.key === "accessToken" && e.newValue === null) {
    const path = window.location.pathname;
    const isProtected =
      path.startsWith("/admin") ||
      (path.startsWith("/cpanel") && path !== "/cpanel");
    if (isProtected) {
      window.location.href = path.startsWith("/cpanel") ? "/cpanel" : "/";
    }
  }
});

// Attach the access token to every request
api.interceptors.request.use((config) => {
  if (tokenStore.access) {
    config.headers.Authorization = `Bearer ${tokenStore.access}`;
  }

  return config;
});

// One refresh at a time (backend rotates refresh tokens)
let refreshing = null;

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const url = original?.url || "";

    // Some servers (IIS / hosting firewall) block PATCH with 403/405.
    // Retry once as POST (the API has matching [HttpPost] routes).
    const blockedStatus = error.response?.status;
    if (
      original &&
      String(original.method).toLowerCase() === "patch" &&
      (blockedStatus === 403 || blockedStatus === 405) &&
      !original._patchAsPost
    ) {
      original._patchAsPost = true;
      original.method = "post";
      return api(original);
    }
    const isAuthCall =
      url.includes("/auth/login") ||
      url.includes("/auth/superadmin/login") ||
      url.includes("/auth/google-login") ||
      url.includes("/auth/refresh-token");

    if (error.response?.status === 401 && original && !isAuthCall) {
      // Refresh token missing (deleted manually, expired cleanup, other tab logout)
      if (!tokenStore.refresh) {
        forceLogout();
        return Promise.reject(error);
      }

      if (!original._retry) {
        original._retry = true;
        try {
          refreshing ??= api
            .post("/auth/refresh-token", {
              accessToken: tokenStore.access,
              refreshToken: tokenStore.refresh,
            })
            .finally(() => {
              refreshing = null;
            });

          const { data } = await refreshing;
          tokenStore.set(data);
          original.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(original);
        } catch (refreshError) {
          // Refresh token invalid/expired/revoked
          forceLogout();
          return Promise.reject(refreshError);
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;