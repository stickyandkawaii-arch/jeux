import {
  ShopCompanySettings,
  ShopEmailTemplate,
  ShopEmailTemplateKey,
  ShopLegalPageDoc,
  ShopLegalPageSlug,
  ShopShippingRule,
  SupportTicketReason,
} from '../types';
import { formatPriceCents } from './defaultShopSettings';

export const DEFAULT_EMAIL_TEMPLATES: Record<ShopEmailTemplateKey, ShopEmailTemplate> = {
  order_confirmation_customer: {
    key: 'order_confirmation_customer',
    label: 'Confirmation de commande (client)',
    enabled: true,
    subject: 'Merci pour ta commande {numero_commande} · Sticky & Kawaii',
    body: `Coucou {prenom},

Merci infiniment pour ta commande {numero_commande} d'un montant de {total} !
Chaque pli est préparé à la main par mes soins.

Récapitulatif de tes créations :
{articles}

Livraison prévue : {mode_livraison}
Adresse : {adresse}

Tu peux suivre ta commande ou exercer ton droit de rétractation (14 jours après réception) directement sur :
- Suivi de commande : https://stickyandkawaii.eu/#suivi-commande
- Exercer mon droit de rétractation : https://stickyandkawaii.eu/#retractation

À très vite,
Sticky & Kawaii`,
  },
  new_order_admin: {
    key: 'new_order_admin',
    label: 'Alerte nouvelle commande (admin)',
    enabled: true,
    subject: 'Nouvelle commande boutique {numero_commande} ({total})',
    body: `Nouvelle commande reçue sur la boutique Sticky & Kawaii !

Commande : {numero_commande}
Client : {prenom} ({email_client})
Montant TTC : {total}
Mode de livraison : {mode_livraison}
Adresse : {adresse}

Articles commandés :
{articles}

Connecte-toi au Bureau de Vente (BV) pour préparer et expédier ce pli :
https://stickyandkawaii.eu/#bv`,
  },
  order_shipped_customer: {
    key: 'order_shipped_customer',
    label: 'Notification d’expédition avec suivi (client)',
    enabled: true,
    subject: 'Ta commande {numero_commande} est en route ! · Sticky & Kawaii',
    body: `Coucou {prenom},

Bonne nouvelle : ta commande {numero_commande}, préparée à la main par mes soins, vient tout juste d'être expédiée !

Transporteur : {transporteur}
Numéro de suivi : {numero_suivi}
Lien de suivi : {lien_suivi}

Rappel de ta commande :
{articles}

Merci encore pour ta confiance et belle réception !
Sticky & Kawaii`,
  },
  contact_confirmation: {
    key: 'contact_confirmation',
    label: 'Accusé de réception message contact',
    enabled: true,
    subject: 'Bien reçu ! Ta demande {reference} · Sticky & Kawaii',
    body: `Coucou {prenom},

J'ai bien reçu ton message (référence {reference}, motif : {motif}).
Je reviens vers toi personnellement dès que possible.

À très vite,
Sticky & Kawaii`,
  },
  cancellation_request: {
    key: 'cancellation_request',
    label: 'Accusé de demande d’annulation',
    enabled: true,
    subject: 'Demande d’annulation reçue ({numero_commande}) · Sticky & Kawaii',
    body: `Coucou {prenom},

Ta demande d'annulation pour la commande {numero_commande} (dossier {reference}) a bien été enregistrée.
L'expédition est mise en pause le temps de traiter ton dossier et procéder au remboursement si le colis n'est pas encore parti.

Sticky & Kawaii`,
  },
  retraction_acknowledgment: {
    key: 'retraction_acknowledgment',
    label: 'Accusé durable de rétractation (obligatoire)',
    enabled: true,
    subject: 'Accusé de réception de ta rétractation ({reference}) · Sticky & Kawaii',
    body: `Coucou {prenom},

Conformément aux articles L221-18 et L221-21 du Code de la consommation, cet e-mail vaut accusé de réception durable de ta notification de rétractation.

Dossier : {reference}
Commande concernée : {numero_commande}
Date et heure d'enregistrement : {date_heure}

Ta rétractation est bien enregistrée (elle ne nécessite aucune autorisation préalable).
Tu disposes d'un délai de 14 jours calendaires à compter de cette notification pour renvoyer les articles concernés à l'adresse de retour indiquée ci-dessous :
{adresse_retour}

Le remboursement interviendra au plus tard dans les 14 jours suivant la réception des articles retournés ou la fourniture d'une preuve d'expédition.

Sticky & Kawaii`,
  },
  return_instructions: {
    key: 'return_instructions',
    label: 'Instructions de retour',
    enabled: true,
    subject: 'Instructions pour ton retour ({reference}) · Sticky & Kawaii',
    body: `Coucou {prenom},

Voici les instructions pour retourner ton/tes article(s) pour le dossier {reference} (commande {numero_commande}) :

1. Protège soigneusement les articles dans leur état d'origine.
2. Glisse une petite note avec ton numéro de dossier {reference} et ton numéro de commande {numero_commande}.
3. Adresse de retour :
{adresse_retour}

N'hésite pas à m'envoyer le numéro de suivi dès le dépôt.

Sticky & Kawaii`,
  },
  return_received: {
    key: 'return_received',
    label: 'Confirmation de réception du retour',
    enabled: true,
    subject: 'Ton retour est bien arrivé ({reference}) · Sticky & Kawaii',
    body: `Coucou {prenom},

Je te confirme avoir bien reçu ton retour concernant la commande {numero_commande} (dossier {reference}).
Ton remboursement va être traité très prochainement.

Sticky & Kawaii`,
  },
  cancellation_confirmed: {
    key: 'cancellation_confirmed',
    label: 'Confirmation d’annulation de commande',
    enabled: true,
    subject: 'Commande {numero_commande} annulée · Sticky & Kawaii',
    body: `Coucou {prenom},

Ta commande {numero_commande} a bien été annulée comme demandé.
Si un paiement avait déjà été validé, le remboursement est déclenché via le même moyen de paiement.

Sticky & Kawaii`,
  },
  refund_confirmed: {
    key: 'refund_confirmed',
    label: 'Confirmation de remboursement',
    enabled: true,
    subject: 'Remboursement effectué pour ta commande {numero_commande} · Sticky & Kawaii',
    body: `Coucou {prenom},

Le remboursement de {montant_rembourse} pour ta commande {numero_commande} vient d'être déclenché via SumUp sur ton moyen de paiement d'origine.
Selon les délais interbancaires, il apparaîtra sur ton relevé sous 3 à 7 jours ouvrés.

Sticky & Kawaii`,
  },
  support_reply: {
    key: 'support_reply',
    label: 'Réponse du service client',
    enabled: true,
    subject: 'Réponse à ta demande {reference} · Sticky & Kawaii',
    body: `Coucou {prenom},

Voici ma réponse concernant ta demande {reference} :

{message_reponse}

N'hésite pas à répondre si tu as besoin d'autre chose !
Sticky & Kawaii`,
  },
};

export const DEFAULT_COMPANY_SETTINGS: ShopCompanySettings = {
  brandName: 'Sticky & Kawaii',
  websiteUrl: 'https://stickyandkawaii.eu',
  siret: '50415932800021',
  siren: '504159328',
  country: 'France',
  activityDescription:
    'Créations artisanales illustrées : papeterie, stickers, créations en résine et en argile.',
  // Intentionally blank until admin fills them in — never fabricated
  legalName: '',
  legalForm: '',
  businessAddress: '',
  returnAddress: '',
  contactEmail: '',
  adminNotificationEmail: 'stickyandkawaii@gmail.com',
  phone: '',
  vatRegime: '',
  vatNumber: '',
  registrationInfo: '',
  publicationDirector: '',
  hostName: '',
  hostAddress: '',
  hostContact: '',
  mediatorName: '',
  mediatorAddress: '',
  mediatorWebsite: '',
  emailTemplates: DEFAULT_EMAIL_TEMPLATES,
};

export function getMissingLegalFields(company?: ShopCompanySettings): string[] {
  const c = company || DEFAULT_COMPANY_SETTINGS;
  const checks: Array<[keyof ShopCompanySettings, string]> = [
    ['legalName', 'Nom légal / titulaire de l’entreprise'],
    ['legalForm', 'Forme juridique (ex : Entrepreneur individuel / micro-entreprise)'],
    ['businessAddress', 'Adresse professionnelle'],
    ['returnAddress', 'Adresse de retour des commandes'],
    ['contactEmail', 'Adresse e-mail de contact officielle'],
    ['vatRegime', 'Régime de TVA (ex : TVA non applicable, art. 293 B du CGI ou n° TVA)'],
    ['publicationDirector', 'Directeur / Directrice de publication'],
    ['hostName', 'Nom de l’hébergeur (ex : Cloudflare, Inc.)'],
    ['hostAddress', 'Adresse de l’hébergeur'],
    ['mediatorName', 'Médiateur de la consommation (nom + site web)'],
  ];
  const missing: string[] = [];
  for (const [key, label] of checks) {
    const val = c[key];
    if (typeof val !== 'string' || !val.trim()) {
      missing.push(label);
    }
  }
  return missing;
}

export function renderEmailTemplate(
  template: ShopEmailTemplate,
  vars: Record<string, string>,
  isTestOrder: boolean = false
): { subject: string; text: string } {
  const replaceVars = (str: string) =>
    str.replace(/\{([a-z0-9_]+)\}/gi, (_m, k) => vars[k] ?? '');
  const rawSubject = replaceVars(template.subject);
  const subject = isTestOrder && !rawSubject.startsWith('[TEST]') ? `[TEST] ${rawSubject}` : rawSubject;
  const text = isTestOrder
    ? `[COMMANDE DE TEST — AUCUN DÉBIT BANCAIRE NI EXPÉDITION RÉELLE]\n\n${replaceVars(template.body)}`
    : replaceVars(template.body);
  return { subject, text };
}

export function renderLegalPlaceholders(
  html: string,
  company?: ShopCompanySettings,
  shippingRules?: ShopShippingRule[],
  freeGlobalThresholdCents?: number
): string {
  const c = { ...DEFAULT_COMPANY_SETTINGS, ...(company || {}) };
  const valOrTodo = (v: string | undefined, label: string) =>
    v && v.trim() ? v.trim() : `[À COMPLÉTER DANS LE BV : ${label}]`;

  const shippingHtml =
    Array.isArray(shippingRules) && shippingRules.filter((r) => r.active).length > 0
      ? `<ul>${shippingRules
          .filter((r) => r.active)
          .map(
            (r) =>
              `<li><strong>${r.name}</strong> (${r.zone}) : ${formatPriceCents(r.priceCents)}${
                r.estimatedDays ? ` — délai indicatif : ${r.estimatedDays}` : ''
              }${
                r.freeThresholdCents
                  ? ` · Offert dès ${formatPriceCents(r.freeThresholdCents)}`
                  : ''
              }</li>`
          )
          .join('')}</ul>${
          freeGlobalThresholdCents && freeGlobalThresholdCents > 0
            ? `<p>Frais de port standard offerts en France métropolitaine dès <strong>${formatPriceCents(
                freeGlobalThresholdCents
              )}</strong> d’achat.</p>`
            : ''
        }`
      : '<p>Les modes et tarifs de livraison en vigueur sont affichés avant validation du panier.</p>';

  return (html || '')
    .replace(/\{\{brandName\}\}/g, c.brandName || 'Sticky & Kawaii')
    .replace(/\{\{websiteUrl\}\}/g, c.websiteUrl || 'https://stickyandkawaii.eu')
    .replace(/\{\{siret\}\}/g, c.siret || '50415932800021')
    .replace(/\{\{siren\}\}/g, c.siren || '504159328')
    .replace(/\{\{country\}\}/g, c.country || 'France')
    .replace(/\{\{activityDescription\}\}/g, c.activityDescription)
    .replace(/\{\{legalName\}\}/g, valOrTodo(c.legalName, 'Nom légal / titulaire'))
    .replace(/\{\{legalForm\}\}/g, valOrTodo(c.legalForm, 'Forme juridique'))
    .replace(/\{\{businessAddress\}\}/g, valOrTodo(c.businessAddress, 'Adresse professionnelle'))
    .replace(/\{\{returnAddress\}\}/g, valOrTodo(c.returnAddress, 'Adresse de retour'))
    .replace(/\{\{contactEmail\}\}/g, valOrTodo(c.contactEmail, 'E-mail de contact'))
    .replace(/\{\{phone\}\}/g, c.phone?.trim() || 'Non communiqué')
    .replace(/\{\{vatRegime\}\}/g, valOrTodo(c.vatRegime, 'Régime de TVA'))
    .replace(/\{\{vatNumber\}\}/g, c.vatNumber?.trim() || 'Non applicable / à compléter')
    .replace(/\{\{registrationInfo\}\}/g, valOrTodo(c.registrationInfo, 'Immatriculation RNE / RCS / RM'))
    .replace(/\{\{publicationDirector\}\}/g, valOrTodo(c.publicationDirector, 'Directeur de publication'))
    .replace(/\{\{hostName\}\}/g, valOrTodo(c.hostName, 'Nom de l’hébergeur'))
    .replace(/\{\{hostAddress\}\}/g, valOrTodo(c.hostAddress, 'Adresse de l’hébergeur'))
    .replace(/\{\{hostContact\}\}/g, c.hostContact?.trim() || '[À COMPLÉTER DANS LE BV : Contact hébergeur]')
    .replace(/\{\{mediatorName\}\}/g, valOrTodo(c.mediatorName, 'Nom du médiateur de la consommation'))
    .replace(/\{\{mediatorAddress\}\}/g, valOrTodo(c.mediatorAddress, 'Adresse du médiateur'))
    .replace(/\{\{mediatorWebsite\}\}/g, valOrTodo(c.mediatorWebsite, 'Site web du médiateur'))
    .replace(/\{\{shippingRulesTable\}\}/g, shippingHtml);
}

const NOW = Date.now();

export const DEFAULT_LEGAL_PAGES: Record<ShopLegalPageSlug, ShopLegalPageDoc> = {
  'mentions-legales': {
    slug: 'mentions-legales',
    title: 'Mentions légales',
    status: 'draft',
    version: 1,
    updatedAt: NOW,
    versions: [],
    publishedHtml: '',
    draftHtml: `<h2>1. Éditeur du site</h2>
<p>Le présent site <strong>{{websiteUrl}}</strong> est édité sous la marque commerciale <strong>{{brandName}}</strong>.</p>
<ul>
  <li><strong>Titulaire / Nom légal :</strong> {{legalName}}</li>
  <li><strong>Forme juridique :</strong> {{legalForm}}</li>
  <li><strong>SIRET :</strong> {{siret}} — <strong>SIREN :</strong> {{siren}}</li>
  <li><strong>Immatriculation :</strong> {{registrationInfo}}</li>
  <li><strong>TVA :</strong> {{vatRegime}} ({{vatNumber}})</li>
  <li><strong>Adresse professionnelle :</strong> {{businessAddress}} ({{country}})</li>
  <li><strong>E-mail de contact :</strong> {{contactEmail}}</li>
  <li><strong>Téléphone :</strong> {{phone}}</li>
  <li><strong>Activité :</strong> {{activityDescription}}</li>
</ul>

<h2>2. Direction de la publication</h2>
<p>Directeur / Directrice de la publication : {{publicationDirector}}.</p>

<h2>3. Hébergement du site</h2>
<p>Le site est hébergé par : <strong>{{hostName}}</strong><br />
Adresse : {{hostAddress}}<br />
Contact : {{hostContact}}</p>

<h2>4. Propriété intellectuelle</h2>
<p>L'ensemble des illustrations, stickers, photographies, textes, logos, créations et éléments graphiques présents sur {{websiteUrl}} sont la propriété exclusive de {{brandName}}, sauf mention contraire. Toute reproduction, représentation ou diffusion sans autorisation écrite préalable est strictement interdite.</p>

<h2>5. Données personnelles et cookies</h2>
<p>Pour tout savoir sur la gestion de tes données et de tes préférences de cookies, consulte la <a href="#politique-confidentialite">Politique de confidentialité</a> et la <a href="#politique-cookies">Politique de cookies</a>.</p>`,
  },
  cgv: {
    slug: 'cgv',
    title: 'Conditions générales de vente (CGV)',
    status: 'draft',
    version: 1,
    updatedAt: NOW,
    versions: [],
    publishedHtml: '',
    draftHtml: `<h2>1. Identité du vendeur et champ d'application</h2>
<p>Les présentes Conditions Générales de Vente (CGV) régissent les ventes de créations artisanales illustrées (papeterie, stickers, créations en résine et en argile) réalisées sur la boutique <strong>{{brandName}}</strong> ({{websiteUrl}}) par <strong>{{legalName}}</strong> ({{legalForm}} — SIRET {{siret}} — {{businessAddress}} — {{contactEmail}}).</p>
<p>Toute commande passée sur le site implique l'acceptation sans réserve des présentes CGV en vigueur au jour de la commande.</p>

<h2>2. Produits et disponibilités</h2>
<p>Chaque création est décrite avec la plus grande précision possible. Les créations étant réalisées de manière artisanale, de légères variations de couleurs ou de détails peuvent exister. Les offres sont valables dans la limite des stocks disponibles.</p>

<h2>3. Prix et promotions</h2>
<p>Les prix sont indiqués en euros (€). Régime de TVA applicable : {{vatRegime}}. Les frais de livraison sont indiqués avant la validation finale de la commande. Lorsqu'une réduction de prix est annoncée, le prix de référence affiché correspond au prix le plus bas pratiqué au cours des 30 jours précédant l'application de la promotion.</p>

<h2>4. Commande et paiement sécurisé</h2>
<p>La validation définitive de ta commande intervient après vérification du récapitulatif, acceptation des présentes CGV et confirmation du paiement. Les paiements par carte bancaire sont sécurisés via notre prestataire officiel <strong>SumUp</strong>. Aucune donnée bancaire n'est stockée sur notre site.</p>

<h2>5. Préparation et livraison</h2>
<p>Chaque pli est préparé à la main par mes soins. Les modes, tarifs et délais indicatifs de livraison en vigueur sont :</p>
{{shippingRulesTable}}
<p>Conformément à l'article L216-1 du Code de la consommation, à défaut de date indiquée, la livraison intervient au plus tard dans les 30 jours suivant la commande.</p>

<h2>6. Droit de rétractation (14 jours)</h2>
<p>Conformément aux articles L221-18 et suivants du Code de la consommation, tu disposes d'un délai de <strong>14 jours calendaires</strong> à compter du lendemain de la réception de ta commande (ou du dernier article en cas de livraison multiple) pour exercer ton droit de rétractation, sans avoir à motiver ta décision.</p>
<p>Tu peux exercer ce droit gratuitement en ligne, sans créer de compte, sur la page dédiée <a href="#retractation">Exercer mon droit de rétractation</a>, ou par e-mail / courrier à l'adresse de retour suivante : <strong>{{returnAddress}}</strong>.</p>
<p>Un accusé de réception sur support durable (e-mail) t'est immédiatement envoyé. Tu disposes ensuite de 14 jours pour renvoyer les articles intacts dans leur emballage d'origine (les frais de retour restent à ta charge, sauf erreur ou défaut de notre part). Le remboursement du prix des articles et des frais de livraison standard initiaux (en cas de retour total) intervient sous 14 jours après réception du retour ou preuve d'expédition, via le même moyen de paiement.</p>
<p><strong>Exceptions légales (art. L221-28) :</strong> le droit de rétractation ne s'applique pas aux créations confectionnées selon tes spécifications ou nettement personnalisées, ni aux biens descellés ne pouvant être renvoyés pour des raisons d'hygiène ou de protection de la santé, ni aux contenus numériques fournis immédiatement après accord exprès.</p>

<h2>7. Formulaire type de rétractation</h2>
<blockquote>
  À l'attention de {{brandName}} ({{legalName}}) — {{returnAddress}} — {{contactEmail}}<br />
  Je vous notifie par la présente ma rétractation du contrat portant sur la vente du/des bien(s) ci-dessous :<br />
  — Commandé le / reçu le : [date]<br />
  — Numéro de commande : [référence]<br />
  — Nom du consommateur : [nom]<br />
  — Adresse du consommateur : [adresse]<br />
  — Date et signature (en cas de courrier papier)
</blockquote>

<h2>8. Garanties légales</h2>
<p>Conformément aux articles L217-3 et suivants du Code de la consommation, tu bénéficies de la <strong>garantie légale de conformité</strong> pendant 2 ans à compter de la délivrance du bien, ainsi que de la <strong>garantie légale des vices cachés</strong> (articles 1641 à 1649 du Code civil). En cas de produit endommagé, manquant ou non conforme, contacte-moi via le <a href="#contact">formulaire de contact</a> : les frais de retour et de remplacement ou remboursement sont alors pris en charge.</p>

<h2>9. Médiation de la consommation et droit applicable</h2>
<p>En cas de réclamation préalable restée sans solution amiable, tu peux recourir gratuitement au médiateur de la consommation suivant :<br />
<strong>{{mediatorName}}</strong><br />
Adresse : {{mediatorAddress}}<br />
Site web : {{mediatorWebsite}}</p>
<p>Les présentes CGV sont soumises au droit français.</p>`,
  },
  'politique-confidentialite': {
    slug: 'politique-confidentialite',
    title: 'Politique de confidentialité (RGPD)',
    status: 'draft',
    version: 1,
    updatedAt: NOW,
    versions: [],
    publishedHtml: '',
    draftHtml: `<h2>1. Responsable de traitement</h2>
<p>Les données personnelles collectées sur <strong>{{websiteUrl}}</strong> sont traitées par <strong>{{legalName}}</strong> ({{brandName}}, SIRET {{siret}}, {{businessAddress}} — contact : {{contactEmail}}).</p>

<h2>2. Données collectées et finalités</h2>
<ul>
  <li><strong>Commandes et livraisons :</strong> nom, prénom, e-mail, téléphone, adresse postale, historique de commande et suivi. Base légale : exécution du contrat de vente et obligations comptables.</li>
  <li><strong>Paiement :</strong> traité de façon sécurisée par <strong>SumUp</strong>. Nous ne stockons jamais tes numéros de carte bancaire.</li>
  <li><strong>Compte client :</strong> e-mail, mot de passe chiffré (via Firebase Authentication), adresses et préférences. Base légale : exécution du service.</li>
  <li><strong>Service client, annulations et rétractations :</strong> coordonnées, numéro de commande, messages et pièces jointes envoyées. Base légale : exécution du contrat et obligations légales.</li>
  <li><strong>Newsletter :</strong> adresse e-mail, prénom éventuel, date et preuve de consentement. Base légale : ton consentement explicite (désinscription possible à tout moment).</li>
</ul>

<h2>3. Sous-traitants techniques</h2>
<p>Selon les fonctionnalités utilisées, tes données transitent uniquement par nos prestataires strictement nécessaires : <strong>Cloudflare</strong> (hébergement et sécurité), <strong>Google Firebase</strong> (authentification et base de données), <strong>SumUp</strong> (paiements et remboursements), et <strong>Brevo</strong> (envoi de la newsletter si activée).</p>

<h2>4. Durée de conservation</h2>
<p>Les données liées aux commandes et factures sont conservées pendant la durée légale fiscale/comptable (10 ans). Les comptes clients inactifs et données de prospection newsletter sont conservés au maximum 3 ans après le dernier contact actif ou jusqu'à désinscription/suppression demandée.</p>

<h2>5. Tes droits RGPD</h2>
<p>Conformément au RGPD et à la loi Informatique et Libertés, tu disposes d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité de tes données. Tu peux exercer ces droits à tout moment depuis le <a href="#contact">formulaire de contact</a> (motif « Exercer mes droits concernant mes données personnelles ») ou par e-mail à {{contactEmail}}. Tu disposes également du droit d'introduire une réclamation auprès de la <strong>CNIL</strong> (www.cnil.fr).</p>`,
  },
  'politique-cookies': {
    slug: 'politique-cookies',
    title: 'Politique de cookies',
    status: 'draft',
    version: 1,
    updatedAt: NOW,
    versions: [],
    publishedHtml: '',
    draftHtml: `<h2>1. Qu'est-ce qu'un cookie ou un stockage local ?</h2>
<p>Lors de ta visite sur <strong>{{websiteUrl}}</strong>, des traceurs ou espaces de stockage local (cookies, localStorage) peuvent être enregistrés sur ton appareil pour assurer le bon fonctionnement de la boutique et retenir tes choix.</p>

<h2>2. Traceurs strictement nécessaires (exemptés de consentement)</h2>
<ul>
  <li><strong>Panier d'achat et session de commande :</strong> mémorise tes articles sélectionnés pendant ta visite.</li>
  <li><strong>Authentification (Firebase Auth) :</strong> maintient ta connexion à ton espace client ou au Salon des Jeux.</li>
  <li><strong>Sécurité et paiement (Cloudflare / SumUp) :</strong> protège le site contre les abus et sécurise le règlement par carte.</li>
  <li><strong>Préférences de cookies :</strong> enregistre ton choix (accepter, refuser ou personnaliser) afin de ne pas réafficher le bandeau inutilement.</li>
</ul>

<h2>3. Traceurs soumis à ton consentement</h2>
<p>Aucun cookie publicitaire ou de mesure d'audience non essentiel n'est déposé sans ton accord explicite. Tu peux accepter, refuser ou modifier tes préférences à tout moment via le lien <strong>« Gérer mes préférences de cookies »</strong> situé en pied de page.</p>`,
  },
  'livraison-retours': {
    slug: 'livraison-retours',
    title: 'Livraison et retours',
    status: 'draft',
    version: 1,
    updatedAt: NOW,
    versions: [],
    publishedHtml: '',
    draftHtml: `<h2>1. Préparation de ta commande</h2>
<p>Chaque pli est préparé à la main par mes soins avec des protections adaptées à la papeterie, aux stickers et aux créations artisanales.</p>

<h2>2. Modes et tarifs de livraison</h2>
{{shippingRulesTable}}
<p>Dès que ton colis quitte l'atelier, tu reçois un e-mail avec le transporteur et ton numéro de suivi.</p>

<h2>3. Annuler une commande avant expédition</h2>
<p>Si ta commande n'a pas encore été expédiée, tu peux demander son annulation depuis ton <a href="#mon-compte">Espace client</a>, la page <a href="#suivi-commande">Suivre ma commande</a> ou le <a href="#contact">formulaire de contact</a>.</p>

<h2>4. Droit de rétractation et retours (14 jours)</h2>
<p>Tu as changé d'avis ? Tu disposes de 14 jours calendaires après réception pour exercer ton droit de rétractation sur notre page dédiée <a href="#retractation">Exercer mon droit de rétractation</a>.</p>
<p>Adresse de retour : <strong>{{returnAddress}}</strong>.</p>

<h2>5. Article endommagé, manquant ou erreur de préparation</h2>
<p>En cas de souci à la réception (produit abîmé pendant le transport, article manquant ou erreur), écris-moi rapidement via le <a href="#contact">formulaire de contact</a> en joignant une photo : je m'occupe de trouver la meilleure solution (renvoi ou remboursement) sans frais de retour à ta charge.</p>`,
  },
};

export const SUPPORT_TICKET_REASONS: Array<{
  id: SupportTicketReason;
  label: string;
  needsOrderNumber?: boolean;
  needsProductName?: boolean;
  suggestsAttachment?: boolean;
  shortcutRoute?: 'retraction' | 'tracking';
}> = [
  { id: 'demande_renseignements', label: 'Demande de renseignements' },
  { id: 'question_produit', label: 'Question concernant un produit', needsProductName: true },
  { id: 'suivre_commande', label: 'Suivre ma commande', needsOrderNumber: true, shortcutRoute: 'tracking' },
  { id: 'modifier_commande', label: 'Modifier ma commande', needsOrderNumber: true },
  { id: 'annuler_commande', label: 'Annuler ma commande', needsOrderNumber: true },
  { id: 'droit_retractation', label: 'Exercer mon droit de rétractation', needsOrderNumber: true, shortcutRoute: 'retraction' },
  { id: 'retourner_produit', label: 'Retourner un produit', needsOrderNumber: true },
  { id: 'produit_endommage', label: 'Produit reçu endommagé', needsOrderNumber: true, suggestsAttachment: true },
  { id: 'produit_manquant_incorrect', label: 'Produit manquant ou incorrect', needsOrderNumber: true, suggestsAttachment: true },
  { id: 'commande_non_recue', label: 'Commande non reçue', needsOrderNumber: true },
  { id: 'probleme_paiement', label: 'Problème de paiement', needsOrderNumber: true },
  { id: 'demande_remboursement', label: 'Demande de remboursement', needsOrderNumber: true },
  { id: 'question_club_sticky', label: 'Question concernant le Club Sticky' },
  { id: 'droits_donnees_personnelles', label: 'Exercer mes droits concernant mes données personnelles' },
  { id: 'autre_demande', label: 'Autre demande' },
];

export const TICKET_STATUS_META: Record<string, { label: string; colorClass: string }> = {
  nouvelle_demande: { label: 'Nouvelle demande', colorClass: 'text-[#C83E4D] bg-rose-50 border-rose-200' },
  en_cours: { label: 'En cours de traitement', colorClass: 'text-[#532989] bg-purple-50 border-purple-200' },
  en_attente_client: { label: 'En attente du client', colorClass: 'text-amber-800 bg-amber-50 border-amber-200' },
  en_attente_action: { label: "En attente d'une action", colorClass: 'text-sky-800 bg-sky-50 border-sky-200' },
  resolue: { label: 'Résolue', colorClass: 'text-emerald-800 bg-emerald-50 border-emerald-200' },
  cloturee: { label: 'Clôturée', colorClass: 'text-stone-700 bg-stone-100 border-stone-200' },
};

export const RETURN_STATUS_META: Record<string, { label: string; colorClass: string }> = {
  nouvelle_demande: { label: 'Nouvelle demande', colorClass: 'text-[#C83E4D] bg-rose-50 border-rose-200' },
  annulation_en_cours: { label: 'Annulation en cours', colorClass: 'text-amber-800 bg-amber-50 border-amber-200' },
  commande_annulee: { label: 'Commande annulée', colorClass: 'text-stone-700 bg-stone-100 border-stone-200' },
  retractation_notifiee: { label: 'Rétractation notifiée', colorClass: 'text-[#532989] bg-purple-50 border-purple-200' },
  instructions_retour_envoyees: { label: 'Instructions de retour envoyées', colorClass: 'text-sky-800 bg-sky-50 border-sky-200' },
  en_attente_retour: { label: 'En attente du retour', colorClass: 'text-amber-800 bg-amber-50 border-amber-200' },
  retour_recu: { label: 'Retour reçu', colorClass: 'text-indigo-800 bg-indigo-50 border-indigo-200' },
  remboursement_a_effectuer: { label: 'Remboursement à effectuer', colorClass: 'text-[#C83E4D] bg-rose-50 border-rose-200' },
  remboursement_en_cours: { label: 'Remboursement en cours', colorClass: 'text-amber-800 bg-amber-50 border-amber-200' },
  remboursement_effectue: { label: 'Remboursement effectué', colorClass: 'text-emerald-800 bg-emerald-50 border-emerald-200' },
  dossier_cloture: { label: 'Dossier clôturé', colorClass: 'text-stone-700 bg-stone-100 border-stone-200' },
};
