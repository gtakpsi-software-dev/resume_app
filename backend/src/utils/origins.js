const ORIGINS = [
  'https://gtakpsi-resume-app.vercel.app',
  'http://localhost:3000',
  ...(process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean),
];

const siteOrigin = (req) => {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  const origin = req.get('origin');
  return origin && ORIGINS.includes(origin) ? origin : null;
};

module.exports = { ORIGINS, siteOrigin };
