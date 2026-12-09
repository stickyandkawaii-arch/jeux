export type GameCategory = 'Mots' | 'Mémoire' | 'Logique' | 'Quiz';

export type GameType = 
  | 'wordsearch' 
  | 'quiz' 
  | 'hangman' 
  | 'crossword' 
  | 'scramble' 
  | 'memory' 
  | 'flashcards'
  | 'association'
  | 'categorization'
  | 'sudoku'
  | 'mathpuzzle'
  | 'sorting'
  | 'coded_phrase'
  | 'cryptogram'
  | 'decomposer'
  | 'bingo'
  | 'typing'
  | 'slidingpuzzle'
  | 'logigramme'
  | 'nonogram'
  | 'takuzu'
  | 'kakuro'
  | 'secret_code'
  | 'maze'
  | 'odd_one_out'
  | 'acrostic'
  | 'phrase'
  | 'strands'
  | 'spot_difference'
  | 'hidden_objects'
  | 'digital_lock'
  | 'treasure_hunt'
  | 'maze_quiz'
  | 'fortune_wheel'
  | 'logical_sequence'
  | 'true_false'
  | 'who_am_i'
  | 'battleship'
  | 'magic_square'
  | 'hitori'
  | 'futoshiki'
  | 'hashi'
  | 'slitherlink'
  | 'shadow_match'
  | 'text_ajoure';

export interface WheelSegment {
  id: string;
  label: string;
  sublabel?: string;
  color: string;
  textColor?: string;
  probability: number; // weight (e.g., 10)
  isWin: boolean;
  prizeCode?: string; // e.g. "KAWAII-15"
  prizeDetails?: string; // instructions
  icon?: string;
  deliveryMode?: 'screen_and_email' | 'email_only' | 'screen_only'; // S'affiche à l'écran, uniquement par mail, ou les deux
  maxWinners?: number; // Nombre maximal de gagnants possibles pour ce lot (0 ou vide = illimité)
}

export interface WheelGameData {
  segments: WheelSegment[];
  frequencyLimit: 'once_per_day' | 'once_per_week' | 'once_per_month' | 'once_per_account' | 'unlimited';
  senderEmail?: string;
  emailSubject?: string;
  emailTemplate?: string;
  centerLogoText?: string;
  buttonText?: string;
  // Advanced & Surprise modes matching user's requirements & screenshots
  isSurpriseMode?: boolean; // Mode surprise / mystère : on ne voit pas les noms des lots sur la roue, uniquement les couleurs
  playTickSound?: boolean; // Cliquetis pendant la rotation
  spinDurationSeconds?: number; // Durée du lancer en secondes (1 à 60)
  manualStop?: boolean; // Arrêter la roue manuellement
  varySpins?: boolean; // Varier le nombre de tours (8 à 12 tours)
  fullSpinsCount?: number; // Tours complets par lancer si non varié
  fairDistribution?: boolean; // "Tous une fois avant quiconque deux fois"
  // Tentatives et réponses (TEMPS ET TENTATIVES)
  singleSpinOnly?: boolean; // Un seul lancer par joueur : L'activité est terminée après un seul lancer, et les joueurs n'ont pas de bouton de réinitialisation.
  rememberResponses?: boolean; // Mémoriser les réponses d'une visite à l'autre : Les réponses reviennent quand un joueur rouvre l'activité dans le même navigateur.
  singleAttemptOnly?: boolean; // Une seule tentative par joueur : L'activité ne peut plus être relancée une fois qu'elle est terminée.
  // Participation & Collecte d'emails
  allowAnonymousPlay?: boolean; // Permettre aux visiteurs de jouer anonymement sans renseigner d'email avant
  anonymousMode?: '100_percent_anonymous' | 'require_email_after'; // 100% anonyme (pas de mail) ou demande mail après avoir joué
  requireEmailTiming?: 'before' | 'after' | 'optional'; // 'before' = email avant de tourner, 'after' = email demandé après le gain, 'optional' = au choix
  preLaunchMessage?: string; // Custom message shown to visitor before spinning
  spinButtonLabel?: string; // Custom label for the spin button
}

export interface WheelSpinRecord {
  id: string;
  gameId: string;
  gameTitle?: string;
  email: string;
  firstName: string;
  prizeLabel: string;
  isWin: boolean;
  prizeCode?: string;
  timestamp: number;
  emailSent?: boolean;
  isAnonymous?: boolean;
}

export interface GameItem {
  id: string;
  title: string;
  description: string;
  gameType: GameType;
  category?: GameCategory;
  shortCode?: string;
  creatorName: string;
  themeColor: string;
  createdAt: number;
  updatedAt?: number;
  accessType?: 'public' | 'members' | 'subscribers'; // 'public' = Gratuit, 'subscribers' = Exclusif abonnés
  isClubGame?: boolean; // Filtre indépendant : jeu inclus dans le Mail Club Sticky (peut être gratuit ou abonnés)
  releaseDate?: string; // Date de publication planifiée (ex: '2026-09-20' ou format ISO)
  isDraft?: boolean; // Si vrai, le jeu est en mode brouillon
  featuredInHome?: boolean; // Mise en avant à la une sur l'accueil
  data: any; // specific content depending on gameType
  settings?: {
    timeLimit?: number; // seconds
    allowRetry?: boolean;
    showLeaderboard?: boolean;
    allowPngDownload?: boolean; // Permettre aux membres de télécharger le jeu en PNG
  };
  stats?: {
    playsCount: number;
    completionsCount: number;
    averageScore?: number;
  };
}

export interface PlayerScore {
  id: string;
  gameId: string;
  gameTitle?: string;
  playerName: string;
  score: number;
  maxScore: number;
  timeSpentSeconds: number;
  completedAt: number;
  moves?: number;
  isGuest?: boolean;
  isSubscriber?: boolean;
}

export interface UploadedImage {
  id: string;
  shortId: string;
  name: string;
  url: string;
  sizeFormatted: string;
  createdAt: number;
  description?: string;
}

export type UserRole = 'admin' | 'subscriber' | 'free_user';

export interface UserAccount {
  email: string;
  firstName?: string;
  role?: UserRole;
  isSubscriber?: boolean;
  unlockedGameIds?: string[];
  favorites?: string[];
  savedProgress?: Record<string, any>;
  lastActive?: number;
  createdAt?: number;
  deleteRequested?: boolean;
  deleteRequestedAt?: number;
}

// ======================================================
// BUREAU DE POSTE VIRTUEL (MAIL CLUB SUB-APPLICATION)
// ======================================================

export type PostInteractionType =
  | 'vault_code'      // Coffre à code (ex: 4 chiffres -> ouvre une page résultat)
  | 'envelope_reveal' // Enveloppe cachetée à ouvrir (clic ou mot/code secret)
  | 'secret_letter'   // Lettre confidentielle à déverrouiller par mot/phrase secrète
  | 'postal_stamp';   // Tampon postal du mois / carte collector à valider

export interface PostResultPage {
  headline: string;
  subtitle?: string;
  body: string;
  imageUrl?: string;
  rewardFileUrl?: string;
  rewardFileName?: string;
  rewardFileLabel?: string;
  rewardFileId?: string;
  rewardFileMimeType?: string;
  rewardVoiceGender?: 'female' | 'male';
  rewardCode?: string;
  rewardLabel?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  stampTitle?: string;
}

export interface PostAlternateResult {
  code: string;
  resultPage: PostResultPage;
}

export interface PostInteraction {
  id: string;
  shortCode: string;
  title: string;
  monthLabel: string;
  description: string;
  interactionType: PostInteractionType;
  accessType: 'public' | 'subscribers';
  isDraft: boolean;
  openButtonLabel?: string;
  createdAt: number;
  updatedAt?: number;
  config: {
    codeLength?: number;
    secretCode?: string;
    caseSensitive?: boolean;
    hint?: string;
    maxAttempts?: number; // 0 = illimité
    wrongCodeMessage?: string;
    vaultImageUrl?: string;
    lockLabel?: string;
    submitLabel?: string;
    sealColor?: 'crimson' | 'gold' | 'navy' | 'emerald';
    envelopePrompt?: string;
    requireCodeForEnvelope?: boolean;
    soundEnabled?: boolean;
  };
  resultPage: PostResultPage;
  alternateResults?: PostAlternateResult[];
  stats?: {
    visitsCount: number;
    unlocksCount: number;
  };
}

export interface PostOfficeSettings {
  eyebrow?: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl?: string;
  hideHeroImage?: boolean;
  updatedAt?: number;
}

export interface PostInteractionLog {
  id: string;
  interactionId: string;
  interactionTitle?: string;
  visitorEmail: string;
  enteredCode?: string;
  completedAt: number;
}

// ======================================================
// CALENDRIER DE L'AVENT (DEDICATED PORTAL)
// ======================================================

export type AdventDoorTheme = 'crimson' | 'forest' | 'gold' | 'navy' | 'rose';
export type AdventUnlockMode = 'allow_past_days' | 'strict_date' | 'preview_all';
export type AdventRewardType =
  | 'standard'
  | 'promo_code'
  | 'fortune_wheel'
  | 'article'
  | 'recipe'
  | 'quiz'
  | 'personality_test'
  | 'emoji_game'
  | 'order_gift';

export interface AdventArticleImage {
  url: string;
  caption?: string;
}

export interface AdventArticleData {
  innerTitle: string;
  richContent: string;
  images?: AdventArticleImage[];
}

export interface AdventRecipeIngredient {
  quantity: string;
  name: string;
}

export interface AdventRecipeData {
  name: string;
  photoUrl?: string;
  servings: string;
  prepTime: string;
  cookTime: string;
  ingredients: AdventRecipeIngredient[];
  steps: string[];
  tips?: string;
}

export interface AdventQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface AdventQuizResultMessage {
  minPercentage: number;
  title: string;
  message: string;
}

export interface AdventQuizData {
  intro?: string;
  questions: AdventQuizQuestion[];
  resultMessages?: AdventQuizResultMessage[];
}

export interface AdventPersonalityProfile {
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
}

export interface AdventPersonalityOption {
  id: string;
  text: string;
  points: Record<string, number>;
}

export interface AdventPersonalityQuestion {
  id: string;
  question: string;
  options: AdventPersonalityOption[];
}

export interface AdventPersonalityTestData {
  intro?: string;
  profiles: AdventPersonalityProfile[];
  questions: AdventPersonalityQuestion[];
}

export interface AdventEmojiPuzzle {
  id: string;
  emojis: string;
  acceptedAnswers: string[];
  hint?: string;
  explanation?: string;
}

export interface AdventEmojiGameData {
  intro?: string;
  items: AdventEmojiPuzzle[];
}

export interface AdventOrderGiftData {
  giftName: string;
  giftDescription: string;
  giftImageUrl?: string;
  minOrderAmount?: string;
  conditions?: string;
  validFrom?: string;
  validTo?: string;
  validityLabel?: string;
  shopUrl?: string;
  shopButtonLabel?: string;
}

export interface AdventDay {
  id: string; // e.g. 'day-1' .. 'day-24'
  day: number; // 1 .. 24
  title: string;
  subtitle?: string;
  message: string;
  imageUrl?: string;
  rewardType?: AdventRewardType;
  surpriseType?: AdventRewardType;
  rewardCode?: string;
  rewardLabel?: string;
  rewardFileUrl?: string;
  rewardFileName?: string;
  rewardFileLabel?: string;
  rewardFileId?: string;
  rewardFileMimeType?: string;
  rewardVoiceGender?: 'female' | 'male';
  linkedGameId?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  wheelEnabled?: boolean;
  wheelTitle?: string;
  wheelDescription?: string;
  wheelData?: WheelGameData;
  articleData?: AdventArticleData;
  recipeData?: AdventRecipeData;
  quizData?: AdventQuizData;
  personalityTestData?: AdventPersonalityTestData;
  emojiGameData?: AdventEmojiGameData;
  orderGiftData?: AdventOrderGiftData;
  accessType: 'public' | 'subscribers';
  isDraft: boolean;
  doorTheme?: AdventDoorTheme;
  updatedAt?: number;
}

export interface AdventCalendarSettings {
  eyebrow?: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl?: string;
  year: number;
  month: number; // 12 = Décembre
  unlockMode: AdventUnlockMode;
  soundEnabled?: boolean;
  doorOrder?: number[];
  updatedAt?: number;
}

export interface AdventOpenLog {
  id: string;
  day: number;
  dayTitle?: string;
  visitorEmail: string;
  openedAt: number;
}

// ======================================================
// PAGE PRESENTATION MAIL CLUB (FORMULES & PRINCIPE)
// ======================================================

export interface MailClubFormula {
  id: string;
  badge?: string;
  name: string;
  priceLabel: string;
  billingNote?: string;
  description: string;
  imageUrl?: string;
  contents: string[];
  ctaLabel: string;
  ctaUrl: string;
  highlighted?: boolean;
  hideImage?: boolean;
  colorTheme?: 'crimson' | 'pine';
  giftTagLabel?: string;
  subscriptionBadge?: string;
  oneShotBadge?: string;
  oneShotOptions?: Array<{ label: string; price: string }>;
  oneShotNote?: string;
  oneShotCtaLabel?: string;
  oneShotCtaUrl?: string;
}

export interface MailClubPrincipleStep {
  title: string;
  description: string;
}

export type MailClubSectionId = 'hero' | 'what_is' | 'principle' | 'formulas' | 'spaces';

export interface MailClubPageSettings {
  heroEyebrow?: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl?: string;
  hideHeroImage?: boolean;
  whatIsTitle: string;
  whatIsText: string;
  whatIsHighlights: string[];
  principleTitle: string;
  principleSubtitle?: string;
  principleSteps: MailClubPrincipleStep[];
  formulasTitle: string;
  formulasSubtitle?: string;
  formulas: MailClubFormula[];
  spacesTitle?: string;
  spacesSubtitle?: string;
  sectionsOrder?: MailClubSectionId[];
  hiddenSections?: MailClubSectionId[];
  updatedAt?: number;
}

export type HomeTagColor = 'emerald' | 'rose' | 'teal' | 'amber';
export type HomeSeasonalTheme = 'christmas_winter' | 'classic';

export interface HomeFeaturedProduct {
  id: string;
  name: string;
  subtitle: string;
  priceLabel: string;
  imageUrl?: string;
  productUrl: string;
  tagColor?: HomeTagColor;
  elevated?: boolean;
  hideImage?: boolean;
}

export interface HomeNoveltyProduct {
  id: string;
  name: string;
  kicker?: string;
  description: string;
  priceLabel: string;
  imageUrl?: string;
  productUrl: string;
  ctaLabel?: string;
  tagColor?: HomeTagColor;
  hideImage?: boolean;
}

export interface HomeReassuranceItem {
  title: string;
  description: string;
}

export type HomeBaseBlockType =
  | 'hero'
  | 'vitrine'
  | 'novelties'
  | 'club_formulas'
  | 'advent'
  | 'pillars'
  | 'universes';

export type HomeSectionId = string;

export interface HomeUniverseCard {
  id: string;
  title: string;
  description: string;
  ctaLabel: string;
  action: 'mailclub' | 'poste' | 'games' | 'advent' | 'url';
  customUrl?: string;
  themeColor: 'crimson' | 'pine' | 'violet';
  popupEyebrow?: string;
}

export interface HomeCustomBlock {
  id: string;
  type: HomeBaseBlockType;
  adminLabel?: string;
  heroEyebrow?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroPrimaryCtaLabel?: string;
  heroPrimaryCtaUrl?: string;
  heroSecondaryCtaLabel?: string;
  heroSecondaryCtaAction?: 'mailclub' | 'poste' | 'games' | 'advent' | 'url' | 'none';
  heroSecondaryCtaUrl?: string;
  heroImageUrl?: string;
  hideHeroImage?: boolean;
  heroImagePosition?: 'right' | 'left';
  vitrineEyebrow?: string;
  vitrineTitle?: string;
  vitrineSubtitle?: string;
  showGarland?: boolean;
  products?: HomeFeaturedProduct[];
  shopAllLabel?: string;
  shopAllUrl?: string;
  noveltiesEyebrow?: string;
  noveltiesTitle?: string;
  noveltiesSubtitle?: string;
  noveltiesColumns?: 2 | 3 | 4;
  noveltiesCtaLabel?: string;
  noveltiesCtaUrl?: string;
  noveltiesProducts?: HomeNoveltyProduct[];
  clubFormulasEyebrow?: string;
  clubFormulasTitle?: string;
  clubFormulasSubtitle?: string;
  clubFormulasCtaLabel?: string;
  clubFormulas?: MailClubFormula[];
  adventBlockBadge?: string;
  adventBlockTitle?: string;
  adventBlockCtaLabel?: string;
  adventDoorSequence?: 'sequential' | 'scrambled';
  pillarsTitle?: string;
  pillars?: HomeReassuranceItem[];
  spacesTitle?: string;
  spacesSubtitle?: string;
  universeCards?: HomeUniverseCard[];
  sectionSchedules?: Record<string, number>;
}

export interface HomePageSettings {
  seasonalTheme?: HomeSeasonalTheme;
  showSnowfall?: boolean;
  heroEyebrow?: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCtaLabel?: string;
  heroPrimaryCtaUrl?: string;
  heroSecondaryCtaLabel?: string;
  heroSecondaryCtaAction?: 'mailclub' | 'poste' | 'games' | 'advent' | 'url' | 'none';
  heroSecondaryCtaUrl?: string;
  heroImageUrl?: string;
  hideHeroImage?: boolean;
  heroImagePosition?: 'right' | 'left';
  vitrineEyebrow?: string;
  vitrineTitle: string;
  vitrineSubtitle?: string;
  showGarland?: boolean;
  enablePriceTagSwing?: boolean;
  products: HomeFeaturedProduct[];
  shopAllLabel?: string;
  shopAllUrl?: string;
  noveltiesEyebrow?: string;
  noveltiesTitle?: string;
  noveltiesSubtitle?: string;
  noveltiesColumns?: 2 | 3 | 4;
  noveltiesCtaLabel?: string;
  noveltiesCtaUrl?: string;
  noveltiesProducts?: HomeNoveltyProduct[];
  adventBlockBadge?: string;
  adventBlockTitle?: string;
  adventBlockCtaLabel?: string;
  adventDoorSequence?: 'sequential' | 'scrambled';
  pillarsTitle?: string;
  pillars?: HomeReassuranceItem[];
  spacesTitle?: string;
  spacesSubtitle?: string;
  universeCards?: HomeUniverseCard[];
  customBlocks?: HomeCustomBlock[];
  sectionsOrder?: HomeSectionId[];
  hiddenSections?: HomeSectionId[];
  sectionSchedules?: Record<string, number>;
  updatedAt?: number;
}

export type ContactTopic = 'commande' | 'mailclub' | 'jeux' | 'pro' | 'autre';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  topic: ContactTopic;
  orderNumber?: string;
  subject: string;
  message: string;
  status: 'new' | 'replied';
  createdAt: number;
  updatedAt?: number;
}

export interface ContactFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ContactPageSettings {
  showHeroIntro?: boolean;
  heroEyebrow?: string;
  heroTitle: string;
  heroSubtitle: string;
  formTitle?: string;
  formSubtitle?: string;
  formResponseNote?: string;
  atelierImageUrl?: string;
  hideAtelierImage?: boolean;
  atelierCaption?: string;
  coordinatesTitle?: string;
  coordinatesSubtitle?: string;
  directEmail: string;
  responseHoursText?: string;
  locationText?: string;
  showFaq?: boolean;
  faqTitle?: string;
  faqSubtitle?: string;
  faqItems: ContactFaqItem[];
  updatedAt?: number;
}

export type ShopCollectionCategory =
  | 'collections_actuelles'
  | 'anciennes_collections'
  | 'hors_collections';

export type ShopShippingZone = 'FR' | 'EU' | 'WORLD';

export type ShopOrderStatus =
  | 'pending_payment'
  | 'paid_to_prepare'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancellation_requested'
  | 'retraction_requested'
  | 'return_in_progress'
  | 'return_received'
  | 'partially_refunded'
  | 'cancelled'
  | 'refunded';

export interface ShopProductImageItem {
  url: string;
  alt?: string;
}

export interface ShopProductPromotion {
  active: boolean;
  type: 'percent' | 'fixed_price';
  /** Percentage (1..95) if type === 'percent', or discounted promo price in cents if type === 'fixed_price' */
  value: number;
  startAt?: number;
  endAt?: number;
  cancelledAt?: number;
  /** Lowest price observed in the 30 days preceding this promo (French Omnibus rule) */
  referencePriceCents?: number;
}

export interface ShopPriceHistoryEntry {
  priceCents: number;
  recordedAt: number;
  note?: string;
}

export interface ShopProductSeo {
  primaryKeyword?: string;
  secondaryKeywords?: string[];
  seoTitle?: string;
  metaDescription?: string;
  previousSlugs?: string[];
}

export interface ShopRetractionException {
  isExcluded: boolean;
  reason?: 'personalized' | 'sealed_hygiene' | 'digital_immediate' | 'perishable' | 'other';
  customNotice?: string;
}

export interface ShopProductVariant {
  id: string;
  label: string;
  priceCents?: number;
  stock: number;
  sku?: string;
  weightGrams?: number;
  imageUrl?: string;
  imageAlt?: string;
  promotion?: ShopProductPromotion;
}

export interface ShopProduct {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  collectionName?: string;
  shortDescription?: string;
  description: string;
  category: ShopCollectionCategory;
  isNew?: boolean;
  newUntil?: number;
  featured?: boolean;
  status: 'active' | 'draft' | 'archived';
  priceCents: number;
  compareAtPriceCents?: number;
  promotion?: ShopProductPromotion;
  priceHistory?: ShopPriceHistoryEntry[];
  tagColor?: HomeTagColor;
  badgeLabel?: string;
  imageUrl: string;
  imageAlt?: string;
  galleryUrls?: string[];
  galleryItems?: ShopProductImageItem[];
  weightGrams?: number;
  stock: number;
  lowStockThreshold?: number;
  variants?: ShopProductVariant[];
  seo?: ShopProductSeo;
  retractionException?: ShopRetractionException;
  sumupSourceUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ShopFlashSale {
  id: string;
  name: string;
  targetType: 'products' | 'categories';
  productIds?: string[];
  categories?: ShopCollectionCategory[];
  discountType: 'percent' | 'fixed_cents';
  discountValue: number;
  startAt: number;
  endAt: number;
  active: boolean;
  cancelledAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShopShippingRule {
  id: string;
  name: string;
  description?: string;
  zone: ShopShippingZone;
  carrier?: string;
  priceCents: number;
  freeThresholdCents?: number;
  minOrderCents?: number;
  maxWeightGrams?: number;
  estimatedDays?: string;
  active: boolean;
}

export interface ShopPromoUsageRecord {
  orderId: string;
  orderNumber: string;
  customerEmail: string;
  discountCents: number;
  usedAt: number;
}

export interface ShopPromoCode {
  id: string;
  code: string;
  description?: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minSubtotalCents?: number;
  startsAt?: number;
  expiresAt?: number;
  maxUses?: number;
  usedCount: number;
  /** Optional customer email restriction for personalized codes */
  assignedCustomerEmail?: string;
  usageHistory?: ShopPromoUsageRecord[];
  active: boolean;
  createdAt: number;
}

export type ShopEmailTemplateKey =
  | 'order_confirmation_customer'
  | 'new_order_admin'
  | 'order_shipped_customer'
  | 'contact_confirmation'
  | 'cancellation_request'
  | 'retraction_acknowledgment'
  | 'return_instructions'
  | 'return_received'
  | 'cancellation_confirmed'
  | 'refund_confirmed'
  | 'support_reply';

export interface ShopEmailTemplate {
  key: ShopEmailTemplateKey;
  label: string;
  subject: string;
  body: string;
  enabled: boolean;
}

export interface ShopCompanySettings {
  brandName: string;
  websiteUrl: string;
  siret: string;
  siren: string;
  country: string;
  activityDescription: string;
  /** Fields to be completed by the admin — never fabricated */
  legalName: string;
  legalForm: string;
  businessAddress: string;
  returnAddress: string;
  contactEmail: string;
  adminNotificationEmail: string;
  phone: string;
  vatRegime: string;
  vatNumber: string;
  registrationInfo: string;
  publicationDirector: string;
  hostName: string;
  hostAddress: string;
  hostContact: string;
  mediatorName: string;
  mediatorAddress: string;
  mediatorWebsite: string;
  emailTemplates: Record<ShopEmailTemplateKey, ShopEmailTemplate>;
  updatedAt?: number;
}

export type ShopLegalPageSlug =
  | 'mentions-legales'
  | 'cgv'
  | 'politique-confidentialite'
  | 'politique-cookies'
  | 'livraison-retours';

export interface ShopLegalPageVersion {
  version: number;
  html: string;
  savedAt: number;
  note?: string;
}

export interface ShopLegalPageDoc {
  slug: ShopLegalPageSlug;
  title: string;
  status: 'draft' | 'published';
  draftHtml: string;
  publishedHtml: string;
  version: number;
  updatedAt: number;
  publishedAt?: number;
  versions: ShopLegalPageVersion[];
}

export interface ShopNewsletterBlockSettings {
  eyebrow?: string;
  title?: string;
  description?: string;
  buttonLabel?: string;
  consentLabel?: string;
}

export interface ShopStoreSettings {
  storeName: string;
  currency: string;
  lowStockDefaultThreshold: number;
  freeShippingGlobalThresholdCents?: number;
  orderConfirmationNote?: string;
  sumupStatementDescriptor?: string;
  sumupTestMode?: boolean;
  shippingRules: ShopShippingRule[];
  promoCodes: ShopPromoCode[];
  flashSales?: ShopFlashSale[];
  companySettings?: ShopCompanySettings;
  legalPages?: Record<ShopLegalPageSlug, ShopLegalPageDoc>;
  newsletterBlock?: ShopNewsletterBlockSettings;
  updatedAt?: number;
}

export interface ShopCartItem {
  productId: string;
  variantId?: string;
  quantity: number;
}

export interface ShopCustomerAddress {
  fullName: string;
  email: string;
  phone?: string;
  addressLine1: string;
  addressLine2?: string;
  postalCode: string;
  city: string;
  countryCode: 'FR' | 'BE' | 'CH' | 'LU' | 'EU' | 'WORLD';
  customerNote?: string;
}

export interface ShopCustomerProfile {
  id: string;
  uid?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  shippingAddress?: Omit<ShopCustomerAddress, 'email' | 'customerNote'>;
  billingAddress?: Omit<ShopCustomerAddress, 'email' | 'customerNote'>;
  newsletterSubscribed: boolean;
  newsletterConsentAt?: number;
  newsletterUnsubscribedAt?: number;
  adminNotes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ShopNewsletterSubscriber {
  id: string;
  email: string;
  firstName?: string;
  status: 'subscribed' | 'unsubscribed';
  source: 'footer' | 'signup' | 'newsletter_page' | 'admin';
  consentText: string;
  consentedAt: number;
  unsubscribedAt?: number;
  brevoSyncedAt?: number;
  updatedAt: number;
}

export type SupportTicketReason =
  | 'demande_renseignements'
  | 'question_produit'
  | 'suivre_commande'
  | 'modifier_commande'
  | 'annuler_commande'
  | 'droit_retractation'
  | 'retourner_produit'
  | 'produit_endommage'
  | 'produit_manquant_incorrect'
  | 'commande_non_recue'
  | 'probleme_paiement'
  | 'demande_remboursement'
  | 'question_club_sticky'
  | 'droits_donnees_personnelles'
  | 'autre_demande';

export type SupportTicketStatus =
  | 'nouvelle_demande'
  | 'en_cours'
  | 'en_attente_client'
  | 'en_attente_action'
  | 'resolue'
  | 'cloturee';

export interface ShopTicketAttachment {
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface ShopTicketReply {
  id: string;
  author: string;
  isAdmin: boolean;
  body: string;
  createdAt: number;
  emailSent?: boolean;
}

export interface ShopSupportTicket {
  id: string;
  reference: string;
  reason: SupportTicketReason;
  status: SupportTicketStatus;
  customerName: string;
  customerEmail: string;
  orderNumber?: string;
  productName?: string;
  subject: string;
  message: string;
  attachments?: ShopTicketAttachment[];
  replies?: ShopTicketReply[];
  internalNotes?: string;
  createdAt: number;
  updatedAt: number;
}

export type ReturnCaseType =
  | 'cancellation'
  | 'retraction'
  | 'return_defect'
  | 'return_error';

export type ReturnCaseStatus =
  | 'nouvelle_demande'
  | 'annulation_en_cours'
  | 'commande_annulee'
  | 'retractation_notifiee'
  | 'instructions_retour_envoyees'
  | 'en_attente_retour'
  | 'retour_recu'
  | 'remboursement_a_effectuer'
  | 'remboursement_en_cours'
  | 'remboursement_effectue'
  | 'dossier_cloture';

export interface ShopOrderRefundRecord {
  id: string;
  amountCents: number;
  sumupRefundId?: string;
  status: 'succeeded' | 'failed' | 'simulated';
  reason: string;
  restocked?: boolean;
  isTest?: boolean;
  createdAt: number;
}

export interface ShopReturnCase {
  id: string;
  reference: string;
  caseType: ReturnCaseType;
  status: ReturnCaseStatus;
  orderId?: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  selectedItems?: Array<{
    productId: string;
    variantId?: string;
    name: string;
    quantity: number;
    unitPriceCents: number;
  }>;
  receivedDateStr?: string;
  legalRetractionDeadlineAt?: number;
  legalReturnDeadlineAt?: number;
  legalRefundDeadlineAt?: number;
  comment?: string;
  returnTrackingNumber?: string;
  attachments?: ShopTicketAttachment[];
  internalNotes?: string;
  acknowledgmentSentAt?: number;
  history: Array<{ status: string; note: string; at: number; by?: string }>;
  createdAt: number;
  updatedAt: number;
}

export interface ShopOrderItem {
  productId: string;
  variantId?: string;
  variantLabel?: string;
  name: string;
  sku?: string;
  imageUrl?: string;
  unitPriceCents: number;
  originalUnitPriceCents?: number;
  promoLabel?: string;
  weightGrams?: number;
  quantity: number;
  lineTotalCents: number;
  retractionExcluded?: boolean;
  retractionExclusionNotice?: string;
}

export interface ShopOrder {
  id: string;
  orderNumber: string;
  items: ShopOrderItem[];
  subtotalCents: number;
  discountCents: number;
  promoCode?: string;
  shippingRuleId?: string;
  shippingLabel: string;
  shippingCents: number;
  totalCents: number;
  currency: string;
  customer: ShopCustomerAddress;
  paymentProvider: 'sumup';
  sumupCheckoutId?: string;
  sumupCheckoutReference?: string;
  sumupTransactionId?: string;
  sumupTransactionCode?: string;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED';
  fulfillmentStatus: ShopOrderStatus;
  shippingCarrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  shippedAt?: number;
  shippingEmailSentAt?: number;
  deliveredAt?: number;
  deliveryDate?: number;
  adminNotes?: string;
  isTestOrder?: boolean;
  testModeType?: 'sandbox_simulator' | 'sumup_sandbox_api';
  cgvAcceptedAt?: number;
  cgvVersion?: number;
  cancellationRequestedAt?: number;
  refundStatus?: 'none' | 'partial' | 'full';
  refundedCents?: number;
  refunds?: ShopOrderRefundRecord[];
  createdAt: number;
  updatedAt: number;
  paidAt?: number;
}


