#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f ".env" ]; then
  echo "Copying .env.example to .env ..."
  cp .env.example .env
  echo "Please edit infra/.env before continuing."
fi

source ./.env

mkdir -p synapse
mkdir -p postgres-data

# Generate a default config if homeserver.yaml doesn't exist
if [ ! -f synapse/homeserver.yaml ]; then
  echo "Generating Synapse config for server: ${SYNAPSE_SERVER_NAME}"
  docker run --rm -it     -v "$(pwd)/synapse":/data     -e SYNAPSE_SERVER_NAME="${SYNAPSE_SERVER_NAME}"     -e SYNAPSE_REPORT_STATS=no     matrixdotorg/synapse:latest generate

  # Patch recommended dev toggles: disable registration from public, disable federation (can be turned on later)
  sed -i.bak 's/^enable_registration: .*/enable_registration: false/' synapse/homeserver.yaml || true
  sed -i.bak 's/^#enable_registration_without_verification: .*/enable_registration_without_verification: false/' synapse/homeserver.yaml || true
  echo "" >> synapse/homeserver.yaml
  echo "# Added by setup.sh:" >> synapse/homeserver.yaml
  echo "enable_registration: false" >> synapse/homeserver.yaml
  echo "allow_guest_access: false" >> synapse/homeserver.yaml
  echo "federation_domain_whitelist: []" >> synapse/homeserver.yaml
  echo "track_appservice_user_ips: true" >> synapse/homeserver.yaml
fi

echo "Setup completed. You can now run: docker compose up -d"
