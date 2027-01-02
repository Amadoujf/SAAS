# Pile sauvegardée et surveillée (sourcé par lib.sh et heartbeat.sh).
#   YCOM_STACK=preview     prévisualisation privée (défaut, infra/preview)
#   YCOM_STACK=production  plateforme en production (infra/production)
# Réglé dans /etc/ycom-backup/backup.env et dans les unités systemd (setup-ops.sh).
: "${REPO_DIR:?}"
YCOM_STACK=${YCOM_STACK:-preview}
case "$YCOM_STACK" in
  preview)
    PROJECT=yamacommerce-preview
    STACK_DIR=infra/preview
    STACK_ENV=${STACK_ENV:-${PREVIEW_ENV:-$REPO_DIR/infra/preview/.env.preview}}
    DB_NAME=yamacommerce_preview
    STORAGE_VOLUME=${PROJECT}_preview_storage
    DOMAIN_KEY=PREVIEW_DOMAIN
    ;;
  production)
    PROJECT=yamacommerce-production
    STACK_DIR=infra/production
    STACK_ENV=${STACK_ENV:-$REPO_DIR/infra/production/.env.production}
    DB_NAME=yamacommerce
    STORAGE_VOLUME=${PROJECT}_storage
    DOMAIN_KEY=PLATFORM_DOMAIN
    ;;
  *) echo "YCOM_STACK inconnu : $YCOM_STACK (preview ou production)" >&2; exit 1 ;;
esac
# Compatibilité avec les anciens scripts et réglages.
PREVIEW_ENV=$STACK_ENV
ENV_NAME=$(basename "$STACK_ENV")
COMPOSE="docker compose -p $PROJECT -f $REPO_DIR/$STACK_DIR/docker-compose.yml --env-file $STACK_ENV"
