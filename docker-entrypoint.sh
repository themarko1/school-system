#!/bin/sh
set -e
if [ "${#APP_SECRET}" -lt 32 ]; then
  echo "APP_SECRET is missing or shorter than 32 characters. It signs the QR codes on ID cards and receipts."
  echo "Set it once (openssl rand -base64 48) and do not change it after printing cards."
  exit 1
fi
echo "Applying database migrations…"
node scripts/migrate.js
echo "Checking first-run setup…"
node scripts/seed.js
# Demo data: set LOAD_SAMPLE_DATA=yes to fill an EMPTY school with sample classes, students (with photos),
# fees, marks and attendance. It never touches a school that already has students, so it is safe to leave on,
# but remove the variable once real data is entered.
if [ "$LOAD_SAMPLE_DATA" = "yes" ]; then
  echo "Loading sample data (only if the school has no students yet)…"
  ALLOW_SAMPLE=yes node scripts/seed-sample.js || echo "Sample data not loaded (see message above)."
fi
echo "Starting server on port ${PORT:-3000}"
exec node server.js
