export const setAdminSession = (active) => {
  if (typeof window === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = active
    ? `admin_session=1; path=/; max-age=86400; SameSite=Strict${secure}`
    : `admin_session=; path=/; max-age=0; SameSite=Strict${secure}`;
};
