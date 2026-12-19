#!/bin/sh
set -e
echo "Applying database migrations…"
node scripts/migrate.js
echo "Checking first-run setup…"
node scripts/seed.js
echo "Starting server on port ${PORT:-3000}"
exec node server.js
