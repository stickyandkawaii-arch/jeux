import { ContactPageSettings } from '../types';

export const DEFAULT_CONTACT_SETTINGS: ContactPageSettings = {
  showHeroIntro: true,
  heroEyebrow: 'Sticky & Kawaii · Atelier de Calais',
  heroTitle: 'Écrire à l’atelier & service client',
  heroSubtitle:
    'Une question sur une commande de papeterie, votre abonnement au Mail Club Sticky, un coffre du Bureau de Poste ou un projet créatif ? Envoyez-moi un message ci-dessous, je vous réponds personnellement.',
  formTitle: 'Envoyer un message',
  formSubtitle: 'Les champs marqués d’un astérisque (*) sont nécessaires pour vous répondre.',
  formResponseNote: 'Réponse par e-mail sous 24 à 48h ouvrées.',
  atelierImageUrl: '',
  hideAtelierImage: false,
  atelierCaption:
    'Chaque commande et chaque message du Mail Club Sticky sont traités avec soin depuis notre petit atelier de papeterie illustrée.',
  coordinatesTitle: 'Coordonnées directes',
  coordinatesSubtitle: 'Vous préférez envoyer un e-mail depuis votre messagerie ?',
  directEmail: 'contact@stickyandkawaii.eu',
  responseHoursText: 'Délai habituel de réponse : 24 à 48h ouvrées (du lundi au vendredi, 9h – 17h).',
  locationText: 'Atelier créatif basé à Calais, France.',
  showFaq: true,
  faqTitle: 'Questions fréquentes',
  faqSubtitle: 'Les réponses rapides aux questions les plus courantes avant de m’écrire.',
  faqItems: [
    {
      id: 'faq-1',
      question: 'Où en est l’envoi de ma commande boutique ou de mon courrier Mail Club ?',
      answer:
        'Les commandes de papeterie sont préparées et expédiées à la main depuis notre atelier de Calais sous 2 à 4 jours ouvrés. Les plis du Mail Club Sticky partent en début de mois. Indiquez votre numéro de commande ou l’adresse e-mail utilisée lors de votre inscription pour un suivi précis.',
    },
    {
      id: 'faq-2',
      question: 'Je n’arrive pas à débloquer un coffre postal ou un jeu réservé ?',
      answer:
        'Vérifiez que vous êtes bien connecté(e) dans le Salon des Jeux avec l’adresse e-mail associée à votre abonnement Mail Club Sticky, ou saisissez exactement le code imprimé sur votre courrier papier (sans espace). En cas de souci, envoyez-moi le code ou le titre du jeu via le formulaire ci-dessus.',
    },
    {
      id: 'faq-3',
      question: 'Comment modifier mon adresse postale ou gérer mon abonnement Mail Club Sticky ?',
      answer:
        'Les adresses de livraison et changements de formule du Mail Club Sticky sont gérés directement depuis votre espace Patreon avant la fin du mois en cours. Si vous avez un doute avant le prochain envoi, écrivez-moi en précisant votre prénom et votre ancienne/nouvelle adresse.',
    },
    {
      id: 'faq-4',
      question: 'Proposez-vous des illustrations personnalisées ou des commandes en gros ?',
      answer:
        'Oui, j’étudie régulièrement des demandes de papeterie sur mesure, d’illustrations exclusives ou de collaborations avec des boutiques indépendantes. Sélectionnez le sujet « Collaboration / Pro » ci-dessus pour me présenter votre projet.',
    },
  ],
};
