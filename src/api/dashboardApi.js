import api from "./axiosClient";

/* ---------- SUPERADMIN DASHBOARD COUNTS ---------- */

// [state key, endpoint, field in the response]
const COUNT_APIS = [
  ["registrations", "/superadmin/registration-count", "totalRegistrations"],
  ["adminRegistrations", "/superadmin/admin-registration-count", "totalAdminRegistrations"],
  ["events", "/superadmin/event-count", "totalEvents"],
  ["feedback", "/superadmin/feedback-count", "totalFeedback"],
  ["cardDesigns", "/superadmin/card-design-count", "totalCards"],
  ["emailCards", "/superadmin/email-cards-generated-count", "totalEmailCardsGenerated"],
];

// Returns { registrations, adminRegistrations, events, feedback, cardDesigns, emailCards }
// A failed API gives null for its own card only; the other cards still load.
export const getDashboardCounts = async () => {
  const results = await Promise.allSettled(
    COUNT_APIS.map(async ([, url, field]) => {
      const { data } = await api.get(url);
      const value = Number(data?.[field]);
      if (data?.[field] == null || Number.isNaN(value)) {
        throw new Error(`"${field}" missing in response of ${url}`);
      }
      return value;
    })
  );

  return COUNT_APIS.reduce((counts, [key], i) => {
    const result = results[i];
    if (result.status === "rejected") console.error(result.reason);
    counts[key] = result.status === "fulfilled" ? result.value : null;
    return counts;
  }, {});
};
