#!/bin/sh
# Vérification automatique de la PRODUCTION, à lancer SUR LE SERVEUR après `up -d` :
#   sh infra/production/verify.sh infra/production/.env.production
# Contrôle : services, HTTPS, santé (application + base), aucune porte de
# prévisualisation ni noindex, API privées fermées, certificat refusé pour un domaine
# inconnu, configuration indispensable à la vente. N'affiche jamais aucun secret.
set -eu
ENV_FILE="${1:-infra/production/.env.production}"
COMPOSE="docker compose -p yamacommerce-production -f $(dirname "$0")/docker-compose.yml --env-file $ENV_FILE"
# shellcheck disable=SC1090
. "$ENV_FILE"
D="$PLATFORM_DOMAIN"
CURL="curl -sS --max-time 60 ${CURL_EXTRA:-}"
ok() { echo "  ✓ $1"; }
ko() { echo "  ✗ $1" >&2; exit 1; }
warn() { echo "  ! $1"; }

echo "1. Services"
for s in db redis web worker caddy; do
  state="$($COMPOSE ps --format '{{.State}}' "$s" 2>/dev/null || true)"
  [ "$state" = "running" ] && ok "$s en marche" || ko "$s : état « ${state:-absent} »"
done
[ "$($COMPOSE ps -a --format '{{.ExitCode}}' migrate)" = "0" ] && ok "migrate terminé sans erreur" || ko "migrate en échec (docker compose logs migrate)"

echo "2. HTTPS et santé"
[ "$($CURL -o /dev/null -w '%{http_code}' "https://$D/api/health")" = "200" ] && ok "https://$D/api/health : application et base joignables" || ko "santé en échec sur https://$D"
[ "$($CURL -o /dev/null -w '%{http_code}' "http://$D/")" = "308" ] && ok "HTTP redirigé vers HTTPS" || warn "redirection HTTP → HTTPS non vérifiée"
code="$($CURL -o /dev/null -w '%{http_code}' "https://$D/")"
[ "$code" = "200" ] && ok "accueil de la plateforme (200), sans porte d'accès" || ko "accueil : $code"
$CURL -D - -o /dev/null "https://$D/" | grep -qi '^x-robots-tag: .*noindex' && ko "en-tête noindex présent (réglage de prévisualisation ?)" || ok "plateforme indexable"
$CURL -D - -o /dev/null "https://$D/" | grep -qi '^strict-transport-security' && ok "HSTS" || ko "HSTS absent"

echo "3. Accès privés"
[ "$($CURL -o /dev/null -w '%{http_code}' "https://$D/api/internal/site-publishing/promote")" = "404" ] && ok "appels internes fermés depuis Internet" || ko "/api/internal joignable depuis Internet"
c="$($CURL -o /dev/null -w '%{http_code}' "https://$D/dashboard")"
[ "$c" = "307" ] || [ "$c" = "302" ] && ok "tableau de bord : connexion exigée" || ko "tableau de bord sans connexion : $c"
ask="$($COMPOSE exec -T web node -e "fetch('http://localhost:3000/api/domains/ask?domain=inconnu-$(date +%s).example.com').then((r) => process.stdout.write(String(r.status)))")"
[ "$ask" = "403" ] && ok "certificat refusé pour un domaine inconnu" || ko "l'émission de certificat n'est pas filtrée"
demos="$($COMPOSE exec -T db psql -U yamacommerce_owner -d yamacommerce -Atc 'SELECT count(*) FROM "Tenant" WHERE "isDemo"')"
[ "$demos" = "0" ] && ok "aucune entreprise de démonstration" || warn "$demos entreprise(s) de démonstration en base"

echo "4. Configuration de vente (valeurs non affichées)"
[ "${SAAS_BILLING_PROVIDER:-}" = "chariow" ] && [ -n "${CHARIOW_SECRET_KEY:-}" ] && [ -n "${CHARIOW_WEBHOOK_SECRET:-}" ] && ok "abonnements Chariow configurés" || warn "Chariow incomplet : les abonnements ne peuvent pas être encaissés"
[ -n "${RESEND_API_KEY:-}" ] && [ -n "${EMAIL_FROM:-}" ] && ok "e-mails configurés" || warn "e-mails non configurés : notifications non envoyées, alertes masquées"
missing=""
for k in PLATFORM_LEGAL_NAME PLATFORM_LEGAL_ADDRESS PLATFORM_LEGAL_EMAIL PLATFORM_LEGAL_NINEA PLATFORM_LEGAL_RCCM PLATFORM_LEGAL_DIRECTOR; do
  eval "v=\${$k:-}"; [ -n "$v" ] || missing="$missing $k"
done
[ -z "$missing" ] && ok "identité légale renseignée (relecture juridique à faire)" || warn "pages légales incomplètes :$missing"
[ -n "${HEALTHCHECK_PING_URL:-}" ] && ok "surveillance configurée" || warn "surveillance non configurée (HEALTHCHECK_PING_URL)"
echo "Production vérifiée (les « ! » restent à régler avant l'ouverture au public)."
