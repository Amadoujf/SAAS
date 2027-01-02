#!/bin/sh
# Initialise la base de PRODUCTION : migrations, mot de passe du rôle applicatif (jamais
# la valeur par défaut) et, à la PREMIÈRE installation seulement, les données de base
# (formules, rôles, secteurs et modules, Super Admin). Aucune entreprise de démonstration
# (refusées en production). Relancer l'initialisation des données de base (ex. nouveaux
# secteurs ajoutés au code) : YCOM_RESEED=1 — attention, les formules reprennent alors
# les valeurs du code.
set -e
cd "$(dirname "$0")/../../packages/database"
pnpm exec prisma migrate deploy
node -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient({ datasources: { db: { url: process.env.MIGRATE_DATABASE_URL } } });
const pw = process.env.DATABASE_URL.match(/yamacommerce_app:([^@]+)@/)[1];
p.\$executeRawUnsafe('ALTER ROLE yamacommerce_app PASSWORD ' + \"'\" + pw.replace(/'/g, \"''\") + \"'\").then(() => p.\$disconnect());
"
PLANS=$(node -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient({ datasources: { db: { url: process.env.MIGRATE_DATABASE_URL } } });
p.subscriptionPlan.count().then((n) => { process.stdout.write(String(n)); return p.\$disconnect(); });
")
if [ "$PLANS" = "0" ] || [ "${YCOM_RESEED:-0}" = "1" ]; then
  echo "Données de base (première installation ou YCOM_RESEED=1)"
  pnpm exec tsx src/seed.ts
else
  echo "Données de base déjà présentes ($PLANS formules) : inchangées."
fi
echo "Base de production prête."
