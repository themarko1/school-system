import 'server-only';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return v;
}

export const env = {
  get secret() {
    const s = required('APP_SECRET');
    if (process.env.NODE_ENV === 'production' && s.length < 32) throw new Error('APP_SECRET must be at least 32 characters.');
    return s;
  },
  // On Railway, APP_URL defaults to the service's public domain.
  get appUrl() { return publicUrl().replace(/\/$/, ''); },
  get secureCookies() { return publicUrl().startsWith('https://'); },
};

function publicUrl() {
  if (process.env.APP_URL) return process.env.APP_URL;
  if (process.env.RAILWAY_PUBLIC_DOMAIN) return `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
  return 'http://localhost:3000';
}
