// Builds dist/activity.svg from the public contribution calendar.
// Runs in GitHub Actions with the built-in token; no third-party service involved.
import { mkdirSync, writeFileSync } from "node:fs";

const login = process.env.GH_LOGIN;
const token = process.env.GH_TOKEN;
if (!login || !token) throw new Error("GH_LOGIN and GH_TOKEN are required");

const query = `query($login:String!){ user(login:$login){ contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } } } }`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-activity-card" },
  body: JSON.stringify({ query, variables: { login } }),
});
if (!res.ok) throw new Error(`GitHub API returned ${res.status}`);
const json = await res.json();
if (json.errors) throw new Error(JSON.stringify(json.errors));

const cal = json.data.user.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap((w) => w.contributionDays);
const weekTotals = cal.weeks.map((w) => ({
  start: w.contributionDays[0].date,
  total: w.contributionDays.reduce((n, d) => n + d.contributionCount, 0),
}));
const bestWeek = weekTotals.reduce((a, b) => (b.total > a.total ? b : a), weekTotals[0]);
const best = days.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a), days[0]);

const fmt = (n) => n.toLocaleString("en-US");
const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthYear = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const range = `${monthYear(days[0].date)} - ${monthYear(days[days.length - 1].date)}`;

const col = (x, value, label, sub, big) => `
  <g transform="translate(${x},0)" text-anchor="middle" font-family="'Segoe UI', Ubuntu, sans-serif">
    <text y="${big ? 88 : 84}" font-size="${big ? 34 : 28}" font-weight="700" fill="${big ? "#bf91f3" : "#70a5fd"}">${value}</text>
    <text y="${big ? 122 : 114}" font-size="${big ? 15 : 14}" font-weight="${big ? 700 : 400}" fill="${big ? "#bf91f3" : "#70a5fd"}">${label}</text>
    <text y="${big ? 146 : 140}" font-size="12" fill="#38bdae">${sub}</text>
  </g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="495" height="195" viewBox="0 0 495 195" role="img" aria-label="Contribution activity for ${login}">
  <rect width="495" height="195" rx="4.5" fill="#1a1b27"/>
  <line x1="165" y1="28" x2="165" y2="170" stroke="#e4e2e2" stroke-width="1"/>
  <line x1="330" y1="28" x2="330" y2="170" stroke="#e4e2e2" stroke-width="1"/>
  ${col(82.5, fmt(bestWeek.total), "Best Week", "Week of " + shortDate(bestWeek.start), false)}
  ${col(247.5, fmt(cal.totalContributions), "Last 12 Months", range, true)}
  ${col(412.5, fmt(best.contributionCount), "Busiest Day", shortDate(best.date), false)}
</svg>
`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/activity.svg", svg);
console.log(`activity.svg: ${cal.totalContributions} contributions, best week ${bestWeek.total} from ${bestWeek.start}, best day ${best.contributionCount} on ${best.date}`);
