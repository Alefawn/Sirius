#!/usr/bin/env bash
# Sobe a loja. Uso: bash abrir.sh [porta]
set -e
cd "$(dirname "$0")"
PORTA="${1:-4600}"
echo "Sirius Pratas em http://localhost:$PORTA"
PORT="$PORTA" exec node --env-file-if-exists=.env servidor/index.js
