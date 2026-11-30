export const GRAD_TERMS = ["Spring", "Fall"];

const YEARS_AHEAD = 6;
const YEARS_BACK = 1;

export const graduationLabel = (g) => (g?.term && g?.year ? `${g.term} '${String(g.year).slice(-2)}` : "");

export const graduationValue = (g) => (g?.term && g?.year ? `${g.term} ${g.year}` : "");

export const parseGraduationValue = (value) => {
  const [term, year] = String(value || "").split(" ");
  return term && year ? { term, year: Number(year) } : null;
};

export const graduationOptions = (current, now = new Date()) => {
  const year = now.getFullYear();
  const options = [];
  for (let y = year - YEARS_BACK; y <= year + YEARS_AHEAD; y += 1) GRAD_TERMS.forEach((term) => options.push({ term, year: y }));
  const values = options.map(graduationValue);
  const extra = current && !values.includes(graduationValue(current)) ? [current] : [];
  return [...extra, ...options].map((g) => ({ value: graduationValue(g), label: `${g.term} ${g.year}` }));
};
