export const FIELD_LABELS = {
  firstName: "First name",
  lastName: "Last name",
  altName: "Also goes by",
  status: "Status",
  tier: "Dues tier",
  directorships: "Directorships",
  major: "Major",
  pledgeClass: "Pledge class",
  standing: "Year",
  graduation: "Graduation",
  house: "House",
  family: "Family",
  phone: "Phone",
  linkedin: "LinkedIn",
  hometown: "Hometown",
  gtEmail: "GT email",
  gtUsername: "GT username",
  dietary: "Dietary restrictions",
  gender: "Gender",
  birthday: "Birthday",
  venmo: "Venmo",
  zelle: "Zelle",
  gtid: "GTID",
};

export const STATUSES = ["Active", "Experienced", "TI", "GSP", "BR", "BIP", "AB", "LoA", "GAP"];
export const TIERS = ["Blue", "Gold"];

export const PUBLIC_DETAILS = ["directorships", "family", "house", "hometown", "status"];
export const PRIVATE_DETAILS = ["tier", "gtEmail", "gtUsername", "dietary", "gender", "birthday", "venmo", "zelle"];

export const CORRECTABLE = [
  "firstName",
  "lastName",
  "altName",
  "major",
  "pledgeClass",
  "standing",
  "status",
  "directorships",
  "house",
  "family",
  "hometown",
  "phone",
  "linkedin",
  "gtEmail",
  "gtUsername",
  "dietary",
  "gender",
  "birthday",
  "venmo",
  "zelle",
];

export const EDIT_GROUPS = [
  { title: "Name", keys: ["firstName", "lastName", "altName"] },
  { title: "Chapter", keys: ["status", "tier", "pledgeClass", "directorships", "house", "family"] },
  { title: "School", keys: ["major", "standing", "graduation", "gtEmail", "gtUsername"] },
  { title: "Contact", keys: ["phone", "linkedin", "hometown"] },
  { title: "Private", keys: ["dietary", "gender", "birthday", "venmo", "zelle"] },
];

export const formatBirthday = (value) => {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(undefined, { month: "long", day: "numeric", timeZone: "UTC" });
};

export const detailText = (key, value) => {
  if (Array.isArray(value)) return value.join(", ");
  if (key === "birthday") return formatBirthday(value);
  return value || "";
};
