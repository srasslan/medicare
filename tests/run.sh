#!/usr/bin/env bash
# Functional test of the whole app (jsdom + simulated clock + simulated Android plugins). Needs Node 22+.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; W="${TMPDIR:-/tmp}/medicare-test"; mkdir -p "$W" && cd "$W"
cp "$HERE/test.mjs" . && cp "$HERE/../MediCare.jsx" app.jsx
echo '{"name":"mctest","private":true,"type":"module"}' > package.json
npm i --no-audit --no-fund react@18 react-dom@18 jsdom esbuild @sinonjs/fake-timers canvas >/dev/null
echo 'export { N, doExport, drawReport, makePdf, waText, toThumb, stockLeft, daysLeftOf, perDay, T, dayKey, labStatus };' >> app.jsx
npx esbuild app.jsx --bundle --format=esm --platform=node --jsx=automatic --external:react --external:react-dom --external:react/jsx-runtime --outfile=app.bundle.mjs --log-level=error
node test.mjs 2>&1 | grep -v "Not implemented"
