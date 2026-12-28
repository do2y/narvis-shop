import { readFileSync } from "node:fs";

const rows = readFileSync(process.argv[2], "utf8").trim().split("\n").map((l) => JSON.parse(l));
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const groups = {};
for (const r of rows) (groups[`${r.condition}|${r.tabs}`] ??= []).push(r);
console.log("condition | tabs | n | issue min/med/max | dist | sameId | sse ok rounds | errors | skew max | offsets(ms) range | zeroed");
for (const [k, g] of Object.entries(groups)) {
  const iss = g.map((r) => r.issueRequests);
  const dist = {};
  for (const v of iss) dist[v] = (dist[v] ?? 0) + 1;
  const offs = g.flatMap((r) => r.issueArrivalOffsetsMs);
  const zeroed = [...new Set(g.flatMap((r) => r.perTab.map((t) => t.zeroedTimers)))];
  console.log(
    k.replace("|", " | "),
    "|", g.length,
    "|", `${Math.min(...iss)}/${median(iss)}/${Math.max(...iss)}`,
    "|", JSON.stringify(dist),
    "|", g.filter((r) => r.allSameSessionId).length,
    "|", g.filter((r) => r.sseConnectedTabs === r.tabs).length,
    "|", g.filter((r) => r.error).length,
    "|", Math.max(...g.map((r) => r.clickSkewMs)),
    "|", `${Math.min(...offs)}-${Math.max(...offs)}`,
    "|", zeroed.join(","),
    "| tickets", g.reduce((a, r) => a + r.ticketRequests, 0),
    "| unhandled", g.reduce((a, r) => a + r.unhandled.length, 0),
    "| distinctIds/round", JSON.stringify(g.map((r) => new Set(r.sessionIds).size)),
  );
}
