# Prompt à donner à Google AI Studio

Modifie **le calendrier gratuit des 15 jours de douceur après Noël**, du 26 décembre 2026 au 9 janvier 2027, déjà présent dans mon projet Jeux. Ne crée pas une deuxième page, ne modifie pas le calendrier commercial de 7 jours, le Club Sticky, ni les autres jeux. Le fichier joint `valbrume-15-cachets-2026-2027.json` constitue la source de contenu de ce nouveau calendrier. Il comporte les champs du format initial (`kicker`, `title`, `subtitle`, `days`, `message`, `stampEmoji`, `ctaLabel`, etc.) et de nouveaux champs pour les défis et les cachets. Lis le code existant avant de modifier le schéma/importateur. Adapte les nouveaux champs au modèle de données existant, sans perdre les contrôles d'administration.

## Objectif

Remplacer les petites activités textuelles et les conseils de papeterie par une aventure interactive complète : « Les quinze cachets de Valbrume ». Chaque enveloppe contient un défi autonome et réellement jouable, puis débloque un cachet. Le jeu se déroule intégralement sur le site. Aucun nouveau dessin, image, fichier à télécharger, document à imprimer, service externe, abonnement ou achat n'est nécessaire. Utilise uniquement les ressources déjà présentes ou des composants HTML/CSS, des caractères et des émojis. Respecte l'identité visuelle postale existante (bleu, crème, cachets, enveloppes), avec une interface mobile claire.

## Fonctionnement

- Conserve les quinze enveloppes et les dates existantes. Renomme le compteur « Cachets retrouvés », et le bouton de collection « Mon registre de cachets ».
- En mode Visiteur, une enveloppe est disponible à partir de minuit heure de Paris (`Europe/Paris`) le jour indiqué par `dateISO`. Les enveloppes antérieures restent disponibles. La date du 9 janvier est la dernière date de déblocage, pas une date de fermeture forcée. Si une date de fin est administrativement configurée, respecte-la.
- Ouvrir une enveloppe ne donne pas de cachet. L'état passe de « Disponible » à « En cours », puis à « Résolu » uniquement après validation d'une bonne réponse. Une enveloppe résolue peut être relue avec son explication, mais ne peut pas faire gagner le même cachet une deuxième fois.
- Affiche `message`, puis `challenge.prompt`, puis les éventuels `clues`/`display`/données visuelles et l'interface de réponse. Ajoute un bouton « Vérifier », un bouton « Un indice » permettant d'afficher `hint`, et un retour clair en cas de réponse incorrecte. Tentatives illimitées, aucune pénalité en cas d'indice. Ne révèle pas `answer`, `acceptedAnswers`, `words[].answer` ou `solutionExplanation` dans l'interface du joueur avant réussite. Les explications de réussite sont affichées seulement après validation correcte.
- L'enveloppe demeure lisible si le navigateur est rechargé. Enregistre les identifiants des défis réussis, les cachets et les paliers dans le système de progression existant, à défaut dans une clé locale distincte `valbrume-registre-hiver-2026-2027-v3`. Si le visiteur possède déjà un mécanisme de progression de compte, réutilise-le ; sinon indique que la progression reste sur l'appareil utilisé. Ne réclame pas de compte pour jouer. Ne supprime pas les données d'autres jeux.
- En mode Test administrateur, autorise l'ouverture de toutes les enveloppes indépendamment de la date, sans consommer la progression du joueur en mode Visiteur. Conserve les boutons de modification de l'en-tête, des jours, de la collection/chasse et de l'import/export JSON. Prévois une réinitialisation Test indépendante ; toute réinitialisation Visiteur doit demander confirmation.

## Types de défis du JSON à rendre interactifs

| Type | Interface et validation |
|---|---|
| `order` | Liste de cartes à réordonner par flèches accessibles ou glisser-déposer. Comparer les ID dans l'ordre exact d'`answer`. |
| `text` | Champ texte ; ignorer casse, accents, espaces périphériques et ponctuation pour les mots. Pour `format: digits`, accepter exactement la longueur prévue, conserver d'éventuels zéros initiaux. Comparer à `acceptedAnswers`. |
| `number` | Champ numérique sur mobile, vérifier la valeur entière, respecter min/max ; afficher `unit` à côté du champ. |
| `matching` | Une liste déroulante de destination par symbole, sans doublons. Vérifier la correspondance ID→ID de `answer`. |
| `word_grid` | Afficher `grid` comme une grille de lettres sélectionnables. Sélection de lettres contiguës dans l'ordre, soit par toucher successif soit par glissement. Valider chaque mot via `words[].cells` (coordonnées [ligne, colonne] indexées à partir de 1), marquer les mots trouvés et terminer lorsque les trois sont trouvés. Afficher les définitions, jamais les mots attendus avant qu'ils soient trouvés. |
| `multi_select` | Cartes sélectionnables ; respecter `requiredCount`. Afficher la somme des poids sélectionnés si `weight` existe, puis comparer l'ensemble des ID à `answer`, indépendamment de l'ordre. |
| `grid_select` | Cases cliquables et coordonnées visibles avec libellés de lignes/colonnes. Pour `row_column`, concaténer ligne puis colonne (B2) ; pour `column_row`, concaténer colonne puis ligne (B4). Si `start` existe, signaler visuellement la case de départ ; ne pas la pré-sélectionner comme réponse. Comparer les coordonnées sélectionnées à l'ensemble `answer`. |
| `choice` | Boutons radio ou cartes choisissables, comparer l'ID à `answer`. Si `edges` existe, afficher un mini-tableau lisible des liaisons et durées (schéma fictif du jeu, ne pas modifier le vrai plan de Valbrume). |
| `sudoku` | Grille 4 × 4 avec limites de blocs 2 × 2. Les chiffres non nuls de `grid` sont fixes ; cases vides éditables avec pavé 1–4 et effacement. Confirmer toutes les cases remplies et comparer à `answer`. |

## Collection et final

- Chaque cachet utilise les données `stamp.id`, `stamp.label`, `stamp.emoji`, `stamp.letter`. Crée visuellement les cachets avec CSS (bordure, date, émoji, titre et lettre) ; aucun asset supplémentaire.
- Affiche 15 emplacements dans l'ordre des dates ; les cachets non gagnés restent masqués (y compris les lettres). Les cachets sont ajoutés de manière idempotente après réussite. Affiche le nombre obtenu sur 15 et une barre de progression.
- Aux paliers de 5, 10 et 15 cachets, déverrouille le texte correspondant dans `collection.milestones`. Lorsqu'il est déjà déverrouillé, le texte est consultable sans relancer d'événement.
- Le 15e défi se résout indépendamment des quatorze autres. Le dernier message, lui, ne se déverrouille qu'après 15 défis réussis et la validation de la phrase de `finale.acceptedAnswers` (lettres lues chronologiquement, sans tenir compte de casse, d'accents, espaces ou apostrophes). Débloque le titre et le message final en CSS, sans image. Le retour après réussite reste accessible.
- Les récompenses commerciales sont facultatives et désactivées par défaut (`collection.optionalRewards` et `finale.rewardEnabled`). Ne promets et ne montre aucun code promo tant que Karine n'en a pas configuré un et activé l'offre correspondante. Ne crée jamais de réduction automatiquement dans le système de paiement. Si une récompense commerciale est activée, employer le système de coupons/validation côté serveur existant ; ne pas exposer de code commercial secret dans le JSON public et ne pas accorder plusieurs fois une récompense censée être unique. Sans infrastructure adaptée, laisser le volet promotionnel désactivé plutôt que simuler une réduction.
- Le lien Club Sticky spécifié dans le jour 5 est une invitation facultative après réussite (pas une condition pour gagner le cachet). Vérifie que le chemin `/mailclub` correspond toujours à la route actuelle, et masque l'appel à l'abonnement de janvier après le 31 décembre si cette campagne est terminée.

## Import JSON et tests

- Préserver les données existantes par défaut : prendre une sauvegarde de la configuration avant remplacement, puis importer le fichier joint comme nouvelle version du calendrier. Ne remplace pas d'autres types de contenus.
- Prolonger l'importateur/exportateur afin de conserver les nouveaux champs imbriqués. Valider 15 jours uniques, dates consécutives, identifiants uniques, types reconnus et solutions cohérentes. Si l'import échoue, conserver l'ancienne configuration et expliquer l'erreur.
- Vérifier les quinze défis en mode Test : réponse erronée, indice, bonne réponse, un seul cachet, relecture. Vérifier aussi les paliers 5/10/15, le dernier message, l'accès tardif aux anciennes enveloppes, le blocage des dates futures en mode Visiteur, la sauvegarde après rechargement et l'indépendance Test/Visiteur. Vérifier que les mots mêlés et les grilles fonctionnent sur écran tactile, sans glisser-déposer obligatoire.
- Exécute les tests/build existants et corrige toute erreur causée par la modification. Ne modifie pas les autres fonctions du site. Si l'implémentation actuelle ou son schéma diffère, adapte-la réellement ; ne te contente pas de recopier le JSON dans un champ de texte non interactif.
