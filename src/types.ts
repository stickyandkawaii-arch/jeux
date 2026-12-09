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
  | 'cancelled'
  | 'refunded';

export interface ShopPriceHistoryEntry {
  id?: string;
  priceCents: number;
  referencePriceCents?: number;
  source?: 'manual' | 'promo' | 'flash_sale';
  note?: string;
  changedAt?: number;
  recordedAt?: number;
}

export interface ShopProductSeo {
  primaryKeyword?: string;
  focusKeyword?: string;
  secondaryKeywords?: string[];
  seoTitle?: string;
  metaDescription?: string;
  mainImageAlt?: string;
  canonicalSlug?: string;
  canonicalUrl?: string;
  noIndex?: boolean;
}

export interface ShopProductVariant {
  id: string;
  label: string;
  priceCents?: number;
  promoPriceCents?: number;
  promoActive?: boolean;
  promoStartsAt?: number;
  promoEndsAt?: number;
  stock: number;
  weightGrams?: number;
  sku?: string;
  imageUrl?: string;
}

export interface ShopProduct {
  id: string;
  slug: string;
  previousSlugs?: string[];
  sku?: string;
  name: string;
  shortDescription?: string;
  description: string;
  category: ShopCollectionCategory;
  isNew?: boolean;
  newUntilAt?: number;
  featured?: boolean;
  status: 'active' | 'draft' | 'archived';
  priceCents: number;
  compareAtPriceCents?: number;
  promoActive?: boolean;
  promoMode?: 'fixed_price' | 'percent';
  promoPriceCents?: number;
  promoPercent?: number;
  promoStartsAt?: number;
  promoEndsAt?: number;
  priceHistory?: ShopPriceHistoryEntry[];
  tagColor?: HomeTagColor;
  badgeLabel?: string;
  imageUrl: string;
  mainImageAlt?: string;
  galleryUrls?: string[];
  galleryAlts?: string[];
  weightGrams?: number;
  stock: number;
  lowStockThreshold?: number;
  variants?: ShopProductVariant[];
  seo?: ShopProductSeo;
  sumupSourceUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ShopFlashSale {
  id: string;
  name?: string;
  title?: string;
  description?: string;
  active: boolean;
  cancelled?: boolean;
  cancelledAt?: number;
  discountType: 'percent' | 'fixed' | 'fixed_amount';
  value?: number;
  discountValue?: number;
  targetType?: 'products' | 'categories';
  targetMode?: 'products' | 'categories';
  productIds: string[];
  categories: ShopCollectionCategory[];
  startsAt: number;
  endsAt: number;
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
  orderId?: string;
  orderNumber: string;
  customerEmail: string;
  discountCents: number;
  usedAt: number;
  isTestOrder?: boolean;
}

export interface ShopPromoCode {
  id: string;
  code: string;
  description?: string;
  discountType: 'percent' | 'fixed';
  type?: 'percent' | 'fixed';
  value: number;
  minSubtotalCents?: number;
  startsAt?: number;
  expiresAt?: number;
  maxUses?: number;
  usedCount: number;
  assignedCustomerEmails?: string[];
  usageHistory?: ShopPromoUsageRecord[];
  source?: 'manual' | 'abandoned_cart';
  active: boolean;
  createdAt: number;
}

export interface ShopEmailTemplate {
  id: string;
  name: string;
  subject: string;
  htmlBody: string;
  bodyHtml?: string;
  updatedAt: number;
}

export interface ShopAutoReminderRule {
  id: string;
  name: string;
  enabled?: boolean;
  active?: boolean;
  delayMinutes: number;
  subject?: string;
  templateId?: string;
  htmlBody?: string;
  minSubtotalCents?: number;
  promoCode?: string;
  attachedPromoCode?: string;
  maxSendsPerCart?: number;
  stepOrder?: number;
  requireMarketingConsent?: boolean;
  requireConsent?: boolean;
  stopOnOrderOrRecovery?: boolean;
  updatedAt?: number;
}

export interface ShopStoreSettings {
  storeName: string;
  currency: string;
  lowStockDefaultThreshold: number;
  freeShippingGlobalThresholdCents?: number;
  orderConfirmationNote?: string;
  sumupStatementDescriptor?: string;
  sumupTestMode?: boolean;
  abandonedCartTimeoutMinutes?: number;
  maxRemindersPerCart?: number;
  maxAutoRemindersPerCart?: number;
  autoRemindersEnabled?: boolean;
  brevoListId?: string;
  brevoSyncEnabled?: boolean;
  emailTemplates?: ShopEmailTemplate[];
  autoReminderRules?: ShopAutoReminderRule[];
  shippingRules: ShopShippingRule[];
  promoCodes: ShopPromoCode[];
  hiddenCategories?: ShopCollectionCategory[];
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

export interface ShopCustomerSavedAddress {
  id: string;
  label?: string;
  type?: 'shipping' | 'billing' | 'both';
  fullName: string;
  phone?: string;
  addressLine1: string;
  addressLine2?: string;
  postalCode: string;
  city: string;
  countryCode: 'FR' | 'BE' | 'CH' | 'LU' | 'EU' | 'WORLD';
  isDefault?: boolean;
}

export interface ShopCustomerProfile {
  id: string;
  uid?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  phone?: string;
  addresses?: ShopCustomerSavedAddress[];
  savedAddresses?: ShopCustomerSavedAddress[];
  newsletterOptIn?: boolean;
  marketingOptIn?: boolean;
  newsletterOptInAt?: number;
  newsletterConsentAt?: number;
  newsletterSource?: string;
  newsletterConsentSource?: string;
  newsletterUnsubscribedAt?: number;
  abandonedCartEmailOptIn?: boolean;
  abandonedCartOptInAt?: number;
  abandonedCartOptOutAt?: number;
  cartReminderOptIn?: boolean;
  reminderOptOut?: boolean;
  reminderOptOutAt?: number;
  adminNotes?: string;
  createdAt: number;
  updatedAt: number;
  lastLoginAt?: number;
}

export interface ShopNewsletterSubscriber {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  status?: 'subscribed' | 'unsubscribed';
  subscribed?: boolean;
  source:
    | 'signup'
    | 'footer_form'
    | 'shop_banner'
    | 'checkout'
    | 'admin'
    | 'import'
    | 'account_signup'
    | 'account_profile';
  consentGiven?: boolean;
  consentAt?: number;
  consentTimestamp?: number;
  consentProofText?: string;
  unsubscribedAt?: number;
  unsubReason?: string;
  brevoSyncedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type ShopCartStage =
  | 'cart_added'
  | 'cart_viewed'
  | 'checkout_started'
  | 'shipping_entered'
  | 'payment_opened'
  | 'payment_failed'
  | 'payment_cancelled'
  | 'payment_pending'
  | 'payment_completed';

export type ShopCartStatus =
  | 'active'
  | 'abandoned'
  | 'converted'
  | 'recovered'
  | 'expired';

export interface ShopCartLineSnapshot {
  productId: string;
  variantId?: string;
  variantLabel?: string;
  name: string;
  imageUrl?: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents?: number;
  category?: ShopCollectionCategory;
}

export interface ShopCartRecord {
  id: string;
  sessionId?: string;
  visitorSessionId?: string;
  customerUid?: string;
  customerEmail?: string;
  customerName?: string;
  customerFirstName?: string;
  customerLastName?: string;
  customerPhone?: string;
  marketingEmailAllowed?: boolean;
  marketingOptIn?: boolean;
  reminderConsent?: boolean;
  consentTimestamp?: number;
  items: ShopCartLineSnapshot[];
  promoCode?: string;
  promoCodeEntered?: string;
  lastPaymentError?: string;
  subtotalCents: number;
  stage: ShopCartStage;
  status: ShopCartStatus;
  deviceType?: 'desktop' | 'mobile' | 'tablet';
  trafficSource?: string;
  utmSource?: string;
  utmCampaign?: string;
  convertedOrderId?: string;
  convertedOrderNumber?: string;
  recoveredViaReminderId?: string;
  recoveredRevenueCents?: number;
  remindersSentCount: number;
  lastReminderRuleId?: string;
  lastReminderAt?: number;
  recoveryToken?: string;
  recoveryUrl?: string;
  isTestCart?: boolean;
  createdAt: number;
  lastActivityAt?: number;
  abandonedDetectedAt?: number;
  abandonedAt?: number;
  updatedAt: number;
}

export interface ShopReminderLog {
  id: string;
  cartId: string;
  ruleId?: string;
  ruleName?: string;
  templateId?: string;
  mode?: 'manual' | 'auto' | 'test_preview';
  kind?: 'manual' | 'auto' | 'test_preview';
  recipientEmail: string;
  customerEmail?: string;
  subject: string;
  promoCode?: string;
  promoCodeAttached?: string;
  cartSubtotalCents?: number;
  status: 'scheduled' | 'sent' | 'cancelled' | 'failed' | 'skipped_no_consent';
  errorMessage?: string;
  recoveredOrderId?: string;
  recoveredOrderTotalCents?: number;
  discountAppliedCents?: number;
  sentAt: number;
  createdAt?: number;
  updatedAt?: number;
}

export type ShopTrafficSourceBucket =
  | 'direct'
  | 'google'
  | 'search_engine'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'patreon'
  | 'newsletter'
  | 'campaign'
  | 'referral'
  | 'unknown';

export interface ShopAnalyticsConsent {
  decided: boolean;
  necessary?: boolean;
  analytics: boolean;
  marketingCartRecovery: boolean;
  updatedAt: number;
}

export interface ShopAnalyticsDailyDoc {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  uniqueVisitors?: number;
  sessions?: number;
  newVisitors?: number;
  returningVisitors?: number;
  pageViews?: number;
  engagedSessions?: number;
  bounces?: number;
  totalDurationSeconds?: number;
  sourceCounts?: Record<string, number>;
  campaignCounts?: Record<string, number>;
  deviceCounts?: Record<string, number>;
  browserCounts?: Record<string, number>;
  osCounts?: Record<string, number>;
  entryPages?: Record<string, number>;
  exitPages?: Record<string, number>;
  pageCounts?: Record<string, number>;
  pageTransitions?: Record<string, number>;
  categoryViews?: Record<string, number>;
  productViews?: Record<string, number>;
  productClicks?: Record<string, number>;
  productAddToCarts?: Record<string, number>;
  searchTerms?: Record<string, number>;
  zeroResultSearchTerms?: Record<string, number>;
  funnel?: Record<string, number>;
  updatedAt?: number;
}

export interface ShopOrderItem {
  productId: string;
  variantId?: string;
  variantLabel?: string;
  name: string;
  sku?: string;
  category?: ShopCollectionCategory;
  imageUrl?: string;
  regularUnitPriceCents?: number;
  unitPriceCents: number;
  weightGrams?: number;
  discountSource?: 'none' | 'product_promo' | 'variant_promo' | 'flash_sale';
  flashSaleId?: string;
  quantity: number;
  lineTotalCents: number;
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
  customerUid?: string;
  customer: ShopCustomerAddress;
  paymentProvider: 'sumup';
  sumupCheckoutId?: string;
  sumupCheckoutReference?: string;
  sumupTransactionId?: string;
  sumupTransactionCode?: string;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  fulfillmentStatus: ShopOrderStatus;
  trackingNumber?: string;
  trackingUrl?: string;
  adminNotes?: string;
  isTestOrder?: boolean;
  sourceCartId?: string;
  recoveredFromReminderId?: string;
  trafficSource?: string;
  deviceType?: 'desktop' | 'mobile' | 'tablet';
  createdAt: number;
  updatedAt: number;
  paidAt?: number;
}


