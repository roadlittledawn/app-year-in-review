#!/bin/sh
# Runs the app at https://yearinreview.localtest.me:3010. Browsers convert video
# only on secure pages, so adding Live Photo clips can't be tested over http.
# The certificate is self-signed: the browser warns once, and you choose to continue.
set -eu
cd "$(dirname "$0")/.."

host=yearinreview.localtest.me
dir=.certs
if ! openssl x509 -checkend 86400 -noout -in "$dir/cert.pem" >/dev/null 2>&1; then
  mkdir -p "$dir"
  openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=$host" \
    -addext "subjectAltName=DNS:$host" -addext "extendedKeyUsage=serverAuth" \
    -keyout "$dir/key.pem" -out "$dir/cert.pem" 2>/dev/null
  chmod 600 "$dir/key.pem"
fi
exec npx next dev -p 3010 --experimental-https --experimental-https-key "$dir/key.pem" --experimental-https-cert "$dir/cert.pem"
