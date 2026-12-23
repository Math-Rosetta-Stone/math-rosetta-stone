#!/bin/sh
set -eu
dir=/etc/nginx/certs

# nginx refuses to start without a certificate. Until a real one is in place, use a
# self-signed stand-in so the site is reachable over HTTPS (with a browser warning).
if [ ! -s "$dir/fullchain.pem" ] || [ ! -s "$dir/privkey.pem" ]; then
    echo "No certificate in $dir, creating a self-signed one for ${DOMAIN}"
    openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
        -keyout "$dir/privkey.pem" -out "$dir/fullchain.pem" \
        -subj "/CN=${DOMAIN}" -addext "subjectAltName=DNS:${DOMAIN}" 2>/dev/null
fi

# Pick up renewed certificates without a restart.
(while sleep 6h; do nginx -s reload; done) &
