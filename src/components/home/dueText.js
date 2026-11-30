import { formatDeadline } from "@/lib/feedbackFormat";

const DAY = 24 * 60 * 60 * 1000;

export const dueText = (deadline) => {
  if (!deadline) return "";
  const ms = new Date(deadline) - Date.now();
  if (ms <= 0) return `Closed ${formatDeadline(deadline)}`;
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / (60 * 60 * 1000));
  const left = days > 0 ? `${days}d ${hours}h left` : `${Math.max(1, hours)}h left`;
  return `Due ${formatDeadline(deadline)} · ${left}`;
};
