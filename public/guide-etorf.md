# Guide ETORF

**Easy Traceability of Online Received Funds**

*Filiale de Nour Enterprises BJ*

---

## 📖 Table des matières

1. Introduction
2. Les 6 profils
3. Cas 1 — Paiement classique
4. Cas 2 — Livraison manuelle
5. Cas 3 — Payout (rémunération)
6. Cas 4 — Litiges
7. Cas 5 — Application Android
8. Cas 6 — Licences et paliers
9. Cas 7 — Sécurité
10. Cas 8 — Rapports et exports
11. Cas 9 — Multi-devises
12. Cas 10 — API développeurs
13. FAQ
14. Glossaire

---

## 1. Introduction

### À quoi sert ETORF ?

ETORF est un outil de **traçabilité et de suivi automatique** des paiements mobiles reçus.

**Principe fondamental** : ETORF **n'encaisse aucun fonds**. L'argent arrive **directement** sur le compte Mobile Money du receveur. ETORF observe, vérifie et garde une trace de chaque paiement.

### Ce que fait ETORF

- **Trace** : chaque paiement est observé, vérifié et archivé
- **Vérifie** : critères multiples (référence, montant, date, opérateur)
- **Certifie** : reçu QR unique envoyé à toutes les parties

### Ce que ETORF ne fait PAS

- ❌ N'encaisse pas l'argent
- ❌ Ne rembourse pas
- ❌ Ne demande jamais votre PIN Mobile Money

---

## 2. Les 6 profils

ETORF s'adresse à 6 types d'utilisateurs :

| Profil | Description |
|---|---|
| 🏪 **Freelance réseaux sociaux** | Vend via WhatsApp, Facebook, TikTok, Instagram |
| 💻 **Développeur** | A un site web ou une application |
| 🛒 **Marketplace** | Héberge des vendeurs (plateforme multi-vendeurs) |
| 🧑‍💼 **Vendeur de marketplace** | Vend sur une marketplace existante |
| 🏢 **Entreprise / Employeur** | Rémunère en masse (salaires, prestataires, partenaires) |
| 🎁 **Particulier (don)** | Envoie un don ou une aide |

---

## 3. Cas 1 — Paiement classique

### Parcours complet

**Étape 1 : Création du projet**
Le receveur crée son projet dans son dashboard. L'administration ETORF valide le dossier sous 1 à 5 jours. Une fois validé, le receveur paie sa clé et sa licence, puis reçoit ses clés API.

**Étape 2 : Création des offres**
Le receveur crée ses offres. Pour chaque offre, il précise :
- Le nom et le prix
- Si la livraison a lieu **avant** ou **après** paiement (obligatoire)
- Si livraison après paiement : automatique ou manuelle

**Étape 3 : Paiement du client**
Le client clique sur « Payer avec ETORF » (ou via un lien partagé). Il arrive sur la page de paiement. Il voit :
- Le montant à payer
- Le numéro Mobile Money du receveur
- La **référence unique à 6 ou 8 chiffres** (à noter absolument)

Le client paie en mentionnant cette référence, puis saisit son ID de transaction.

**Étape 4 : Confirmation du receveur**
Le receveur reçoit une notification. Il confirme le paiement :
- **Mode automatique** (app Android) : l'app lit les SMS de réception et valide sans action
- **Mode manuel** (web/PWA) : le receveur coche les 3 points obligatoires (montant, date-heure, opérateur)

**Étape 5 : Reçu QR**
Dès validation, un reçu QR unique est généré et envoyé à toutes les parties. Le client peut le télécharger en PDF.

**Étape 6 : Livraison**
Si la livraison est automatique → transaction conclue immédiatement. Si manuelle → voir Cas 2.

---

## 4. Cas 2 — Livraison manuelle

Quand une offre nécessite une activation manuelle (produit physique à expédier, service à activer, etc.) :

**Étape 1** : Le receveur valide le paiement

**Étape 2** : Il précise le **temps maximum** pour satisfaire le client (ex : 24h)

**Étape 3** : Le client reçoit un email : « Le receveur s'engage à vous livrer sous X heures. Confirmez la réception quand vous êtes livré. »

**Étape 4** : Les deux parties confirment via le lien de la transaction :
- Le receveur clique « J'ai livré »
- Le client clique « J'ai reçu » (avec son email obligatoire)

**Étape 5 : Conclusion**
- **Les 2 confirment** → transaction conclue ✅
- **Aucun litige + une partie ne confirme pas** → 5 min avant la deadline, alerte finale aux 2 parties
- **Toujours pas de confirmation** → clôture automatique après un délai de grâce (transaction considérée comme conclue)
- **Litige signalé** → la clôture auto est annulée, le litige prend le relais

---

## 5. Cas 3 — Payout (rémunération)

Pour les entreprises, employeurs et particuliers qui **envoient** de l'argent (salaires, dons, prestations).

**Étape 1** : Le payeur crée une campagne dans son dashboard

**Étape 2** : ETORF génère un **lien unique** que le payeur partage aux destinataires

**Étape 3** : Chaque destinataire clique et renseigne :
- Nom complet
- Numéro Mobile Money
- Opérateur
- Nom que le numéro doit afficher
- Montant attendu

**Étape 4** : Le payeur voit les destinataires inscrits. Pour chacun :
- Il paie le montant sur le Mobile Money du destinataire
- Il confirme le paiement (saisie ID de transaction)
- En mode Android : lecture SMS automatique

**Étape 5** : Reçu QR envoyé aux 2 parties

**Étape 6** : Si le destinataire n'a rien reçu → il signale avec **pièce d'identité + capture d'écran de son solde Mobile Money**. L'agent IA analyse, contacte le payeur, tente de résoudre.

---

## 6. Cas 4 — Litiges

### Les 3 cas de litige

**Cas A : Le client a payé mais le paiement n'est pas validé**

Le client signale dans une fenêtre de temps précise après le transfert. L'agent IA analyse immédiatement et alerte le receveur par email. Le receveur a un délai pour confirmer ou infirmer. Si pas de réponse → un administrateur humain contacte les numéros d'urgence.

**Cas B : Paiement validé mais rien reçu en retour**

Le client signale. L'agent IA interroge le receveur, qui a 24h pour répondre. Sans réponse → un administrateur humain contacte ses numéros d'urgence.

Une plainte officielle peut être lancée si les conditions sont réunies (contact d'urgence injoignable, paiement validé, client n'a rien reçu après plusieurs jours).

**Cas C : Suspension pour fraude**

Une procédure d'examen est ouverte par l'admin. L'agent IA prépare le dossier, un humain décide. La licence n'est pas remboursée.

**Payout Cas A : Le destinataire n'a rien reçu**

Le destinataire signale avec pièce d'identité + capture de solde. L'agent IA analyse, contacte le payeur, tente de résoudre dans un délai imparti. Si pas résolu → un admin humain prend le contrôle.

### Règles importantes

- ⚠️ **ETORF ne rembourse JAMAIS**
- ✅ **Toute décision qui prive quelqu'un de son dû ou suspend un projet est confirmée par un HUMAIN**
- ✅ **L'agent IA prépare, l'humain décide**
- ✅ **L'agent IA n'accède JAMAIS aux pièces d'identité**
- ✅ **Chaque litige est tracé et documenté**

---

## 7. Cas 5 — Application Android

### Prérequis

- Android avec puce de réception
- Autoriser l'accès aux SMS
- Désactiver l'optimisation batterie
- Accès internet régulier pour la synchronisation

### Fonctionnement

**Lecture des SMS**
L'app lit les **SMS de réception Mobile Money** uniquement. Aucun SMS personnel n'est lu.

**Mode hors ligne**
L'app fonctionne hors ligne. Elle synchronise dès le retour d'internet.

**Alarmes conditionnelles**
Le son d'alarme est joué **uniquement** dans 2 cas :
- **Validation manuelle requise** (le receveur doit confirmer)
- **Livraison manuelle en attente** (confirmation requise)

Dans tous les autres cas → notification silencieuse uniquement.

**Mises à jour automatiques**
L'app se met à jour automatiquement dès qu'une nouvelle version est disponible.

---

## 8. Cas 6 — Licences et paliers

### Rappels automatiques

- **15 jours avant** l'échéance → email de rappel
- **Jour J** → notification de coupure
- **Grâce de 3 jours** après → alerte
- **Après les 3 jours** → service coupé (suspension auto)

### Seuils de traction

Chaque projet a un seuil de volume validé sur 30 jours glissants. Au-delà du seuil, ETORF demande le **RCCM sous 30 jours**, faute de quoi le service est suspendu.

Un plafond journalier s'applique tant que le RCCM n'est pas présenté.

### Paliers

Les tarifs évoluent par paliers (+25 % à +100 %) selon le volume validé. La hausse s'applique après validation du RCCM et au prochain renouvellement.

---

## 9. Cas 7 — Sécurité

### Pièces d'identité (KYC)

- **Chiffrées** dans un bucket privé
- **Accès administrateur uniquement**
- Conservées pendant la durée du projet + 12 mois, puis supprimées

### Clés secrètes

- **Hachées** en base de données
- **Affichées une seule fois** à la création du projet
- Si perdues → contactez l'administration

### Aucun PIN de paiement

ETORF **ne demande jamais** votre PIN Mobile Money. L'app lit uniquement les SMS de réception des opérateurs.

### Données de traçabilité

Les SMS sont conservés jusqu'à l'export des données, puis purgés (anonymisation définitive).

### Communications

Toutes les communications sont en **HTTPS**. Aucune donnée n'est envoyée sans consentement explicite.

---

## 10. Cas 8 — Rapports et exports

### Rapports PDF

Le commerçant génère ses rapports en 2 clics depuis son dashboard :
- Journalier
- Hebdomadaire
- Mensuel
- Personnalisé (période au choix)

Les **marketplaces** peuvent générer automatiquement un rapport des transactions de leurs vendeurs à la fréquence choisie.

### Export de données

Le commerçant peut télécharger toutes ses données au format CSV ou JSON :
- Transactions
- Reçus
- SMS (non purgés)
- Litiges

### Purge des SMS

Après export, le commerçant peut purger définitivement ses SMS (anonymisation irréversible). ETORF ne conserve alors que des traces minimales et anonymes.

---

## 11. Cas 9 — Multi-devises

ETORF supporte plusieurs devises. Quand un client arrive sur la page de paiement :
1. Il sélectionne **son pays**
2. Il voit le montant dans **sa devise locale**
3. La conversion en temps réel vers la devise du receveur est affichée

Les taux de change sont mis à jour quotidiennement via une API externe (frankfurter.app).

**Exemple** :
- Un client au Bénin voit : 5 000 FCFA
- Un client aux USA voit : ≈ 8,33 USD (conversion automatique)

---

## 12. Cas 10 — API développeurs

### Script embarquable

Le développeur colle **une seule ligne** sur son site :
```html
<div data-etorf-button="OFFER_ID" data-etorf-key="pk_live_xxx"></div>
<script src="https://etorf.vercel.app/embed/etorf.js" async></script>
