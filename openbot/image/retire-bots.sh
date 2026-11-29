#!/bin/bash
# Retire Bots that a newer LedgerLoop package no longer declares. OpenBot keeps a package Bot's
# row when it leaves the package (docs: configuration.md, "Deleting a file does not remove the
# Bot"), so this sets deleted_at on the listed ids once the database is up. Runs in the
# background at every start; does nothing when there is nothing to retire.
LIST=/opt/ledgerloop-retired-bots.txt
[ -s "$LIST" ] || exit 0
ids=$(grep -E '^[a-z0-9-]+$' "$LIST" | sed "s/.*/'&'/" | paste -sd, -)
[ -n "$ids" ] || exit 0
for i in $(seq 1 120); do
  if [ -f /var/lib/postgresql/pgpassword ]; then
    out=$(PGPASSWORD=$(cat /var/lib/postgresql/pgpassword) psql -h 127.0.0.1 -U openbot -d openbot -tAc \
      "update agent_profiles set deleted_at = now() where agent_id in ($ids) and deleted_at is null" 2>/dev/null) && {
      echo "{\"type\":\"ledgerloop-retired-bots\",\"result\":\"$out\"}"; exit 0; }
  fi
  sleep 5
done
echo '{"type":"ledgerloop-retired-bots","result":"database never answered"}'
