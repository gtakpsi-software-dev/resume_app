const YEARS_BACK = 8;
const FALL_STARTS_MONTH = 7;

export const currentPledgeClass = (now = new Date()) => ({
  term: now.getMonth() >= FALL_STARTS_MONTH ? "Fall" : "Spring",
  year: now.getFullYear(),
});

export const pledgeClassLabel = (pc) => (pc?.term && pc?.year ? `${pc.term} '${String(pc.year).slice(-2)}` : "");

export const pledgeClassValue = (pc) => (pc?.term && pc?.year ? `${pc.term} ${pc.year}` : "");

export const parsePledgeClassValue = (value) => {
  const [term, year] = String(value || "").split(" ");
  return term && year ? { term, year: Number(year) } : null;
};

export const pledgeClassOptions = (current, now = new Date()) => {
  const year = now.getFullYear();
  const latest = currentPledgeClass(now);
  const options = [];
  for (let y = latest.year; y >= year - YEARS_BACK; y -= 1) {
    if (y < latest.year || latest.term === "Fall") options.push({ term: "Fall", year: y });
    options.push({ term: "Spring", year: y });
  }
  const values = options.map(pledgeClassValue);
  const extra = current && !values.includes(pledgeClassValue(current)) ? [current] : [];
  return [...extra, ...options].map((pc) => ({ value: pledgeClassValue(pc), label: pledgeClassLabel(pc) }));
};
