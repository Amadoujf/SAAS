# 22 — Mise en production (vente aux entreprises)

La production est une pile **séparée** de la prévisualisation (`infra/production`) :
aucune entreprise de démonstration, aucun code d'accès, pages indexables, abonnements
Chariow, domaines personnalisés. Même durcissement que la prévisualisation (docs/19).

Rien de ce document n'est exécuté sans accord explicite : achats, mise en ligne et
fusion restent soumis à validation. Aucun secret ne passe par une conversation.

## 1. À faire par vous (comptes, achats, secrets)

| # | Quoi | Où | Pourquoi |
|---|---|---|---|
| 1 | Autoriser votre adresse IP actuelle sur le port 22 | Hetzner → Firewalls → règle TCP 22 | Sinon plus d'accès SSH au serveur |
| 2 | Acheter le domaine de la plateforme (ex. `ycom.sn`) | Registraire (NIC Sénégal pour `.sn`, ou autre) | Adresse de la plateforme et des boutiques (`<nom>.ycom.sn`) |
| 3 | DNS : `A @ → IP du serveur` et `A * → IP du serveur` | Chez le registraire | Plateforme + sous-domaines des boutiques |
| 4 | Clé de déploiement GitHub (lecture seule) | GitHub → dépôt → Settings → Deploy keys | Le serveur récupère le code, sans droit d'écriture |
| 5 | Compte Chariow : produits d'abonnement, clé secrète, secret de webhook | Tableau de bord Chariow | Encaisser les abonnements (docs/14) |
| 6 | Webhook Chariow → `https://<domaine>/api/webhooks/chariow` | Tableau de bord Chariow | Activation automatique après paiement |
| 7 | Resend : domaine d'envoi vérifié (SPF, DKIM), clé API | resend.com + DNS | E-mails (commandes, alertes, abonnements) |
| 8 | Hetzner Storage Box (sauvegardes hors serveur) | Hetzner → Storage Boxes | Sauvegardes chiffrées quotidiennes |
| 9 | healthchecks.io : 3 contrôles (serveur, sauvegarde, restauration) | healthchecks.io | Alerte e-mail si le site ou les sauvegardes tombent |
| 10 | Identité légale (raison sociale, adresse, NINEA, RCCM, directeur de publication) + relecture par un juriste | docs/20 | Obligatoire avant d'encaisser |
| 11 | Double authentification Hetzner, GitHub, Chariow, Resend | Chaque console | Comptes critiques |

Les paiements des boutiques (PayDunya, PayTech, Wave, Orange Money) sont configurés
**par chaque entreprise** dans son tableau de bord (clés chiffrées en base) : rien à
régler côté serveur. Elles reçoivent l'adresse de webhook affichée dans leur tableau
de bord (`/api/webhooks/<prestataire>/<entreprise>`).

## 2. Préparer le serveur (une fois)

```sh
ssh root@<IP>
apt-get update && apt-get -y upgrade
curl -fsSL https://get.docker.com | sh
ssh-keygen -t ed25519 -f ~/.ssh/ycom_deploy -N ""   # clé PUBLIQUE à ajouter sur GitHub (étape 1.4)
cat ~/.ssh/ycom_deploy.pub
mkdir -p /home/ycom && cd /home/ycom
GIT_SSH_COMMAND="ssh -i ~/.ssh/ycom_deploy" git clone git@github.com:Amadoujf/SAAS.git && cd SAAS
git checkout master
bash infra/preview/server/harden.sh     # SSH par clé, root interdit, pare-feu, fail2ban, mises à jour
```

**Avant de fermer la session root** : dans un second terminal, `ssh ycom@<IP>` doit
fonctionner. Puis (en root) confier le code et la clé à `ycom` :

```sh
install -o ycom -g ycom -m 600 /root/.ssh/ycom_deploy* /home/ycom/.ssh/
chown -R ycom:ycom /home/ycom/SAAS
sudo -u ycom git -C /home/ycom/SAAS config core.sshCommand "ssh -i ~/.ssh/ycom_deploy"
```

## 3. Secrets (sur le serveur uniquement)

```sh
cd ~/SAAS
cp infra/production/.env.production.example infra/production/.env.production
chmod 600 infra/production/.env.production
# Secrets aléatoires écrits directement dans le fichier, jamais affichés :
for k in OWNER_DB_PASSWORD APP_DB_PASSWORD REDIS_PASSWORD INTERNAL_WORKER_SECRET AUTH_SECRET ENCRYPTION_KEY LOCAL_STORAGE_SIGNING_SECRET; do
  sed -i "s|^$k=.*|$k=$(openssl rand -hex 32)|" infra/production/.env.production
done
nano infra/production/.env.production    # domaine, IP, e-mail ACME, Super Admin, Chariow, Resend, légal
```

`ENCRYPTION_KEY` ne doit **jamais** changer après la mise en service (les clés de
paiement des entreprises deviendraient illisibles) : copiez-la aussi dans votre
gestionnaire de mots de passe.

## 4. Démarrer et vérifier (après accord de mise en ligne)

```sh
P="docker compose -p yamacommerce-production -f infra/production/docker-compose.yml --env-file infra/production/.env.production"
$P up -d --build
sh infra/production/verify.sh infra/production/.env.production
sudo YCOM_STACK=production bash infra/preview/server/setup-ops.sh   # sauvegardes, test de restauration, battement de cœur
sudo nano /etc/ycom-backup/backup.env                             # Storage Box, mot de passe restic, URLs healthchecks
sudo systemctl start ycom-backup && sudo systemctl start ycom-restore-test   # première sauvegarde ET restauration réelles
```

`verify.sh` échoue au premier problème bloquant et signale par « ! » ce qui manque
encore pour vendre (Chariow, e-mails, identité légale, surveillance).

## 5. Premier parcours réel (avant d'ouvrir au public)

1. Se connecter en Super Admin (`https://<domaine>/connexion`).
2. Créer une vraie entreprise par `/creer-ma-boutique`, choisir une formule, payer
   l'abonnement par Chariow (petit montant réel), vérifier l'activation automatique.
3. Dans cette entreprise : ajouter un produit, configurer un moyen de paiement réel
   (ou le paiement à la livraison), passer une commande depuis un téléphone, vérifier
   l'e-mail de confirmation et la commande dans le tableau de bord.
4. Relier un domaine personnalisé de test et vérifier le certificat HTTPS.
5. Vérifier le lendemain : sauvegarde réussie (healthchecks), restauration du dimanche.

## 6. Mettre à jour

```sh
cd ~/SAAS && git pull && $P up -d --build && sh infra/production/verify.sh infra/production/.env.production
```

Les migrations s'appliquent au démarrage (`migrate`). Les formules d'abonnement ne
sont créées qu'à la première installation : les prix modifiés depuis l'administration
ne sont jamais écrasés par une mise à jour (`YCOM_RESEED=1` pour forcer).

## 7. Limites connues

- **Certificats des sous-domaines** : émis un par un (Let's Encrypt, 50 nouveaux
  certificats par semaine et par domaine enregistré). Au-delà d'environ 50 nouvelles
  boutiques par semaine, passer à un certificat joker (défi DNS chez votre fournisseur
  DNS, Caddy compilé avec son module).
- **Un seul serveur** : une panne Hetzner arrête le service ; les sauvegardes
  permettent de tout remonter sur un nouveau serveur (`restore.sh`).
- **WhatsApp et SMS** : aucun fournisseur branché ; ces notifications restent « non
  envoyées — aucun fournisseur » (jamais présentées comme envoyées).
- **Fichiers** : stockage local sur le serveur (sauvegardé chaque nuit).
