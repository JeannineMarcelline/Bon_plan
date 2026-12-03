# Bon Plan

Application mobile multi-services qui centralise les offres, promotions et services des entreprises locales.

##  Description

Bon Plan permet aux clients de trouver rapidement des bons plans, de réserver des places de transport, de prendre des rendez-vous (coiffeur, etc.) ou de passer des commandes. Les professionnels disposent d'une vitrine dédiée pour gérer leur activité.

##  Problématique

Les offres commerciales sont souvent dispersées entre les réseaux sociaux, les messageries et des annuaires non structurés. Les clients perdent du temps à chercher une information fiable, et les professionnels n'ont pas de plateforme centralisée pour présenter leurs services et gérer leurs demandes.

## Fonctionnalités principales

- **Authentification et rôles** : comptes Client, Professionnel et Administrateur.
- **Gestion des entreprises** : création, validation par l'admin, géolocalisation, upload de logo.
- **Catalogue et promotions** : ajout de produits, gestion des stocks, promotions avec dates de validité.
- **Commandes et paiement** : panier, validation de commande, simulation de paiement Mobile Money.
- **Réservation de transport** : recherche de trajets, plan de bus interactif (places libres/occupées).
- **Réservation de service** : prise de rendez-vous (date et heure).
- **Interactions** : avis, favoris, signalements, notifications.

##  Technologies

React Native, Expo, Supabase (PostgreSQL), JavaScript

##  Statut

Projet en cours de développement.

-  Authentification et rôles, entreprises, commandes, réservation de transport
-  Avis, favoris, signalements, règles de sécurité de la base (RLS)
-  Paiement réel (actuellement simulé), publication sur le Play Store

##  Captures d'écran

<table>
  <tr>
    <td align="center"><img src="frontend/accueil.jpeg" width="200"><br>Accueil</td>
    <td align="center"><img src="frontend/reservation.jpeg" width="200"><br>Réservation</td>
    <td align="center"><img src="frontend/commande.jpeg" width="200"><br>Commande</td>
  </tr>
</table>

## ▶ Lancer le projet

```bash
git clone <lien-du-depot>
cd bon-plan
npm install
npx expo start
```

Créer un fichier `.env` avec les clés Supabase (non inclus dans le dépôt).