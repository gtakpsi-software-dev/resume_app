const SCORE_HEX = { 1: "#d64545", 2: "#ee8434", 3: "#e7b416", 4: "#7bbf5a", 5: "#2f9e66" };

export const scoreLevel = (value) => (typeof value === "number" && value > 0 ? Math.min(5, Math.max(1, Math.round(value))) : null);

export const scoreColor = (value) => SCORE_HEX[scoreLevel(value)] || "#e6e1d3";

export const scoreInk = (value) => {
  const level = scoreLevel(value);
  return level === 1 || level === 5 ? "#ffffff" : "#14213d";
};

export const scoreTint = (value) => {
  const level = scoreLevel(value);
  return level ? `${SCORE_HEX[level]}29` : "#f7f5ef";
};
