# Lantern web client image.
#
# Serves the Lantern build at /web/ and passes every other request (API, images, streams, websockets)
# through to a Jellyfin server, so the browser only ever talks to one address and no CORS or
# server-address configuration is needed.
#
# Build context is the repository root, after `npm run build:production` has produced dist/.
# No RUN steps, so multi-arch builds need no emulation.

FROM nginx:1.30-alpine

LABEL org.opencontainers.image.title="Lantern" \
      org.opencontainers.image.description="Lantern: a modern web client for Jellyfin servers (unofficial fork of jellyfin-web)" \
      org.opencontainers.image.source="https://github.com/josh-Bernstein57/lantern" \
      org.opencontainers.image.licenses="GPL-2.0-or-later"

# Where the Jellyfin server is, as seen from this container.
# Default matches the service name in deploy/synology/compose.yaml.
ENV JELLYFIN_URL=http://jellyfin:8096

COPY deploy/docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY dist/ /usr/share/nginx/html/web/

EXPOSE 80
