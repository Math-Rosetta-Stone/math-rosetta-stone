FROM nginx:1.29-alpine
RUN apk add --no-cache openssl
COPY proxy_params /etc/nginx/proxy_params
COPY default.conf.template /etc/nginx/templates/default.conf.template
COPY 40-certificates.sh /docker-entrypoint.d/40-certificates.sh
