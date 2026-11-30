const csvCell = (value) => {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const downloadRoundCsv = (label, links) => {
  const origin = window.location.origin;
  const rows = [
    ["First Name", "Last Name", "Email", "Link"],
    ...links.map((l) => [l.firstName, l.lastName, l.email, `${origin}/alumni-update#${l.token}`]),
  ];
  const blob = new Blob([rows.map((row) => row.map(csvCell).join(",")).join("\r\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${label.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "update-round"}-links.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
