# OpenBot with the LedgerLoop package built in. Pinned to the OpenBot release this package was
# tested against; bump the digest deliberately when upgrading.
FROM ghcr.io/copilotkit/openbot@sha256:dc918677149efd478bd0761dd2ddee2db9b3ba2bbf521c0e9e5af91a045541f0
COPY package /opt/ledgerloop
ENV TENANT_PACKAGE_DIR=/opt/ledgerloop \
    PORT=3001 \
    SERVER_PORT=3001 \
    EMBEDDED_POSTGRES=on \
    OPENBOT_SINGLE_USER=true \
    INTELLIGENCE_API_URL=https://api.intelligence.copilotkit.ai \
    INTELLIGENCE_GATEWAY_WS_URL=wss://realtime.intelligence.copilotkit.ai \
    COPILOTKIT_TELEMETRY_DISABLED=true
EXPOSE 3001
