// Static data + service. Replace searchVerification() body with the real API call later.

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const svgUri = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const avatar = svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <rect width="200" height="200" fill="#fff"/>
  <circle cx="100" cy="100" r="96" fill="#000"/>
  <circle cx="100" cy="100" r="92" fill="#fff"/>
  <circle cx="100" cy="76" r="30" fill="#000"/>
  <path d="M40 176c4-38 30-56 60-56s56 18 60 56a92 92 0 0 1-120 0z" fill="#000"/>
  <path d="M92 124h16l-4 22 4 24h-16l4-24z" fill="#fff"/>
</svg>`);

const certImage = ({ heading, line, name, c1, c2, accent = "#d4a55a" }) =>
  svgUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="#fff"/>
  <rect x="24" y="24" width="752" height="752" fill="none" stroke="${accent}" stroke-width="6"/>
  <rect x="40" y="40" width="720" height="720" fill="none" stroke="${accent}" stroke-width="2"/>
  <circle cx="400" cy="170" r="56" fill="none" stroke="${c1}" stroke-width="8"/>
  <text x="400" y="300" text-anchor="middle" font-family="Georgia,serif" font-size="40" font-weight="700" letter-spacing="6" fill="${c1}">${esc(heading)}</text>
  <text x="400" y="350" text-anchor="middle" font-family="Arial,sans-serif" font-size="20" letter-spacing="3" fill="${c1}">${esc(line)}</text>
  <text x="400" y="470" text-anchor="middle" font-family="Georgia,serif" font-size="56" fill="${accent}">${esc(name)}</text>
  <rect x="170" y="540" width="460" height="5" fill="${c1}"/>
  <rect x="0" y="600" width="800" height="200" fill="url(#g)"/>
  <g fill="${accent}" opacity=".8">
    <circle cx="140" cy="660" r="3"/><circle cx="260" cy="720" r="2"/><circle cx="380" cy="650" r="3"/>
    <circle cx="520" cy="710" r="2"/><circle cx="640" cy="670" r="3"/><circle cx="700" cy="740" r="2"/>
  </g>
</svg>`);

const mk = (name, title, event, line, c1, c2) =>
  certImage({ heading: title.toUpperCase(), line, name, c1, c2 });

export const verificationRecords = [
  {
    id: "CW-2026-0001",
    name: "Radhika",
    certificate: ".Net Developer",
    event: ".Net Developer / TCCS",
    issueDate: "08-Oct-2026",
    photo: avatar,
    images: [
      mk("Radhika", "Certificate", "TCCS", "OF ACHIEVEMENT", "#6b0a45", "#4a0030"),
      mk("Radhika", "Appreciation", "TCCS", "FOR PARTICIPATION", "#0b3d5c", "#06283d"),
      mk("Radhika", "Invitation", "TCCS", "COME AND BE PART OF OUR HAPPINESS", "#6b0a45", "#3a0026"),
    ],
  },
  {
    id: "CW-2026-0002",
    name: "Radhika",
    certificate: "React Developer",
    event: "React Workshop / ITNetworkZ",
    issueDate: "21-Oct-2026",
    photo: avatar,
    images: [
      mk("Radhika", "Certificate", "React", "OF COMPLETION", "#124734", "#0a2e21"),
      mk("Radhika", "Appreciation", "React", "FOR PARTICIPATION", "#0b3d5c", "#06283d"),
    ],
  },
  {
    id: "CW-2026-0003",
    name: "Radhika",
    certificate: "Web Technology Trainer",
    event: "Faculty Development Program",
    issueDate: "02-Nov-2026",
    photo: avatar,
    images: [mk("Radhika", "Certificate", "FDP", "OF EXCELLENCE", "#5a3a00", "#3a2400")],
  },
  {
    id: "CW-2026-0004",
    name: "Radhika",
    certificate: "Fabric.js Designer",
    event: "Design Sprint / CertWala",
    issueDate: "15-Nov-2026",
    photo: avatar,
    images: [
      mk("Radhika", "Certificate", "Design", "OF MERIT", "#3b1a6b", "#25104a"),
      mk("Radhika", "Appreciation", "Design", "FOR CONTRIBUTION", "#6b0a45", "#4a0030"),
    ],
  },
  {
    id: "CW-2026-0101",
    name: "Amit Sharma",
    certificate: "SQL Server Developer",
    event: "Database Bootcamp / ITNetworkZ",
    issueDate: "12-Sep-2026",
    photo: avatar,
    images: [
      mk("Amit Sharma", "Certificate", "SQL", "OF COMPLETION", "#0b3d5c", "#06283d"),
      mk("Amit Sharma", "Appreciation", "SQL", "FOR PARTICIPATION", "#124734", "#0a2e21"),
    ],
  },
];

// ---- Swap this for the real API later ----
// export const searchVerification = async ({ name, id }) => {
//   const res = await fetch(`/api/verification?name=${encodeURIComponent(name)}&id=${encodeURIComponent(id)}`);
//   return res.json(); // expected: [{ id, name, certificate, event, issueDate, photo, images: [url, ...] }]
// };
export const searchVerification = ({ name = "", id = "" }) =>
  new Promise((resolve) => {
    const n = name.trim().toLowerCase();
    const i = id.trim().toLowerCase();
    setTimeout(() => {
      resolve(
        verificationRecords.filter(
          (r) =>
            (!n || r.name.toLowerCase().includes(n)) &&
            (!i || r.id.toLowerCase() === i)
        )
      );
    }, 500);
  });
