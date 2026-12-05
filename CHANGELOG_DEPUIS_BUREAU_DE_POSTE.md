# Journal des changements — Depuis le Bureau de Poste jusqu'à aujourd'hui

**Application :** Sticky & Kawaii — Studio Jeux, Bureau de Poste & Calendrier de l'Avent  
**Période couverte :** Du lancement du Bureau de Poste Virtuel (`#poste`) au 5 décembre 2026  
**Auteur / Studio :** Sticky & Kawaii (`karinecrea62@gmail.com`)

---

## 1. Bureau de Poste Virtuel (`#poste`) — Base & Améliorations
- **Portail dédié Mail Club (`#poste` & `#p=CODE`)** : accès par code postal, enveloppe cachetée à la cire, coffre à code, mot secret et tampon postal.
- **Stockage fiable des fichiers récompenses (`post_reward_files`)** : envoi et découpage automatique en morceaux base64 dans Firestore (jusqu'à ~25 Mo) pour éviter la perte des PDF/ZIP/images lors des redémarrages serveur.
- **Aperçu intégré PDF & Audio (`RewardPreviewModal`)** : visionneuse PDF multi-pages avec zoom (mode Canvas PDF.js + mode natif) et lecture vocale (synthèse vocale avec choix de voix féminine/masculine).
- **Codes alternatifs & suivi** : gestion des pages résultats alternatives par code, statistiques de visites/déblocages (`post_logs`), personnalisation du bandeau d'accueil et création de liens courts.

## 2. Nouveau Portail : Calendrier de l'Avent Interactif (`#avent`)
- **Grille interactive de 24 cases (`day-1` à `day-24`)** : ouverture animée avec confettis et carillon festif activable/désactivable.
- **Personnalisation visuelle complète** : 5 thèmes de cases (`rose`, `crimson`, `forest`, `gold`, `navy`), ordre des 24 cases fixe ou mélangé aléatoirement, et éditeur global de bannière (image, sur-titre, titre, sous-titre, mois/année).
- **3 modes de déverrouillage** :
  - *Date stricte* (`strict_date`) : uniquement le jour J ;
  - *Jours passés autorisés* (`allow_past_days`) : du 1er jusqu'au jour actuel ;
  - *Tout prévisualiser* (`preview_all`) : ouverture libre pour test ou après-Avent.
- **Contrôle d'accès & statistiques** : accès *Public* ou *Réservé abonnés*, mode brouillon par case, liens directs par case (`#avent/1` à `#avent/24`), journal d'ouvertures (`advent_logs`) et vue statistiques Admin.

## 3. Les 9 Types de Surprises & Éditeurs du Calendrier de l'Avent
- **Surprise Classique & Code Promo** : message riche, image, lien d'action (CTA), fichier récompense téléchargeable avec aperçu PDF/audio, et bouton de copie rapide du code promo.
- **Roue de la Fortune intégrée par case (`AdventWheelConfigPanel`)** : segments et probabilités configurables, import rapide depuis une roue existante, mode mystère, plafond de gagnants, participation anonyme ou avec e-mail (avant ou après le lancer), envoi de lot par e-mail, et bouton Admin de réinitialisation de test.
- **Article / Secret d'Atelier** : contenu éditorial mis en forme (titres, gras, italique, listes) et galerie d'images légendées.
- **Recette de Saison + Export PDF illustré (`recipePdfExport.ts`)** : temps de préparation/cuisson, portions, ingrédients, étapes, astuce bonus et bouton de téléchargement en fiche recette PDF A4 prête à imprimer.
- **Quiz Interactif** : questions QCM avec explications après réponse, score final et messages personnalisés selon le pourcentage de réussite.
- **Test de Personnalité** : profils illustrés, attribution de points par réponse et calcul automatique du profil dominant.
- **Jeu d'Émojis** : devinettes d'émojis avec correction souple (tolérance aux accents, articles français et petites fautes de frappe via distance de Levenshtein).
- **Cadeau Commande Boutique** : présentation d'un cadeau offert avec montant minimum, dates de validité, conditions et lien vers la boutique.
- **Lien direct vers un jeu du Studio** : possibilité de rattacher n'importe quel jeu du catalogue à une case du calendrier.

## 4. Import / Export JSON du Calendrier de l'Avent
- **Outil d'import/export groupé (`AdventJsonImportModal`)** : téléchargement du modèle JSON pré-rempli, téléchargement d'un exemple complet des 24 cases couvrant tous les types de surprises, collage ou import de fichier `.json` avec aperçu résumé avant validation.
- **Normalisation intelligente** : reconnaissance souple des noms de champs/thèmes en français et anglais et fusion propre avec les paramètres globaux.

## 5. Fiabilisation des Surprises & Expérience Visiteur (Non-Admin)
- **24 cases complètes par défaut (`defaultAdventDays.ts`)** : chaque journée dispose d'un contenu structuré complet (recettes, quiz, tests, émojis, cadeaux, articles, roues).
- **Contenus de secours (`AdventSurpriseRenderer.tsx`)** : affichage garanti des recettes, articles, quiz, tests de personnalité, jeux d'émojis et cadeaux pour tous les visiteurs déconnectés ou non-admin, même si certains sous-champs JSON manquent.

## 6. Navigation Unifiée, En-tête Boutique & Accès par Domaine
- **En-tête & Menu unifiés (`OfficialShopHeader` + `Header`)** : bascule directe en 1 clic entre *Studio Jeux*, *Calendrier de l'Avent (`#avent`)* et *Bureau de Poste (`#poste`)* sur ordinateur et mobile.
- **Routage flexible & synchronisation de lien** : prise en charge des hash (`#avent`, `#poste`, `#p=...`) et des chemins (`/avent`, `/poste`) ainsi que synchronisation `postMessage` pour l'intégration en iframe.
- **Script pont pour `stickyandkawaii.eu` (`ShortUrlGenerator`)** : bouton permettant de copier le script d'intégration à placer sur la boutique principale pour ouvrir `#avent` et `#poste` depuis `stickyandkawaii.eu/#avent` et `stickyandkawaii.eu/#poste`.

## 7. Base de Données Firestore, Sécurité & Authentification Firebase
- **Schéma & Règles Firestore (`firestore.rules` & `firebase-blueprint.json`)** : ajout et sécurisation des collections `post_reward_files`, `advent_days`, `advent_settings`, `advent_logs` et `wheel_spins` avec validation des types et restriction d'écriture administrateur.
- **Finalisation Firebase & diagnostic de domaine** : configuration Firebase validée pour le projet (`gen-lang-client-0395852773`) et amélioration des messages d'erreur `auth/unauthorized-domain` (dans `GoogleNativeButton` et `adminAuth`) afin d'indiquer le nom de domaine exact à autoriser dans la Console Firebase.

---

## 8. Notes & Changements complémentaires ajoutés manuellement
- *(Utilisez l'outil « Journal & Export » dans votre espace Admin pour ajouter vos propres notes personnalisées et exporter le document complet en PDF, Markdown ou Word.)*
