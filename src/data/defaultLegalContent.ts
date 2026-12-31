import {
  ShopCompanySettings,
  ShopEmailTemplate,
  ShopEmailTemplateKey,
  ShopLegalPageDoc,
  ShopLegalPageSlug,
  ShopShippingRule,
  SiteThemeMode,
  SupportTicketReason,
} from '../types';
import { formatPriceCents } from './defaultShopSettings';
import { EmailThemeTokens, getActiveSiteTheme, getEmailThemeTokens } from '../utils/siteTheme';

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
- Suivi de commande : https://stickyandkawaii.eu/suivi-commande
- Exercer mon droit de rétractation : https://stickyandkawaii.eu/retractation{proposition_creation_compte}

À très vite,
Sticky & Kawaii`,
  },
  new_order_admin: {
    key: 'new_order_admin',
    label: 'Alerte nouvelle commande (admin)',
    enabled: true,
    subject: 'Nouvelle commande boutique {numero_commande} ({total})',
    body: `Nouvelle commande reçue sur Sticky and Kawaii !

Commande : {numero_commande}
Client : {prenom} ({email_client})
Montant TTC : {total}
Mode de livraison : {mode_livraison}
Adresse : {adresse}

Articles commandés :
{articles}

Connecte-toi au Bureau de Vente (BV) pour préparer et expédier ce pli :
https://stickyandkawaii.eu/bv`,
  },
  payment_failed_admin: {
    key: 'payment_failed_admin',
    label: 'Alerte échec de paiement (admin)',
    enabled: true,
    subject: '⚠️ Échec de paiement ({moyen_paiement}) · {reference}',
    body: `Alerte Sticky & Kawaii : une tentative de paiement vient d'échouer.

Moyen de paiement : {moyen_paiement}
Contexte : {contexte}
Référence : {reference}
Montant : {montant}
Client : {nom_client} ({email_client})
Motif / erreur technique : {motif_echec}
Date : {date_heure}

Tu peux tester les moyens de paiement ou vérifier tes paramètres dans le Bureau Admin (BV) :
https://stickyandkawaii.eu/bv`,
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
  subscription_confirmed: {
    key: 'subscription_confirmed',
    label: 'Bienvenue Mail Club (abonnement activé)',
    enabled: true,
    subject: 'Bienvenue dans le Mail Club Sticky ! ({numero_abonnement}) · Sticky & Kawaii',
    body: `Coucou {prenom},

Youpi ! Ton abonnement mensuel {formule} ({numero_abonnement}) d'un montant de {montant_mensuel} / mois est désormais actif !

Récapitulatif de ton adhésion :
- Formule : {formule}
- Montant mensuel : {montant_mensuel}
- Prochain renouvellement automatique : {prochain_prelevement}
- Adresse d'envoi de ton courrier :
{adresse}

Ton accès abonné(e) est immédiatement débloqué pour le Bureau de Poste, le Salon des Jeux et le Calendrier de l'Avent :
- Mon Espace Client (gérer / mettre en pause / résilier en 1 clic) : https://stickyandkawaii.eu/mon-compte
- Bureau de Poste Sticky : https://stickyandkawaii.eu/poste

Merci du fond du cœur pour ton soutien !
Sticky & Kawaii`,
  },
  subscription_renewed: {
    key: 'subscription_renewed',
    label: 'Renouvellement mensuel Mail Club (reçu)',
    enabled: true,
    subject: 'Ton renouvellement Mail Club {formule} est validé · Sticky & Kawaii',
    body: `Coucou {prenom},

Ton prélèvement mensuel de {montant_mensuel} pour ton abonnement {formule} ({numero_abonnement}) a bien été validé !
Ta nouvelle enveloppe illustrée est en cours de préparation avec amour dans mon atelier.

- Prochaine échéance : {prochain_prelevement}
- Adresse de livraison enregistrée :
{adresse}

Tu peux modifier ton adresse ou gérer ton abonnement à tout moment depuis : https://stickyandkawaii.eu/mon-compte

À très vite dans ta boîte aux lettres !
Sticky & Kawaii`,
  },
  subscription_payment_failed: {
    key: 'subscription_payment_failed',
    label: 'Échec de renouvellement Mail Club',
    enabled: true,
    subject: 'Action requise : échec du renouvellement {numero_abonnement} · Sticky & Kawaii',
    body: `Coucou {prenom},

Le prélèvement mensuel de {montant_mensuel} pour ton abonnement {formule} ({numero_abonnement}) n'a malheureusement pas pu aboutir.
Motif indiqué : {motif_echec}

Pas de panique : tu peux vérifier ton espace client ou nous contacter pour mettre à jour ton abonnement :
- Mon Espace Client : https://stickyandkawaii.eu/mon-compte
- Contacter l'atelier : https://stickyandkawaii.eu/contact

Sticky & Kawaii`,
  },
  subscription_cancelled: {
    key: 'subscription_cancelled',
    label: 'Confirmation de résiliation Mail Club',
    enabled: true,
    subject: 'Résiliation confirmée ({numero_abonnement}) · Sticky & Kawaii',
    body: `Coucou {prenom},

Je te confirme l'enregistrement de la résiliation de ton abonnement {formule} ({numero_abonnement}).
Aucun nouveau prélèvement automatique ne sera effectué après la période en cours.

Merci encore pour tout ce chemin partagé au sein du Mail Club Sticky ! Tu pourras te réabonner quand tu le souhaites sur https://stickyandkawaii.eu/mailclub.

Sticky & Kawaii`,
  },
  subscription_continue_adventure: {
    key: 'subscription_continue_adventure',
    label: 'Fin de période Mail Club (proposer de continuer l’aventure)',
    enabled: true,
    subject: 'Et si on continuait l’aventure du Mail Club Sticky ? ✨ · Sticky & Kawaii',
    body: `Coucou {prenom},

Ton inscription au Mail Club ({formule} · {numero_abonnement}) arrive à la fin de sa période ce mois-ci ({fin_droit_mail_club}).
J'espère de tout cœur que recevoir tes enveloppes illustrées t'a apporté autant de joie que j'en ai eu à les imaginer et les préparer à la main pour toi !

Si tu souhaites continuer l'aventure avec nous et ne pas manquer le prochain numéro du mois suivant, tu peux renouveler ton Mail Club (pour 1 mois, 3 mois ou en abonnement mensuel avec frais de port inclus) directement ici :
https://stickyandkawaii.eu/mailclub

Merci infiniment d'avoir fait partie du Mail Club Sticky, et j'espère te retrouver très vite dans ta boîte aux lettres !

Avec toute mon affection,
Sticky & Kawaii`,
  },
  subscription_gifted: {
    key: 'subscription_gifted',
    label: 'Mail Club offert (annonce d’accès offert / concours / abonné hors site)',
    enabled: true,
    subject: 'Surprise ! Ton accès Mail Club ({formule}) est offert ✨ · Sticky & Kawaii',
    body: `Coucou {prenom},

J’ai une super nouvelle pour toi : je viens de t’offrir un accès au Mail Club Sticky !

{motif_cadeau}

{message_perso}

Récapitulatif de ton accès offert ({numero_abonnement}) :
- Formule offerte : {formule}
- Durée : {duree_offerte}
- Période couverte : {periode_couverte}
- Tarif : 0,00 € (aucune carte bancaire requise, aucun prélèvement)

Ton espace abonné(e) est immédiatement actif sur le site :
- Mon Espace Client : https://stickyandkawaii.eu/mon-compte
- Bureau de Poste Sticky : https://stickyandkawaii.eu/poste
- Exclusifs Mail Club : https://stickyandkawaii.eu/mailclub

Merci infiniment pour ta confiance et profite bien de cette surprise !
Sticky & Kawaii`,
  },
  review_request_7d: {
    key: 'review_request_7d',
    label: 'Demande d’avis produit (7 jours après commande livrée)',
    enabled: true,
    subject: 'Qu’as-tu pensé de tes créations Sticky & Kawaii ? 🌸 Ton avis compte beaucoup !',
    body: `Coucou {prenom},

Il y a quelques jours, tu as reçu ta commande {numero_commande}.
J'espère que tes créations et stickers te plaisent et illuminent ton quotidien !

Ton avis est précieux : il m’aide énormément à améliorer l'atelier et guide les autres passionnés de papeterie et d'univers kawaii.

Prends une minute pour noter tes créations et partager ton ressenti :
👉 Noter mes produits : https://stickyandkawaii.eu/boutique?tab=review&order={numero_commande}

Chaque mot doux fait chaud au cœur de l'atelier ! Merci infiniment pour ta confiance et ton soutien.

Avec toute ma tendresse,
Sticky & Kawaii`,
  },
  wishlist_santa_other: {
    key: 'wishlist_santa_other',
    label: 'Liste de souhaits · Envoyée au Père Noël (à un proche)',
    enabled: true,
    subject: '🎅 La liste au Père Noël de {prenom} — {boutique}',
    body: `Ho ho ho !

{prenom} vient de glisser sa lettre dans la boîte aux lettres du Père Noël sur {boutique} et t’a désigné(e) comme son lutin secret pour glisser un peu de magie sous le sapin 🎄

{message_perso}

Découvre ses créations coup de cœur ({nb_articles} · total estimé : {total}) :
{liste_articles}

Tu peux cliquer sur chaque article pour le retrouver directement sur la boutique : {lien_boutique}

Avec toute la magie de l’atelier,
Sticky & Kawaii`,
  },
  wishlist_santa_self: {
    key: 'wishlist_santa_self',
    label: 'Liste de souhaits · Envoyée à soi-même (mémo)',
    enabled: true,
    subject: '🎄 Ta liste au Père Noël ({prenom}) — {boutique}',
    body: `Coucou {prenom},

Tu viens de glisser ta liste de souhaits dans la boîte aux lettres du Père Noël sur {boutique}. Voici le récapitulatif de tes créations coup de cœur pour ne rien oublier (ou la transférer facilement à tes proches !) 🎄

{message_perso}

Tes créations coup de cœur ({nb_articles} · total estimé : {total}) :
{liste_articles}

Retrouve toutes tes envies sur la boutique : {lien_boutique}

Avec toute mon affection,
Sticky & Kawaii`,
  },
  account_deletion_request_admin: {
    key: 'account_deletion_request_admin',
    label: 'RGPD · Demande de suppression de compte (Admin)',
    enabled: true,
    subject: '⚠️ Demande de suppression de compte client — {email}',
    body: `Bonjour,

Un(e) client(e) vient de demander la suppression définitive de son compte client et de ses données personnelles depuis son espace « Mon compte ».

Client(e) : {nom}
Adresse e-mail : {email}
Date de la demande : {date_demande}
Motif / commentaire : {motif}

Connecte-toi au Bureau Admin (BV) → onglet « Clients » pour vérifier ce dossier et confirmer la suppression définitive (l’e-mail de confirmation partira automatiquement vers le client).

Atelier Sticky & Kawaii`,
  },
  account_deleted_customer: {
    key: 'account_deleted_customer',
    label: 'RGPD · Confirmation de suppression de compte (Client)',
    enabled: true,
    subject: 'Confirmation de suppression de ton compte — {boutique}',
    body: `Bonjour {nom},

Nous te confirmons que la suppression de ton compte client et de tes données personnelles associées à l’adresse {email} a bien été effectuée le {date_suppression}.

Tes coordonnées enregistrées, adresses de livraison, préférences newsletter et compte fidélité ont été définitivement effacés de notre boutique {boutique}.
Conformément aux obligations légales et fiscales françaises, seules les factures liées à d’éventuelles commandes passées sont conservées de manière archivée pendant la durée légale requise.

Si tu as la moindre question, tu peux toujours nous écrire via notre page de contact.

Avec bienveillance,
L’atelier Sticky & Kawaii`,
  },
  gift_card_recipient: {
    key: 'gift_card_recipient',
    label: 'Carte cadeau · Envoi du code au destinataire',
    enabled: true,
    subject: '🎁 Tu as reçu une carte cadeau {montant} sur {boutique} !',
    body: `Coucou {prenom_destinataire},

Quelle jolie surprise ! {nom_offrant} vient de t’offrir une carte cadeau d’une valeur de {montant} sur {boutique} 🎉

{message_perso}

Voici ton code cadeau personnel à saisir dans ton panier :
{code_cadeau}

Conditions d’utilisation :
• Valeur : {montant}
• Valable jusqu’au : {date_expiration} (validité 1 an)
• Nominatif : valable uniquement avec ton adresse e-mail ({email_destinataire})

Découvre mes créations illustrées, stickers, papeterie et petits trésors faits main sur Sticky and Kawaii :
{lien_boutique}

À très vite à l’atelier,
Sticky & Kawaii`,
  },
  mail_club_exclusive_notice: {
    key: 'mail_club_exclusive_notice',
    label: 'Espace privé Mail Club · Nouvelle publication (abonné)',
    enabled: true,
    subject: 'Du nouveau dans ton espace privé Mail Club ({mois}) · Sticky & Kawaii',
    body: `Coucou {prenom},

Une nouveauté vient d’être publiée dans ton espace privé Mail Club ({mois}) :

{aperçu_nouveautés}

Tu pourras consulter ce contenu jusqu’au {date_fin_visibilite} (disparition le {date_disparition}).

Connecte-toi à ton espace privé pour le découvrir :
https://stickyandkawaii.eu/mon-compte

À très vite,
Sticky & Kawaii`,
  },
  flash_sale_alert_confirmation: {
    key: 'flash_sale_alert_confirmation',
    label: 'Vente Flash · Mail 1 : Alerte enregistrée (avant lancement)',
    enabled: true,
    subject: 'Alerte enregistrée · Vente Flash {nom_vente} · Sticky & Kawaii',
    body: `Coucou,

Ton alerte est bien enregistrée ! Tu recevras un e-mail dès l’ouverture de la vente flash pour ne rien manquer.

Opération : {nom_vente}
Remise prévue : {remise}
Création ciblée : {produit}
Ouverture prévue : {date_debut}

En attendant le lancement, tu peux déjà préparer tes coups de cœur sur la boutique :
{lien_vente}

À très vite à l’atelier,
{boutique}`,
  },
  flash_sale_started: {
    key: 'flash_sale_started',
    label: 'Vente Flash · Mail 2 : Ouverture de la vente flash (démarrée)',
    enabled: true,
    subject: 'C’est parti ! Vente Flash {nom_vente} ({remise}) · Sticky & Kawaii',
    body: `Coucou,

La vente flash que tu attendais vient tout juste de démarrer dans la boutique !

Opération : {nom_vente}
Remise immédiate : {remise}
Création ciblée : {produit}
Valable jusqu’au : {date_fin}

Profite de l’offre avant la fin du compte à rebours ou épuisement du stock :
{lien_vente}

À très vite à l’atelier,
{boutique}`,
  },
  inactive_customer_reminder: {
    key: 'inactive_customer_reminder',
    label: 'Relance client inactif (sans commande depuis X jours)',
    enabled: true,
    subject: 'Tu nous manques à l’atelier · Nouvelles créations sur {boutique}',
    body: `Coucou {prenom},

Cela fait déjà {jours_inactivite} jours depuis ta dernière commande ({derniere_commande}), et de jolies nouveautés ont rejoint l’atelier depuis ton dernier passage !

{bloc_code_promo}Découvre les dernières créations illustrées, stickers, papeterie et petits trésors faits main sur la boutique :
{lien_boutique}

À très vite à l’atelier,
{boutique}`,
  },
  birthday_gift: {
    key: 'birthday_gift',
    label: 'Joyeux anniversaire client (avec code promo)',
    enabled: true,
    subject: 'Joyeux anniversaire {prenom} ! Un cadeau t’attend sur {boutique}',
    body: `Coucou {prenom},

Toute l’équipe de l’atelier te souhaite un merveilleux anniversaire !

{bloc_code_promo}Fais-toi plaisir sur nos stickers, planches illustrées, porte-clés et créations faites main sur la boutique :
{lien_boutique}

Passe une très belle journée,
{boutique}`,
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
  senderName: 'Sticky & Kawaii',
  senderEmail: 'contact@stickyandkawaii.eu',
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

const EMAIL_TEMPLATE_THEME_META: Record<
  ShopEmailTemplateKey,
  { badge: string; title: string; ctaLabel: string; ctaUrl: string }
> = {
  order_confirmation_customer: {
    badge: '🎁 Confirmation de commande',
    title: 'Merci infiniment pour ta commande !',
    ctaLabel: '✨ Suivre ma commande sur la boutique',
    ctaUrl: 'https://stickyandkawaii.eu/suivi-commande',
  },
  new_order_admin: {
    badge: '🔔 Alerte Bureau de Vente (BV)',
    title: 'Nouvelle commande reçue sur la boutique !',
    ctaLabel: '🛠️ Préparer la commande dans le BV',
    ctaUrl: 'https://stickyandkawaii.eu/bv',
  },
  order_shipped_customer: {
    badge: '📬 Ton pli est en route',
    title: 'Ta commande vient tout juste d’être expédiée !',
    ctaLabel: '📦 Suivre mon colis en direct',
    ctaUrl: 'https://stickyandkawaii.eu/suivi-commande',
  },
  contact_confirmation: {
    badge: '💌 Service Client · Atelier',
    title: 'Ton message est bien arrivé !',
    ctaLabel: '🌸 Retourner sur Sticky and Kawaii',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  cancellation_request: {
    badge: '⏸️ Demande d’annulation',
    title: 'Ta demande d’annulation est bien enregistrée',
    ctaLabel: '📋 Consulter le suivi de ma commande',
    ctaUrl: 'https://stickyandkawaii.eu/suivi-commande',
  },
  retraction_acknowledgment: {
    badge: '🛡️ Droit de rétractation (14 jours)',
    title: 'Accusé de réception durable de ta rétractation',
    ctaLabel: '📋 Consulter mon dossier de rétractation',
    ctaUrl: 'https://stickyandkawaii.eu/suivi-commande',
  },
  return_instructions: {
    badge: '📦 Instructions de retour',
    title: 'Comment nous renvoyer tes articles',
    ctaLabel: '📋 Suivre mon dossier de retour',
    ctaUrl: 'https://stickyandkawaii.eu/suivi-commande',
  },
  return_received: {
    badge: '✨ Retour bien réceptionné',
    title: 'Ton colis retour est bien arrivé à l’atelier !',
    ctaLabel: '📋 Voir le statut de ma commande',
    ctaUrl: 'https://stickyandkawaii.eu/suivi-commande',
  },
  cancellation_confirmed: {
    badge: '✅ Annulation confirmée',
    title: 'Ta commande a bien été annulée',
    ctaLabel: '🌸 Visiter Sticky and Kawaii',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  refund_confirmed: {
    badge: '💳 Remboursement confirmé',
    title: 'Ton remboursement vient d’être déclenché',
    ctaLabel: '📋 Consulter mon espace client',
    ctaUrl: 'https://stickyandkawaii.eu/mon-compte',
  },
  support_reply: {
    badge: '💬 Réponse de l’atelier',
    title: 'Voici ma réponse à ta demande',
    ctaLabel: '🌸 Visiter Sticky and Kawaii',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  subscription_confirmed: {
    badge: '💌 Mail Club Sticky · Bienvenue !',
    title: 'Ton abonnement Mail Club est activé !',
    ctaLabel: '📮 Ouvrir mon Espace Abonné(e)',
    ctaUrl: 'https://stickyandkawaii.eu/mon-compte',
  },
  subscription_renewed: {
    badge: '✨ Renouvellement Mail Club',
    title: 'Merci pour ce nouveau mois au Mail Club !',
    ctaLabel: '📋 Gérer mon abonnement',
    ctaUrl: 'https://stickyandkawaii.eu/mon-compte',
  },
  subscription_payment_failed: {
    badge: '⚠️ Renouvellement à vérifier',
    title: 'Ton prélèvement mensuel n’a pas pu aboutir',
    ctaLabel: '🔧 Vérifier mon abonnement',
    ctaUrl: 'https://stickyandkawaii.eu/mon-compte',
  },
  payment_failed_admin: {
    badge: '⚠️ Alerte paiement · Admin',
    title: 'Un paiement vient d’échouer sur la boutique',
    ctaLabel: '🔎 Ouvrir le Bureau Admin (BV)',
    ctaUrl: 'https://stickyandkawaii.eu/bv',
  },
  subscription_cancelled: {
    badge: '🕊️ Résiliation Mail Club',
    title: 'Ton abonnement a bien été résilié',
    ctaLabel: '💌 Découvrir les formules Mail Club',
    ctaUrl: 'https://stickyandkawaii.eu/mailclub',
  },
  subscription_continue_adventure: {
    badge: '✨ Poursuivre l’aventure Mail Club',
    title: 'Ton abonnement touche à sa fin, continue l’aventure !',
    ctaLabel: '💌 Prolonger mon abonnement Mail Club',
    ctaUrl: 'https://stickyandkawaii.eu/mailclub',
  },
  subscription_gifted: {
    badge: '🎁 Mail Club Sticky · Accès offert',
    title: 'Bonne nouvelle : ton accès Mail Club est activé !',
    ctaLabel: '📮 Découvrir mon Espace Abonné(e)',
    ctaUrl: 'https://stickyandkawaii.eu/mon-compte',
  },
  review_request_7d: {
    badge: '⭐ Ton avis compte pour l’atelier',
    title: 'Comment se passe la découverte de tes créations ?',
    ctaLabel: '⭐ Noter mes créations reçues',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  wishlist_santa_other: {
    badge: '🎅 Poste du Pôle Nord · Boîte aux Lettres du Père Noël',
    title: 'Une liste de Noël pleine de douceur t’attend !',
    ctaLabel: '🎁 Découvrir Sticky and Kawaii',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  wishlist_santa_self: {
    badge: '🎄 Ma Liste au Père Noël · Mémo',
    title: 'Ton récapitulatif de souhaits bien au chaud !',
    ctaLabel: '✨ Retrouver mes coups de cœur',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  account_deletion_request_admin: {
    badge: '🛡️ Alerte RGPD · Bureau Admin',
    title: 'Demande de suppression de compte client',
    ctaLabel: '🛠️ Traiter dans le BV → Clients',
    ctaUrl: 'https://stickyandkawaii.eu/bv',
  },
  account_deleted_customer: {
    badge: '🛡️ Confidentialité & RGPD',
    title: 'Ton compte et tes données ont bien été supprimés',
    ctaLabel: '🌸 Visiter Sticky & Kawaii',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  gift_card_recipient: {
    badge: '🎁 Carte Cadeau · Sticky & Kawaii',
    title: 'Une carte cadeau t’attend à l’atelier !',
    ctaLabel: '🛍️ Utiliser ma carte cadeau sur la boutique',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  mail_club_exclusive_notice: {
    badge: 'Espace Privé Mail Club',
    title: 'Une nouveauté vient d’être publiée !',
    ctaLabel: 'Ouvrir mon Espace Privé',
    ctaUrl: 'https://stickyandkawaii.eu/mon-compte',
  },
  flash_sale_alert_confirmation: {
    badge: 'Vente Flash · Alerte enregistrée',
    title: 'Tu seras prévenu(e) dès l’ouverture !',
    ctaLabel: 'Découvrir la boutique',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  flash_sale_started: {
    badge: 'Vente Flash en cours',
    title: 'C’est parti ! Ta vente flash vient d’ouvrir !',
    ctaLabel: 'Profiter de la vente flash',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  inactive_customer_reminder: {
    badge: 'Nouvelles de l’atelier',
    title: 'Ça fait un moment ! Découvre les nouveautés',
    ctaLabel: 'Découvrir les nouveautés de la boutique',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
  birthday_gift: {
    badge: 'Joyeux anniversaire',
    title: 'Une petite attention rien que pour ton anniversaire !',
    ctaLabel: 'Profiter de mon cadeau sur la boutique',
    ctaUrl: 'https://stickyandkawaii.eu/boutique',
  },
};

function escapeEmailHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEmailInlineText(rawLine: string, tokens: EmailThemeTokens): string {
  const escaped = escapeEmailHtml(rawLine);
  // Linkify URLs
  const withLinks = escaped.replace(
    /(https?:\/\/[^\s<]+)/gi,
    (url) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:${tokens.accentColor};font-weight:bold;text-decoration:underline;word-break:break-all;">${url}</a>`
  );
  // Bold key prefixes like "Transporteur :", "Numéro de suivi :", "Commande :", etc.
  return withLinks.replace(
    /^([A-Za-zÀ-ÖØ-öø-ÿ0-9’'°\s-]{2,34}\s*:)\s*/,
    `<strong style="color:${tokens.primaryTextColor};">$1</strong> `
  );
}

export function buildThemedShopEmailHtml(params: {
  templateKey?: ShopEmailTemplateKey;
  subject: string;
  bodyText: string;
  vars?: Record<string, string>;
  isTestOrder?: boolean;
  logoSrc?: string;
  customBadge?: string;
  customTitle?: string;
  customCtaLabel?: string;
  customCtaUrl?: string;
  siteTheme?: SiteThemeMode;
}): string {
  const tokens = getEmailThemeTokens(params.siteTheme || getActiveSiteTheme());
  const meta = params.templateKey ? EMAIL_TEMPLATE_THEME_META[params.templateKey] : undefined;
  const badge = params.customBadge || meta?.badge || '✨ Atelier Sticky & Kawaii';
  const title = params.customTitle || meta?.title || params.subject.replace(/^\[TEST\]\s*/i, '');
  const trackingUrl =
    params.vars?.lien_suivi && /^https?:\/\//i.test(params.vars.lien_suivi.trim())
      ? params.vars.lien_suivi.trim()
      : '';
  const flashSaleUrl =
    params.vars?.lien_vente && /^https?:\/\//i.test(params.vars.lien_vente.trim())
      ? params.vars.lien_vente.trim()
      : '';
  const ctaUrl =
    params.customCtaUrl ||
    (params.templateKey === 'order_shipped_customer' && trackingUrl
      ? trackingUrl
      : (params.templateKey === 'flash_sale_started' ||
          params.templateKey === 'flash_sale_alert_confirmation') &&
        flashSaleUrl
      ? flashSaleUrl
      : meta?.ctaUrl) ||
    'https://stickyandkawaii.eu/boutique';
  const ctaLabel = normalizeEmailWording(
    params.customCtaLabel || meta?.ctaLabel || '🌸 Visiter Sticky and Kawaii'
  );
  const activeTheme = params.siteTheme || getActiveSiteTheme();
  const defaultThemeLogo =
    activeTheme === 'hiver'
      ? 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_winter_logo_1796897240927.jpg'
      : activeTheme === 'classique'
      ? 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_violet_logo_1796897242096.jpg'
      : 'https://stickyandkawaii.eu/assets/sticky-kawaii-logo.jpg';
  const logoSrc = params.logoSrc || defaultThemeLogo;

  // Strip the raw [COMMANDE DE TEST...] prefix from bodyText if present since we render a dedicated banner
  const cleanBody = normalizeEmailWording(
    String(params.bodyText || '')
      .replace(/^\[COMMANDE DE TEST[^\]]*\]\s*/i, '')
      .trim()
  );

  const blocks = cleanBody
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const renderedBlocksHtml = blocks
    .map((block) => {
      const lines = block
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return '';

      const hasBullets = lines.some((l) => /^[-•*]\s+/.test(l) || /^\d+\.\s+/.test(l));
      const keyValueCount = lines.filter((l) =>
        /^[A-Za-zÀ-ÖØ-öø-ÿ0-9’'°\s-]{2,34}\s*:\s*\S+/.test(l)
      ).length;

      if (hasBullets) {
        const introLines: string[] = [];
        const listLines: string[] = [];
        lines.forEach((l) => {
          if (/^[-•*]\s+/.test(l) || /^\d+\.\s+/.test(l)) {
            listLines.push(l.replace(/^[-•*]\s+/, ''));
          } else {
            introLines.push(l);
          }
        });
        return `
          <div style="margin:16px 0;background-color:${tokens.bulletsBg};border:1px solid ${tokens.bulletsBorder};border-left:4px solid ${tokens.accentColor};border-radius:14px;padding:14px 18px;">
            ${introLines
              .map(
                (il) =>
                  `<p style="margin:0 0 8px 0;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:0.05em;color:${tokens.primaryTextColor};">${formatEmailInlineText(
                    il,
                    tokens
                  )}</p>`
              )
              .join('')}
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
              ${listLines
                .map(
                  (li) => `
                <tr>
                  <td valign="top" width="20" style="padding:4px 0;color:${tokens.accentColor};font-weight:bold;font-size:14px;">✦</td>
                  <td valign="top" style="padding:4px 0;font-size:14px;line-height:1.55;color:${tokens.bodyTextColor};">${formatEmailInlineText(
                    li,
                    tokens
                  )}</td>
                </tr>`
                )
                .join('')}
            </table>
          </div>
        `;
      }

      if (keyValueCount >= 2 || (lines.length >= 2 && keyValueCount >= 1 && lines[0].endsWith(':'))) {
        return `
          <div style="margin:16px 0;background-color:${tokens.kvBg};border:1px solid ${tokens.kvBorder};border-left:4px solid ${tokens.borderColor};border-radius:14px;padding:14px 18px;">
            ${lines
              .map(
                (l) =>
                  `<div style="margin:0 0 6px 0;font-size:14px;line-height:1.6;color:${tokens.bodyTextColor};">${formatEmailInlineText(
                    l,
                    tokens
                  )}</div>`
              )
              .join('')}
          </div>
        `;
      }

      return `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.7;color:${tokens.bodyTextColor};">${lines
        .map((l) => formatEmailInlineText(l, tokens))
        .join('<br/>')}</p>`;
    })
    .join('');

  const awningCells = Array.from({ length: 16 })
    .map(
      (_, i) =>
        `<td width="6.25%" height="16" style="background-color:${
          tokens.awningColors[i % tokens.awningColors.length]
        };font-size:0;line-height:0;">&nbsp;</td>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeEmailHtml(params.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${tokens.pageBg};font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:${tokens.bodyTextColor};">
  <div style="background-color:${tokens.pageBg};padding:24px 12px;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;margin:0 auto;background-color:${tokens.cardBg};border:2px solid ${tokens.borderColor};border-radius:22px;overflow:hidden;box-shadow:0 10px 28px rgba(40,30,60,0.10);">
      <!-- Top Decorative Awning -->
      <tr>
        <td style="padding:0;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>${awningCells}</tr>
          </table>
          <div style="height:4px;background-color:${tokens.trimGoldColor};font-size:0;line-height:0;">&nbsp;</div>
        </td>
      </tr>

      ${
        params.isTestOrder
          ? `<tr>
        <td style="background-color:#FEF3C7;border-bottom:1px solid #F59E0B;padding:10px 18px;text-align:center;font-size:12px;font-weight:bold;color:#92400E;letter-spacing:0.04em;">
          🧪 COMMANDE DE TEST — AUCUN DÉBIT BANCAIRE NI EXPÉDITION RÉELLE
        </td>
      </tr>`
          : ''
      }

      <!-- Brand Header with Sticky & Kawaii Chibi Logo -->
      <tr>
        <td align="center" style="padding:26px 24px 18px 24px;background-color:${tokens.cardBg};border-bottom:1px dashed ${tokens.dividerDashed};">
          <img src="${logoSrc}" alt="Sticky &amp; Kawaii" width="230" height="154" border="0" style="width:230px;height:154px;display:block;margin:0 auto;border:0;outline:none;text-decoration:none;" />
          <div style="margin-top:14px;">
            <span style="display:inline-block;background-color:${tokens.badgeBg};border:1px solid ${tokens.badgeBorder};color:${tokens.badgeText};font-size:11px;font-weight:bold;letter-spacing:0.07em;text-transform:uppercase;padding:5px 14px;border-radius:999px;">
              ${escapeEmailHtml(badge)}
            </span>
          </div>
          <h1 style="margin:12px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;color:${tokens.primaryTextColor};font-weight:bold;">
            ${escapeEmailHtml(title)}
          </h1>
        </td>
      </tr>

      <!-- Main Letter Content -->
      <tr>
        <td style="padding:24px 28px 18px 28px;background-color:${tokens.cardBg};">
          ${renderedBlocksHtml}

          ${
            params.templateKey === 'order_confirmation_customer' && params.vars?.is_guest === 'true'
              ? `
          <!-- Proposition de création de compte pour commande invité -->
          <div style="margin:22px 0 16px 0;background-color:#FAF8F3;border:2px dashed #21463A;border-radius:16px;padding:18px 20px;text-align:center;">
            <div style="display:inline-block;padding:3px 12px;background-color:#21463A;color:#FFFFFF;font-size:10px;font-weight:bold;letter-spacing:0.07em;text-transform:uppercase;border-radius:999px;margin-bottom:8px;">
              ✨ Crée ton compte client (Optionnel)
            </div>
            <p style="margin:0 0 6px 0;font-size:14px;font-weight:bold;color:#21463A;">
              Retrouve tes commandes &amp; cumule des points fidélité
            </p>
            <p style="margin:0 0 14px 0;font-size:13px;color:#5C534A;line-height:1.5;">
              Tu as commandé en mode invité sans mot de passe. Tu peux créer ton compte dès maintenant pour sauvegarder tes adresses, retrouver ton historique et suivre tes livraisons en 1 clic :
            </p>
            <a href="https://stickyandkawaii.eu/mon-compte" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#21463A;color:#FFFFFF;font-size:13px;font-weight:bold;text-decoration:none;padding:10px 22px;border-radius:10px;box-shadow:0 3px 8px rgba(33,70,58,0.18);">
              Créer mon compte client en 1 clic
            </a>
          </div>
          `
              : ''
          }

          <!-- Primary CTA Button -->
          <div style="text-align:center;margin:26px 0 18px 0;">
            <a href="${ctaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${tokens.accentColor};color:#FFFFFF;font-size:14px;font-weight:bold;text-decoration:none;padding:13px 28px;border-radius:999px;border:2px solid ${tokens.accentBorderColor};box-shadow:0 4px 12px rgba(0,0,0,0.14);">
              ${escapeEmailHtml(ctaLabel)}
            </a>
          </div>
        </td>
      </tr>

      <!-- Themed Footer -->
      <tr>
        <td style="background-color:${tokens.footerBg};color:#FFFDF9;padding:18px 24px;text-align:center;border-top:3px solid ${tokens.trimGoldColor};">
          <p style="margin:0 0 8px 0;font-size:12px;font-weight:bold;letter-spacing:0.04em;color:${tokens.footerAccentText};">
            STICKY &amp; KAWAII · BOUTIQUE &amp; CLUB CRÉATIF
          </p>
          <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;">
            <a href="https://stickyandkawaii.eu/boutique" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Boutique</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/suivi-commande" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Suivi de commande</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/contact" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Contact &amp; SAV</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/cgv" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">CGV &amp; Mentions légales</a>
          </p>
          <p style="margin:0;font-size:11px;color:${tokens.footerMutedText};">
            © ${new Date().getFullYear()} Sticky &amp; Kawaii · <a href="https://stickyandkawaii.eu" target="_blank" rel="noopener noreferrer" style="color:${tokens.footerAccentText};text-decoration:none;">stickyandkawaii.eu</a>
          </p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

export function normalizeEmailWording(input: string): string {
  return String(input || '')
    .replace(/\b(?:la\s+|notre\s+)?boutique\s+sticky\s*(?:&amp;|&|and)\s*kawaii\b/gi, 'Sticky and Kawaii')
    .replace(/\b([Nn])os\s+(créations|creations)\b/g, (_m, n, word) => `${n === 'N' ? 'Mes' : 'mes'} ${word}`);
}

export function renderEmailTemplate(
  template: ShopEmailTemplate,
  vars: Record<string, string>,
  isTestOrder: boolean = false,
  siteTheme?: SiteThemeMode
): { subject: string; text: string; html: string } {
  const replaceVars = (str: string) =>
    normalizeEmailWording(str.replace(/\{([a-z0-9_]+)\}/gi, (_m, k) => vars[k] ?? ''));
  const rawSubject = replaceVars(template.subject);
  const subject = isTestOrder && !rawSubject.startsWith('[TEST]') ? `[TEST] ${rawSubject}` : rawSubject;
  const bodyReplaced = replaceVars(template.body);
  const text = isTestOrder
    ? `[COMMANDE DE TEST — AUCUN DÉBIT BANCAIRE NI EXPÉDITION RÉELLE]\n\n${bodyReplaced}`
    : bodyReplaced;
  const html = buildThemedShopEmailHtml({
    templateKey: template.key,
    subject,
    bodyText: bodyReplaced,
    vars,
    isTestOrder,
    siteTheme,
  });
  return { subject, text, html };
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
              `<li><strong>${r.name}</strong> (${r.zone}) : ${
                r.priceCents === 0 ? 'Gratuit (0,00 €)' : formatPriceCents(r.priceCents)
              }${
                r.estimatedDays ? ` — délai indicatif : ${r.estimatedDays}` : ''
              }</li>`
          )
          .join('')}</ul>
          <p><strong>Conditions de livraison :</strong></p>
          <ul>
            <li><strong>Envoi en France métropolitaine :</strong> Frais de port offerts dès <strong>30,00 €</strong> d’achat (peu importe le poids du colis). Les tarifs par tranche de poids s'appliquent en dessous de 30,00 €.</li>
            <li><strong>Envoi International & Europe :</strong> Frais de port offerts dès <strong>65,00 €</strong> d’achat.</li>
          </ul>`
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
    .replace(/\{\{shippingRulesTable\}\}/g, shippingHtml)
    .replace(
      /\s*[—–-]\s*Me contacter\s*[—–-]\s*(?=(?:<[^>]+>)*[^\s<)]+@[^\s<)]+(?:<[^>]+>)*\)\.)/gi,
      ' — '
    )
    .replace(/<li[^>]*>\s*(?:<strong[^>]*>)?\s*Immatriculation\s*:?\s*(?:<\/strong>)?[\s\S]*?<\/li>\s*/gi, '')
    .replace(/<li[^>]*>\s*(?:<strong[^>]*>)?\s*T[ée]l[ée]phone\s*:?\s*(?:<\/strong>)?[\s\S]*?<\/li>\s*/gi, '')
    .replace(/<br\s*\/?>\s*(?:<strong[^>]*>)?\s*Contact\s*:\s*(?:<\/strong>)?[^<]*(?=<\/p>)/gi, '');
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
  <li><strong>TVA :</strong> {{vatRegime}} ({{vatNumber}})</li>
  <li><strong>Adresse professionnelle :</strong> {{businessAddress}} ({{country}})</li>
  <li><strong>E-mail de contact :</strong> {{contactEmail}}</li>
  <li><strong>Activité :</strong> {{activityDescription}}</li>
</ul>

<h2>2. Direction de la publication</h2>
<p>Directeur / Directrice de la publication : {{publicationDirector}}.</p>

<h2>3. Hébergement du site</h2>
<p>Le site est hébergé par : <strong>{{hostName}}</strong><br />
Adresse : {{hostAddress}}</p>

<h2>4. Propriété intellectuelle</h2>
<p>L'ensemble des illustrations, stickers, photographies, textes, logos, créations et éléments graphiques présents sur {{websiteUrl}} sont la propriété exclusive de {{brandName}}, sauf mention contraire. Toute reproduction, représentation ou diffusion sans autorisation écrite préalable est strictement interdite.</p>

<h2>5. Données personnelles et cookies</h2>
<p>Pour tout savoir sur la gestion de tes données et de tes préférences de cookies, consulte la <a href="/politique-confidentialite">Politique de confidentialité</a> et la <a href="/politique-cookies">Politique de cookies</a>.</p>`,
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
<p>Les présentes Conditions Générales de Vente (CGV) régissent les ventes de créations artisanales illustrées (papeterie, stickers, créations en résine et en argile) réalisées sur la boutique <strong>{{brandName}}</strong> ({{websiteUrl}}) par <strong>{{legalName}}</strong> ({{legalForm}} — SIRET {{siret}} — {{contactEmail}}).</p>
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
<p>Tu peux exercer ce droit gratuitement en ligne, sans créer de compte, sur la page dédiée <a href="/retractation">Exercer mon droit de rétractation</a>, ou par e-mail / courrier à l'adresse de retour suivante : <strong>{{returnAddress}}</strong>.</p>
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
<p>Conformément aux articles L217-3 et suivants du Code de la consommation, tu bénéficies de la <strong>garantie légale de conformité</strong> pendant 2 ans à compter de la délivrance du bien, ainsi que de la <strong>garantie légale des vices cachés</strong> (articles 1641 à 1649 du Code civil). En cas de produit endommagé, manquant ou non conforme, contacte-moi via le <a href="/contact">formulaire de contact</a> : les frais de retour et de remplacement ou remboursement sont alors pris en charge.</p>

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
<p>Conformément au RGPD et à la loi Informatique et Libertés, tu disposes d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité de tes données. Tu peux exercer ces droits à tout moment depuis le <a href="/contact">formulaire de contact</a> (motif « Exercer mes droits concernant mes données personnelles ») ou par e-mail à {{contactEmail}}. Tu disposes également du droit d'introduire une réclamation auprès de la <strong>CNIL</strong> (www.cnil.fr).</p>`,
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
<p>Si ta commande n'a pas encore été expédiée, tu peux demander son annulation depuis ton <a href="/mon-compte">Espace client</a>, la page <a href="/suivi-commande">Suivre ma commande</a> ou le <a href="/contact">formulaire de contact</a>.</p>

<h2>4. Droit de rétractation et retours (14 jours)</h2>
<p>Tu as changé d'avis ? Tu disposes de 14 jours calendaires après réception pour exercer ton droit de rétractation sur notre page dédiée <a href="/retractation">Exercer mon droit de rétractation</a>.</p>
<p>Adresse de retour : <strong>{{returnAddress}}</strong>.</p>

<h2>5. Article endommagé, manquant ou erreur de préparation</h2>
<p>En cas de souci à la réception (produit abîmé pendant le transport, article manquant ou erreur), écris-moi rapidement via le <a href="/contact">formulaire de contact</a> en joignant une photo : je m'occupe de trouver la meilleure solution (renvoi ou remboursement) sans frais de retour à ta charge.</p>`,
  },
  'paiement-securite': {
    slug: 'paiement-securite',
    title: 'Paiement et sécurité',
    status: 'published',
    version: 2,
    updatedAt: NOW,
    publishedAt: NOW,
    versions: [],
    publishedHtml: `<h2>1. Paiement 100 % sécurisé par SumUp, PayPal, Google Pay ou Apple Pay</h2>
<p>Tous les règlements effectués sur <strong>{{brandName}}</strong> (commandes en boutique, cartes cadeaux et abonnements au Mail Club) sont intégralement sécurisés par nos prestataires bancaires certifiés :</p>
<ul>
  <li><strong>SumUp (Carte Bancaire CB, Visa, Mastercard) :</strong> module de paiement chiffré conforme à la norme internationale de sécurité bancaire <strong>PCI-DSS</strong> avec authentification forte <strong>3D Secure (DSP2)</strong>.</li>
  <li><strong>PayPal :</strong> règlement sécurisé via ton compte PayPal ou par carte bancaire via l'interface officielle chiffrée de PayPal.</li>
  <li><strong>Google Pay :</strong> paiement rapide et sécurisé en 1 clic depuis ton compte Google (smartphone Android ou navigateur compatible), protégé par tokenisation bancaire chiffrée.</li>
  <li><strong>Apple Pay :</strong> paiement express et sécurisé en 1 clic sur iPhone, iPad ou Mac (Safari) avec authentification biométrique <strong>Face ID / Touch ID</strong>, sans jamais partager ton numéro de carte.</li>
</ul>

<h2>2. Zéro accès à tes coordonnées bancaires</h2>
<p>Pour ta sécurité, <strong>je n'ai jamais accès à tes données de paiement</strong> (ni ton numéro de carte bancaire, ni son cryptogramme, ni tes identifiants PayPal, Google Pay ou Apple Pay). Tes informations bancaires ne transitent jamais en clair sur le site et ne sont jamais stockées dans notre base de données : elles sont traitées exclusivement de bout en bout par les serveurs bancaires sécurisés de <strong>SumUp</strong>, <strong>PayPal</strong>, <strong>Google Pay</strong> ou <strong>Apple Pay</strong>.</p>

<h2>3. Gestion de ton abonnement & modification de ton moyen de paiement</h2>
<p>Si tu es abonné(e) au Mail Club Sticky en formule mensuelle, tu restes libre à 100 % : depuis ton <a href="/mon-compte">Espace client</a>, tu peux à tout moment mettre à jour ton mode de paiement (en cas de carte expirée ou remplacée), mettre ton abonnement en pause ou le résilier en 1 clic sans frais.</p>

<h2>4. Conservation de ton droit de rétractation (14 jours)</h2>
<p>Conformément au Code de la consommation, tu conserves un <strong>droit de rétractation de 14 jours calendaires</strong> à compter de la réception de ta commande. Tu peux exercer ce droit en toute simplicité via notre page dédiée <a href="/retractation">Exercer mon droit de rétractation</a> ou en me contactant via le <a href="/contact">formulaire de contact</a>.</p>

<h2>5. Droit de suppression de tes données et de ton compte</h2>
<p>Conformément au RGPD, tu restes propriétaire de tes informations personnelles. Tu disposes à tout moment d'un droit d'accès, de modification et de <strong>suppression définitive de ton compte client et de tes données personnelles</strong>.</p>
<p>Pour demander la suppression de ton compte ou de tes données, tu peux faire la demande directement depuis ton <a href="/mon-compte">Espace client</a>, via le <a href="/contact">formulaire de contact</a> (motif « Exercer mes droits concernant mes données personnelles ») ou par e-mail à <strong>{{contactEmail}}</strong>.</p>`,
    draftHtml: `<h2>1. Paiement 100 % sécurisé par SumUp, PayPal, Google Pay ou Apple Pay</h2>
<p>Tous les règlements effectués sur <strong>{{brandName}}</strong> (commandes en boutique, cartes cadeaux et abonnements au Mail Club) sont intégralement sécurisés par nos prestataires bancaires certifiés :</p>
<ul>
  <li><strong>SumUp (Carte Bancaire CB, Visa, Mastercard) :</strong> module de paiement chiffré conforme à la norme internationale de sécurité bancaire <strong>PCI-DSS</strong> avec authentification forte <strong>3D Secure (DSP2)</strong>.</li>
  <li><strong>PayPal :</strong> règlement sécurisé via ton compte PayPal ou par carte bancaire via l'interface officielle chiffrée de PayPal.</li>
  <li><strong>Google Pay :</strong> paiement rapide et sécurisé en 1 clic depuis ton compte Google (smartphone Android ou navigateur compatible), protégé par tokenisation bancaire chiffrée.</li>
  <li><strong>Apple Pay :</strong> paiement express et sécurisé en 1 clic sur iPhone, iPad ou Mac (Safari) avec authentification biométrique <strong>Face ID / Touch ID</strong>, sans jamais partager ton numéro de carte.</li>
</ul>

<h2>2. Zéro accès à tes coordonnées bancaires</h2>
<p>Pour ta sécurité, <strong>je n'ai jamais accès à tes données de paiement</strong> (ni ton numéro de carte bancaire, ni son cryptogramme, ni tes identifiants PayPal, Google Pay ou Apple Pay). Tes informations bancaires ne transitent jamais en clair sur le site et ne sont jamais stockées dans notre base de données : elles sont traitées exclusivement de bout en bout par les serveurs bancaires sécurisés de <strong>SumUp</strong>, <strong>PayPal</strong>, <strong>Google Pay</strong> ou <strong>Apple Pay</strong>.</p>

<h2>3. Gestion de ton abonnement & modification de ton moyen de paiement</h2>
<p>Si tu es abonné(e) au Mail Club Sticky en formule mensuelle, tu restes libre à 100 % : depuis ton <a href="/mon-compte">Espace client</a>, tu peux à tout moment mettre à jour ton mode de paiement (en cas de carte expirée ou remplacée), mettre ton abonnement en pause ou le résilier en 1 clic sans frais.</p>

<h2>4. Conservation de ton droit de rétractation (14 jours)</h2>
<p>Conformément au Code de la consommation, tu conserves un <strong>droit de rétractation de 14 jours calendaires</strong> à compter de la réception de ta commande. Tu peux exercer ce droit en toute simplicité via notre page dédiée <a href="/retractation">Exercer mon droit de rétractation</a> ou en me contactant via le <a href="/contact">formulaire de contact</a>.</p>

<h2>5. Droit de suppression de tes données et de ton compte</h2>
<p>Conformément au RGPD, tu restes propriétaire de tes informations personnelles. Tu disposes à tout moment d'un droit d'accès, de modification et de <strong>suppression définitive de ton compte client et de tes données personnelles</strong>.</p>
<p>Pour demander la suppression de ton compte ou de tes données, tu peux faire la demande directement depuis ton <a href="/mon-compte">Espace client</a>, via le <a href="/contact">formulaire de contact</a> (motif « Exercer mes droits concernant mes données personnelles ») ou par e-mail à <strong>{{contactEmail}}</strong>.</p>`,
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
