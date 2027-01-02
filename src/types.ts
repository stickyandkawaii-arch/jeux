export type GameCategory = 'Mots' | 'Mémoire' | 'Logique' | 'Observation' | 'Quiz';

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
  | 'text_ajoure'
  | 'fenetres'
  | 'static_local';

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

export type GameVictoryAnimation =
  | 'sparkles'
  | 'confetti'
  | 'stars'
  | 'snow'
  | 'fireflies'
  | 'none';

export interface GameVictoryConfig {
  title?: string;
  message?: string;
  story?: string;
  imageUrl?: string;
  animation?: GameVictoryAnimation;
  replayLabel?: string;
  returnLabel?: string;
  nextGameId?: string;
  nextGameLabel?: string;
  hideStats?: boolean;
}

export interface GameSequelConfig {
  enabled: boolean;
  nextGameId: string;
  buttonLabel?: string;
  transitionText?: string;
  transitionImageUrl?: string;
  unlockCondition?: 'after_success' | 'always';
  availabilityMode?: 'immediate' | 'scheduled_date';
  availableAt?: string; // ISO date or YYYY-MM-DDTHH:mm
}

export type GameVisibilityMode =
  | 'individual'
  | 'adventure_only'
  | 'both'
  | 'link_only';

export type AdventureDifficulty = 'facile' | 'intermediaire' | 'difficile' | 'expert';

export interface AdventureVirtualItem {
  id: string;
  name: string;
  iconSvgId?: string;
  imageUrl?: string;
  description: string;
  readableContent?: string;
  secretValue?: string;
}

export type AdventureUnlockConditionType =
  | 'free'
  | 'previous_game_won'
  | 'required_games_won'
  | 'unlock_date'
  | 'password'
  | 'required_item'
  | 'members_only'
  | 'club_subscribers_only'
  | 'club_formula';

export interface AdventureUnlockCondition {
  type: AdventureUnlockConditionType;
  requiredGameIds?: string[];
  unlockDate?: string; // ISO date/time string
  password?: string;
  passwordHint?: string;
  requiredItemId?: string;
  clubFormula?: string;
  customLockedMessage?: string;
}

export interface AdventureBranchChoice {
  id: string;
  label: string;
  description?: string;
  targetStepId?: string;
  targetEndingId?: string;
  transitionText?: string;
  transitionImageUrl?: string;
}

export interface AdventureStep {
  id: string;
  gameId: string;
  titleOverride?: string;
  introText?: string;
  description?: string;
  transitionText?: string;
  transitionImageUrl?: string;
  continueButtonLabel?: string;
  unlockCondition?: AdventureUnlockCondition;
  rewardItem?: AdventureVirtualItem;
  nextStepId?: string; // Explicit next step (allows branch convergence or linear order)
  branchPrompt?: string;
  branches?: AdventureBranchChoice[];
  endingId?: string; // If reaching/completing this step triggers a specific ending
}

export type MapHeaderIllustrationStyle =
  | 'postal_valbrume'
  | 'envelope_only'
  | 'compass'
  | 'ornate_line'
  | 'none';

export type MapDestinationStyle =
  | 'wax_envelope_holly'
  | 'wax_envelope'
  | 'vintage_seal'
  | 'flag_medallion';

export type MapBackgroundDisplayMode = 'cover' | 'contain' | 'fill';
export type MapMedallionSize = 'compact' | 'normal' | 'large';
export type MapVerticalSpacing = 'compact' | 'normal' | 'spacious';

export interface AdventureMapTheme {
  // Legacy / base colors & desktop image
  backgroundColor?: string;
  primaryColor?: string;
  accentColor?: string;
  mapBackgroundImageUrl?: string;
  parchmentStyle?: 'notebook' | 'winter' | 'sepia' | 'emerald';

  // Full "Apparence de la carte" visual customization (defaults match vintage mockup)
  secondaryColor?: string;
  pathColor?: string;
  borderColor?: string;
  medallionColor?: string;
  paperColor?: string;
  mobileBackgroundImageUrl?: string;
  backgroundOpacity?: number; // 0..100
  backgroundPosX?: number; // 0..100
  backgroundPosY?: number; // 0..100
  backgroundScale?: number; // 50..200
  backgroundMode?: MapBackgroundDisplayMode;
  headerIllustration?: MapHeaderIllustrationStyle;
  headerStampText?: string;
  destinationStyle?: MapDestinationStyle;
  animationsEnabled?: boolean;
  medallionSize?: MapMedallionSize;
  verticalSpacing?: MapVerticalSpacing;
}

export interface AdventureEnding {
  id: string;
  title: string;
  epilogue: string;
  imageUrl?: string;
  rewardTitle?: string;
  rewardDescription?: string;
  rewardImageUrl?: string;
  rewardCode?: string;
}

export interface AdventureItem {
  id: string;
  shortCode?: string;
  title: string;
  coverImageUrl?: string;
  description: string;
  prologue?: string;
  estimatedDuration?: string;
  difficulty?: AdventureDifficulty;
  accessType?: 'public' | 'members' | 'subscribers';
  clubFormula?: string;
  isDraft?: boolean;
  hideFutureStepTitles?: boolean;
  startStepId?: string;
  steps: AdventureStep[];
  endings?: AdventureEnding[];
  epilogue?: string;
  endingImageUrl?: string;
  virtualRewardTitle?: string;
  virtualRewardDescription?: string;
  virtualRewardImageUrl?: string;
  mapTheme?: AdventureMapTheme;
  mapBackgroundImageUrl?: string;
  mapBackgroundColor?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface AdventureProgressEntry {
  adventureId: string;
  completedStepIds: string[];
  completedGameIds: string[];
  unlockedByPasswordStepIds: string[];
  collectedItems: AdventureVirtualItem[];
  currentStepId?: string;
  chosenBranches: Record<string, string>; // stepId -> choiceId
  reachedEndingId?: string;
  effectivePlaySeconds?: number;
  lastSavedAt?: number;
  saveVersion?: number;
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
}

export interface UniversalGameSaveRecord {
  saveVersion: number;
  id: string; // canonical key: ownerKey::gameId[::adv::step]
  saveDocId: string; // Firestore-safe doc id
  ownerKey: string; // 'guest' or lowercased user email
  gameId: string;
  gameType: GameType;
  gameTitle: string;
  adventureId?: string;
  stepId?: string;
  stepTitle?: string;
  selectedDifficulty?: string;
  effectivePlaySeconds: number;
  progressPercent: number; // 0..100
  completed: boolean;
  enteredResponses?: any;
  discoveredHints?: string[];
  usedHints?: number;
  collectedItems?: string[];
  narrativeChoices?: Record<string, string>;
  gameState: Record<string, any>;
  schemaFingerprint: string;
  createdAt: number;
  savedAt: number;
  dirtySync?: boolean;
}

export interface SaveStorageStatus {
  localError: string | null;
  cloudError: string | null;
  lastSavedAt: number | null;
  lastCloudSyncAt: number | null;
  pendingSyncCount: number;
}

export interface GuestMergeCandidateSummary {
  guestSaves: UniversalGameSaveRecord[];
  guestAdventures: AdventureProgressEntry[];
  cloudSavesCount: number;
  cloudAheadCount: number; // cases where cloud is already more advanced than guest
  localAheadCount: number; // cases where guest is more advanced or new
  equalCount: number;
}

export interface PlayerSaveSnapshot {
  progressPercent: number;
  selectedDifficulty?: string;
  enteredResponses?: any;
  discoveredHints?: string[];
  usedHints?: number;
  collectedItems?: string[];
  gameState: Record<string, any>;
}

export interface UniversalPlayerSaveProps {
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
  userScope?: string;
}

export interface AdventureImportPayload {
  schemaVersion?: number;
  adventure: Partial<AdventureItem>;
  games: Partial<GameItem>[];
}

export interface AdventureValidationIssue {
  level: 'error' | 'warning';
  code: string;
  message: string;
  target?: string;
}

export interface AdventureValidationReport {
  valid: boolean;
  errors: AdventureValidationIssue[];
  warnings: AdventureValidationIssue[];
  conflicts: Array<{
    incomingId: string;
    incomingTitle: string;
    existingId: string;
    existingTitle: string;
    remappedId: string;
  }>;
  summary: {
    adventureTitle: string;
    stepsCount: number;
    embeddedGamesCount: number;
    branchesCount: number;
    endingsCount: number;
    virtualItemsCount: number;
    reachableEndingsCount: number;
  };
  preparedAdventure?: AdventureItem;
  preparedGames?: GameItem[];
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
  visibility?: GameVisibilityMode; // 'individual' (défaut), 'adventure_only', 'both', 'link_only'
  victory?: GameVictoryConfig; // Écran de victoire entièrement personnalisable
  sequel?: GameSequelConfig; // Liaison vers la suite de l'aventure / un autre jeu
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
  | 'postal_stamp'    // Tampon postal du mois / carte collector à valider
  | 'municipal_report'; // Rapport d'enquête municipal validé côté serveur

export interface PostReportOption {
  id: string;
  label: string;
}

export interface PostReportQuestion {
  id: string;
  number: number;
  section?: string;
  prompt: string;
  kind: 'text' | 'textarea' | 'date' | 'date_parts' | 'dual_number' | 'checkbox' | 'radio';
  placeholder?: string;
  helperText?: string;
  options?: PostReportOption[];
}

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
  bodyFontStyle?: 'standard' | 'handwritten' | 'cursive';
  signatureName?: string;
  signatureTitle?: string;
  signatureImageUrl?: string;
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
  accessTier?: 'all' | 'voyageur' | 'resident';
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
    hideVaultImage?: boolean;
    lockLabel?: string;
    submitLabel?: string;
    sealColor?: 'crimson' | 'gold' | 'navy' | 'emerald';
    envelopePrompt?: string;
    requireCodeForEnvelope?: boolean;
    soundEnabled?: boolean;
    // Municipal investigation report fields (answers are NEVER stored here — validated server-side!)
    reportSponsor?: string;
    reportReference?: string;
    reportIntro?: string;
    reportSubmitLabel?: string;
    reportQuestions?: PostReportQuestion[];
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

export interface MemberArchiveReward {
  id: string;
  interactionId: string;
  userEmail: string;
  title: string;
  editionLabel: string;
  awardedAt: number;
  hasPng?: boolean;
  hasPdf?: boolean;
}

export type PassportStampActivityType = 'post_interaction' | 'game' | 'manual';
export type PassportStampAccessTier = 'all' | 'voyageur' | 'resident';
export type PassportStampInkColor = 'navy' | 'burgundy' | 'forest' | 'gold' | 'sepia';

export interface PassportStampDefinition {
  id: string;
  editionKey: string; // e.g. "2027-01"
  monthLabel: string; // e.g. "Janvier 2027"
  title: string; // e.g. "Le Coffre et la Clé"
  imageUrl?: string; // custom uploaded data URL or HTTPS/local path
  defaultImageKey?: 'janvier_coffre_cle' | 'fevrier_roue_moulin' | '';
  inkColor: PassportStampInkColor;
  activityType: PassportStampActivityType;
  activityId: string; // e.g. "post-janvier-coffre"
  activityLabel?: string; // human label shown in detail modal
  activityShortCode?: string; // e.g. "COFFREJANVIER"
  unlockCondition: string;
  accessTier: PassportStampAccessTier;
  publishDate: string; // YYYY-MM-DD
  archiveRewardId?: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface MemberPassportStampRecord {
  userEmail: string;
  stampId: string;
  unlockedAt: number; // first real verified completion timestamp
  source?: string;
}

export interface PassportStampCompletionLetter {
  headline: string;
  subtitle: string;
  body: string;
  stampTitle?: string;
  signatureName?: string;
  signatureTitle?: string;
  signatureImageUrl?: string;
}

export interface PassportStampViewItem extends PassportStampDefinition {
  unlocked: boolean;
  unlockedAt?: number;
  canAccessActivity: boolean;
  isPublished: boolean;
  completionLetter?: PassportStampCompletionLetter;
  reward?: MemberArchiveReward | null;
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
  priceCents?: number;
  billingMode?: 'sumup_recurring' | 'external';
  billingNote?: string;
  description: string;
  imageUrl?: string;
  contents: string[];
  contentsLabel?: string;
  ctaLabel: string;
  ctaUrl: string;
  highlighted?: boolean;
  hideImage?: boolean;
  noPopupImage?: boolean;
  colorTheme?: 'crimson' | 'pine';
  giftTagLabel?: string;
  subscriptionBadge?: string;
  oneMonthPriceCents?: number;
  threeMonthsPriceCents?: number;
  oneShotBadge?: string;
  oneShotOptions?: Array<{ label: string; price: string }>;
  oneShotNote?: string;
  oneShotShippingNote?: string;
  oneShotCtaLabel?: string;
  oneShotCtaUrl?: string;
  /** Toggle visibility of this formula or individual purchase modes */
  hidden?: boolean;
  allowRecurringMonthly?: boolean;
  allowFixed1Month?: boolean;
  allowFixed3Months?: boolean;
  thumbnailCrop?: ThumbnailCropSettings;
}

export interface ThumbnailCropSettings {
  x: number;
  y: number;
  zoom: number;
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
  whatIsHighlightsTitle?: string;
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
  hideScheduleBanner?: boolean;
  hideShippingComparison?: boolean;
  shippingDifferenceNote?: string;
  /** Anchor calendar reference used to compute monthly issue numbers (e.g. Jan 2027 = Issue #1 -> Dec 2026 order ships Jan 2027 = Issue #1) */
  firstIssueYear?: number;
  firstIssueMonth?: number;
  firstIssueNumber?: number;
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
  thumbnailCrop?: ThumbnailCropSettings;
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
  thumbnailCrop?: ThumbnailCropSettings;
  publishedAt?: number;
}

export interface HomeReassuranceItem {
  title: string;
  description: string;
}

export type HomeCommunityWallItemType = 'text' | 'image' | 'video';
export type HomeCommunityTapeColor = 'crimson' | 'pine' | 'gold' | 'rose';

export interface HomeCommunityWallItem {
  id: string;
  type: HomeCommunityWallItemType;
  author: string;
  subtitle?: string;
  quote?: string;
  rating?: number;
  mediaUrl?: string;
  posterUrl?: string;
  caption?: string;
  tapeColor?: HomeCommunityTapeColor;
}

export type HomeBaseBlockType =
  | 'hero'
  | 'vitrine'
  | 'novelties'
  | 'club_formulas'
  | 'advent'
  | 'gift_finder'
  | 'interactive_adventure'
  | 'pillars'
  | 'community_wall'
  | 'universes';

export interface HomeInteractiveAdventureConfig {
  /** Stable autonomous identifier for confidential bounds, reservations, and cart lines */
  adventureId?: string;
  eyebrow?: string;
  title?: string;
  shortDescription?: string;
  ctaLabel?: string;
  surpriseCtaLabel?: string;
  imageUrl?: string;
  imagePosition?: 'left' | 'right';
  /** Fixed selling price in cents */
  priceCents?: number;
  /** Number of gifts to select in the adventure */
  requiredCount?: number;
  /** Minimum number of distinct formats required */
  minDistinctFormats?: number;
  /** Optional max items per format */
  maxPerFormat?: number;
  /** Allow the same illustration to appear more than once across steps */
  allowDuplicateDesigns?: boolean;
  /** Allowed format keys/labels (empty = all formats) */
  allowedFormats?: string[];
  /** Allowed collection names (empty = all collections) */
  allowedCollections?: string[];
  /** Maximum number of proposal rerolls for the entire adventure (default 3) */
  maxRerolls?: number;
  /** Enable Surprise mode */
  allowSurpriseMode?: boolean;
  /** Enable Custom interactive composition mode */
  allowCustomMode?: boolean;
  /** Optional visibility start timestamp (ms) */
  startsAt?: number;
  /** Optional visibility end timestamp (ms) */
  endsAt?: number;
  /** Packaging weight in grams added to selected creations */
  packagingWeightGrams?: number;
  /** Visual stage backdrop theme preset for the full-width homepage event section */
  backdropPreset?:
    | 'auto'
    | 'atelier_cream'
    | 'starry_night'
    | 'winter_forest'
    | 'sakura_blush'
    | 'polar_frost'
    | 'crimson_gala'
    | 'spring_meadow'
    | 'autumn_amber';
  /** Decorative animated motifs around the event stage */
  decorStyle?:
    | 'stars'
    | 'ribbons'
    | 'botanical'
    | 'snowflakes'
    | 'hearts'
    | 'petals'
    | 'autumn'
    | 'none';
  /** Color palette for built-in illustrated step visuals */
  giftPalette?: 'atelier' | 'pastel' | 'festive' | 'frost' | 'blossom';
  /** Scrim strength when a custom background image is used */
  backdropOverlay?: 'soft' | 'balanced' | 'deep';
  /** Step visual illustration style (universal by default, adaptable to any occasion) */
  stepTokenStyle?:
    | 'star_medallion'
    | 'gift'
    | 'heart_envelope'
    | 'flower'
    | 'pumpkin'
    | 'custom_image';
  /** Optional custom uploaded image or URL for each step illustration */
  stepTokenImageUrl?: string;
  /** Visual treatment for completed steps in the game progress ribbon */
  completedStepStyle?:
    | 'check_badge'
    | 'glow_star'
    | 'chosen_preview'
    | 'custom_image';
  /** Optional custom uploaded image or URL for completed steps */
  completedStepImageUrl?: string;
  /** Illustrated card back style revealed during the booster flip */
  cardBackStyle?:
    | 'stars'
    | 'hearts'
    | 'floral'
    | 'autumn_magic'
    | 'gift_ribbon'
    | 'custom_image';
  /** Optional custom uploaded image or URL for the card back */
  cardBackImageUrl?: string;
  /** Theme-adaptable animation style for step visuals (never forces gift-opening) */
  stepAnimationStyle?: 'float' | 'pulse' | 'sway' | 'gift_peek' | 'none';
  /** Full per-adventure copy customization with dynamic variables ({nombre}, {etape}, {restant}) */
  texts?: HomeInteractiveAdventureTexts;
}

export interface HomeInteractiveAdventureTexts {
  subCtaCaption?: string;
  modeChooserEyebrow?: string;
  customModeTitle?: string;
  customModeDescription?: string;
  customModeButtonLabel?: string;
  surpriseModeDescription?: string;
  surpriseModeButtonLabel?: string;
  stepProgressTemplate?: string;
  firstStepHeading?: string;
  stepHeadingTemplate?: string;
  lastStepHeading?: string;
  stepInstruction?: string;
  stepProgressMessage?: string;
  rerollButtonLabel?: string;
  rerollExhaustedLabel?: string;
  searchPlaceholder?: string;
  previousStepLabel?: string;
  changeSelectionLabel?: string;
  finalCongratsTitle?: string;
  finalCongratsSubtitle?: string;
  restartButtonLabel?: string;
  finalAddToCartLabel?: string;
}

export type CachetsChallengeType =
  | 'order'
  | 'text'
  | 'number'
  | 'matching'
  | 'word_grid'
  | 'multi_select'
  | 'grid_select'
  | 'choice'
  | 'sudoku';

export interface CachetsChallengeItem {
  id: string;
  label: string;
  weight?: number;
}

export interface CachetsWordGridTarget {
  answer: string;
  cells: [number, number][]; // 1-indexed [row, col]
}

export interface CachetsChallengeEdge {
  from: string;
  to: string;
  minutes: number;
}

export interface CachetsChallengeOrder {
  type: 'order';
  prompt: string;
  clues?: string[];
  items: CachetsChallengeItem[];
  answer: string[];
  hint: string;
  solutionExplanation: string;
}

export interface CachetsChallengeText {
  type: 'text';
  prompt: string;
  display?: string;
  format?: 'digits' | 'text';
  length?: number;
  clues?: string[];
  acceptedAnswers: string[];
  hint: string;
  solutionExplanation: string;
}

export interface CachetsChallengeNumber {
  type: 'number';
  prompt: string;
  clues?: string[];
  answer: number;
  unit?: string;
  min?: number;
  max?: number;
  hint: string;
  solutionExplanation: string;
}

export interface CachetsChallengeMatching {
  type: 'matching';
  prompt: string;
  clues?: string[];
  items: CachetsChallengeItem[];
  options: CachetsChallengeItem[];
  answer: Record<string, string>;
  hint: string;
  solutionExplanation: string;
}

export interface CachetsChallengeWordGrid {
  type: 'word_grid';
  prompt: string;
  grid: string[][];
  definitions: string[];
  words: CachetsWordGridTarget[];
  hint: string;
  solutionExplanation: string;
}

export interface CachetsChallengeMultiSelect {
  type: 'multi_select';
  prompt: string;
  options: CachetsChallengeItem[];
  requiredCount: number;
  targetWeight?: number;
  answer: string[];
  hint: string;
  solutionExplanation: string;
}

export interface CachetsChallengeGridSelect {
  type: 'grid_select';
  prompt: string;
  rowLabels: string[];
  columnLabels: string[];
  coordinateFormat: 'row_column' | 'column_row';
  grid: string[][];
  start?: string;
  requiredCount: number;
  answer: string[];
  hint: string;
  solutionExplanation: string;
}

export interface CachetsChallengeChoice {
  type: 'choice';
  prompt: string;
  clues?: string[];
  edges?: CachetsChallengeEdge[];
  edgesBidirectional?: boolean;
  options: CachetsChallengeItem[];
  answer: string;
  hint: string;
  solutionExplanation: string;
}

export interface CachetsChallengeSudoku {
  type: 'sudoku';
  prompt: string;
  grid: number[][];
  boxSize?: number;
  answer: number[][];
  hint: string;
  solutionExplanation: string;
}

export type CachetsChallenge =
  | CachetsChallengeOrder
  | CachetsChallengeText
  | CachetsChallengeNumber
  | CachetsChallengeMatching
  | CachetsChallengeWordGrid
  | CachetsChallengeMultiSelect
  | CachetsChallengeGridSelect
  | CachetsChallengeChoice
  | CachetsChallengeSudoku;

export interface CachetsStamp {
  id: string;
  label: string;
  emoji: string;
  letter: string;
}

export interface CachetsRulesConfig {
  dailyUnlockAt?: string;
  catchUp?: boolean;
  closeDate?: string | null;
  unlimitedAttempts?: boolean;
  hintAvailableImmediately?: boolean;
  requiresPurchase?: boolean;
  requiresAccount?: boolean;
  stampsOnSuccessOnly?: boolean;
  progressStorageKey?: string;
}

export interface CachetsMilestoneConfig {
  count: number;
  title: string;
  message: string;
}

export interface CachetsOptionalRewardConfig {
  count: number;
  enabled: boolean;
  label: string;
  promoCode: string;
}

export interface CachetsCollectionConfig {
  title: string;
  counterLabel: string;
  total: number;
  milestones: CachetsMilestoneConfig[];
  optionalRewards?: CachetsOptionalRewardConfig[];
}

export interface CachetsFinaleConfig {
  requiresCompletedDays: number;
  title: string;
  prompt: string;
  acceptedAnswers: string[];
  successTitle: string;
  message: string;
  badge: string;
  rewardEnabled?: boolean;
  rewardLabel?: string;
  rewardCode?: string;
}

export interface PostChristmasDayItem {
  day: number;
  date?: string;
  dateISO?: string;
  title: string;
  categoryLabel?: string;
  message: string;
  promoCode?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  imageUrl?: string;
  stampEmoji?: string;
  challenge?: CachetsChallenge;
  stamp?: CachetsStamp;
  successMessage?: string;
}

export interface PostChristmasCalendarConfig {
  schemaVersion?: number;
  id?: string;
  huntId?: string;
  kicker?: string;
  title?: string;
  subtitle?: string;
  startDate?: string;
  lastUnlockDate?: string;
  timezone?: string;
  access?: string;
  unlockAt?: string;
  rules?: CachetsRulesConfig;
  collection?: CachetsCollectionConfig;
  finale?: CachetsFinaleConfig;
  days: PostChristmasDayItem[];
  updatedAt?: number;
}

export interface CachetsSolvedDayRecord {
  day: number;
  stampId: string;
  solvedAt: number;
}

export interface CachetsProgressState {
  version: number;
  calendarId: string;
  openedDays: number[];
  solvedDays: Record<string, CachetsSolvedDayRecord>;
  hintsUsed: number[];
  milestonesRead: number[];
  finaleSolved: boolean;
  finaleSolvedAt?: number;
  drafts?: Record<string, any>;
  updatedAt: number;
}

export interface TreasureHuntTargetAdmin {
  day: number;
  date: string; // YYYY-MM-DD in timeZone
  productId: string;
  slug: string;
  answer: string;
  hint: string;
}

export interface TreasureHuntRewardRule {
  found: number;
  percentOff: number;
  eligibleSubtotalMinCents: number;
  codePrefix: string;
}

export interface TreasureHuntAdminConfig {
  huntId: string;
  label?: string;
  active?: boolean;
  publicFile?: string;
  timeZone: string;
  unlockAt: string; // "HH:MM" e.g. "08:00"
  playUntilExclusive: string; // ISO date string
  independent: boolean;
  allowCatchUp: boolean;
  targets: TreasureHuntTargetAdmin[];
  rewards: TreasureHuntRewardRule[];
  uniqueCodePerPlayer: boolean;
  usesPerPlayerPerTier: number;
  stackable: boolean;
  excluded: string[];
  expiresExclusive: string; // ISO date string
  updatedAt?: number;
}

export interface TreasureHuntDiscoveredItem {
  day: number;
  productId: string;
  slug: string;
  answer: string;
  productName: string;
  imageUrl?: string;
  foundAt: number;
}

export interface TreasureHuntPublicDayMeta {
  day: number;
  dateIso: string;
  unlockAt: string;
  isUnlocked: boolean;
  isToday: boolean;
  isFound: boolean;
  hintUnlocked: boolean;
  hint?: string;
  discoveredItem?: TreasureHuntDiscoveredItem;
}

export interface TreasureHuntChestStatus {
  found: number;
  status: 'locked' | 'ready' | 'unlocked';
  remainingToUnlock: number;
  unlockedAt?: number;
  promoCode?: string;
  percentOff?: number;
  eligibleSubtotalMinCents?: number;
  excluded?: string[];
  expiresExclusive?: string;
  usesPerPlayerPerTier?: number;
  stackable?: boolean;
  usedCount?: number;
}

export interface TreasureHuntPlayerState {
  huntId: string;
  serverNowMs: number;
  timeZone: string;
  unlockAt: string;
  playUntilExclusive: string;
  isEnded: boolean;
  totalDays: number;
  foundCount: number;
  daysMeta: TreasureHuntPublicDayMeta[];
  collection: TreasureHuntDiscoveredItem[];
  chests: TreasureHuntChestStatus[];
  playerId: string;
}

export interface TreasureHuntProductStarInfo {
  showStar: boolean;
  huntId?: string;
  alreadyFound?: boolean;
  day?: number;
  answer?: string;
  foundCount?: number;
  totalDays?: number;
}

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
  noveltiesMaxItems?: number;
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
  adventCalendarMode?: 'auto' | 'post_christmas' | 'christmas_advent';
  pillarsTitle?: string;
  pillars?: HomeReassuranceItem[];
  communityWallEyebrow?: string;
  communityWallTitle?: string;
  communityWallSubtitle?: string;
  communityWallAutoScroll?: boolean;
  communityWallSpeed?: 'slow' | 'normal' | 'fast';
  communityWallItems?: HomeCommunityWallItem[];
  spacesTitle?: string;
  spacesSubtitle?: string;
  universeCards?: HomeUniverseCard[];
  sectionSchedules?: Record<string, number>;
  deletedCoreIds?: string[];
  pageAmbianceId?: string;
  postChristmasConfig?: PostChristmasCalendarConfig;
  interactiveAdventureConfig?: HomeInteractiveAdventureConfig;
}

export interface HomeGiftFinderProfile {
  id: string;
  name: string;
  tagline: string;
  recommendationPitch: string;
  productId?: string;
  fallbackAction?: 'shop' | 'giftcard' | 'mailclub';
}

export interface HomeGiftFinderOption {
  id: string;
  label: string;
  profileId: string;
}

export interface HomeGiftFinderQuestion {
  id: string;
  question: string;
  options: HomeGiftFinderOption[];
}

export interface HomeGiftFinderConfig {
  enabled: boolean;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  profiles: HomeGiftFinderProfile[];
  questions: HomeGiftFinderQuestion[];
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
  noveltiesMaxItems?: number;
  noveltiesCtaLabel?: string;
  noveltiesCtaUrl?: string;
  noveltiesProducts?: HomeNoveltyProduct[];
  adventBlockBadge?: string;
  adventBlockTitle?: string;
  adventBlockCtaLabel?: string;
  adventDoorSequence?: 'sequential' | 'scrambled';
  adventCalendarMode?: 'auto' | 'post_christmas' | 'christmas_advent';
  giftFinderByTheme?: Partial<Record<SiteThemeMode, HomeGiftFinderConfig>>;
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
  id?: string;
  priceCents: number;
  recordedAt: number;
  changedAt?: number;
  source?: string;
  note?: string;
}

export interface ShopProductSeo {
  primaryKeyword?: string;
  focusKeyword?: string;
  secondaryKeywords?: string[];
  seoTitle?: string;
  metaDescription?: string;
  mainImageAlt?: string;
  canonicalUrl?: string;
  noIndex?: boolean;
  previousSlugs?: string[];
  thumbnailCrop?: ThumbnailCropSettings;
  needsNewPhoto?: boolean;
}

export interface ShopRetractionException {
  isExcluded: boolean;
  reason?: 'personalized' | 'sealed_hygiene' | 'digital_immediate' | 'perishable' | 'other';
  customNotice?: string;
}

export interface ShopProductVariant {
  id: string;
  label: string;
  linkedProductId?: string;
  priceCents?: number;
  stock: number;
  sku?: string;
  weightGrams?: number;
  imageUrl?: string;
  imageAlt?: string;
  promotion?: ShopProductPromotion;
  promoPriceCents?: number;
  promoStartsAt?: number;
  promoEndsAt?: number;
  promoActive?: boolean;
}

export type ShopBoxMode = 'surprise' | 'custom';

export interface ShopBoxPublicConfig {
  requiredCount: number;
  minDistinctFormats: number;
  maxPerFormat?: number;
  allowDuplicateDesigns: boolean;
  allowedFormats: string[];
  allowedCollections: string[];
  excludedProductIds?: string[];
  excludedVariantKeys?: string[];
  saleStartsAt?: number;
  saleEndsAt?: number;
  maxBoxStock?: number;
  packagingWeightGrams?: number;
  allowSurpriseMode: boolean;
  allowCustomMode: boolean;
}

export interface ShopBoxPrivateConfig {
  productId: string;
  minContentValueCents: number;
  maxContentValueCents: number;
  updatedAt: number;
}

export interface ShopBoxSelectedItem {
  productId: string;
  variantId?: string;
  variantLabel: string;
  illustrationName: string;
  artworkKey: string;
  formatLabel: string;
  formatKey: string;
  sku?: string;
  imageUrl?: string;
  weightGrams: number;
  collectionName?: string;
  unitPriceCents?: number;
}

export interface ShopProduct {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  collectionName?: string;
  /** Sous-catégorie interne (BV, promotions, fil d'Ariane JSON-LD & SEO — non affichée sur le site public) */
  subCategory?: string;
  shortDescription?: string;
  description: string;
  category: ShopCollectionCategory;
  isNew?: boolean;
  newUntil?: number;
  newUntilAt?: number;
  featured?: boolean;
  status: 'active' | 'draft' | 'archived' | 'scheduled';
  scheduledPublishAt?: number;
  priceCents: number;
  compareAtPriceCents?: number;
  promotion?: ShopProductPromotion;
  promoMode?: 'percent' | 'fixed';
  promoPercent?: number;
  promoPriceCents?: number;
  promoStartsAt?: number;
  promoEndsAt?: number;
  promoActive?: boolean;
  priceHistory?: ShopPriceHistoryEntry[];
  tagColor?: HomeTagColor;
  badgeLabel?: string;
  imageUrl: string;
  imageAlt?: string;
  mainImageAlt?: string;
  galleryUrls?: string[];
  galleryAlts?: string[];
  galleryItems?: ShopProductImageItem[];
  weightGrams?: number;
  stock: number;
  lowStockThreshold?: number;
  variantMode?: 'format' | 'illustration';
  formatSingular?: string;
  formatPlural?: string;
  formatSkuPrefix?: string;
  variants?: ShopProductVariant[];
  seo?: ShopProductSeo;
  retractionException?: ShopRetractionException;
  sumupSourceUrl?: string;
  previousSlugs?: string[];
  isGiftCard?: boolean;
  isCustomizableBox?: boolean;
  boxConfig?: ShopBoxPublicConfig;
  createdAt: number;
  updatedAt: number;
}

export interface ShopFlashSale {
  id: string;
  name: string;
  title?: string;
  targetType: 'products' | 'categories' | 'variant_match';
  targetMode?: string;
  productIds?: string[];
  /** Optional map of productId -> array of variant IDs when targeting specific variants of selected products */
  productVariantSelections?: Record<string, string[]>;
  /** Variant keywords when targetType === 'variant_match' (e.g. ['Porte-clé', 'Badge']) */
  variantKeywords?: string[];
  categories?: ShopCollectionCategory[];
  customCategories?: string[];
  subCategories?: string[];
  discountType: 'percent' | 'fixed_cents';
  discountValue: number;
  value?: number;
  startAt: number;
  endAt: number;
  startsAt?: number;
  endsAt?: number;
  active: boolean;
  cancelled?: boolean;
  cancelledAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShopFlashSaleAlert {
  id: string;
  flashSaleId: string;
  flashSaleName: string;
  productId?: string;
  productName?: string;
  productSlug?: string;
  email: string;
  startAt: number;
  notifiedAt?: number;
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
  type?: 'percent' | 'fixed';
  value: number;
  minSubtotalCents?: number;
  startsAt?: number;
  expiresAt?: number;
  maxUses?: number;
  usedCount: number;
  /** Optional customer email restriction for personalized codes */
  assignedCustomerEmail?: string;
  assignedCustomerEmails?: string[];
  /** Ciblage optionnel par collections, catégories ou sous-catégories */
  targetCategories?: ShopCollectionCategory[];
  targetCustomCategories?: string[];
  targetSubCategories?: string[];
  /** Exclusions éventuelles (ex. ['abonnements', 'coffrets personnalisables']) */
  excludedScopes?: string[];
  /** Indique si le code est strictement non cumulable */
  nonStackable?: boolean;
  /** Métadonnées optionnelles pour codes personnels de chasse aux trésors */
  treasureHuntId?: string;
  treasureHuntTier?: number;
  usageHistory?: ShopPromoUsageRecord[];
  isGiftCard?: boolean;
  giftCardOrderNumber?: string;
  giftCardSenderName?: string;
  giftCardRecipientName?: string;
  giftCardMessage?: string;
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
  | 'support_reply'
  | 'subscription_confirmed'
  | 'subscription_renewed'
  | 'subscription_payment_failed'
  | 'payment_failed_admin'
  | 'subscription_cancelled'
  | 'subscription_continue_adventure'
  | 'subscription_gifted'
  | 'review_request_7d'
  | 'wishlist_santa_other'
  | 'wishlist_santa_self'
  | 'account_deletion_request_admin'
  | 'account_deleted_customer'
  | 'gift_card_recipient'
  | 'mail_club_exclusive_notice'
  | 'flash_sale_alert_confirmation'
  | 'flash_sale_started'
  | 'inactive_customer_reminder'
  | 'birthday_gift';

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
  /** Optional clean sender display name & email used for transactional emails */
  senderName?: string;
  senderEmail?: string;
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
  customAmbiances?: CustomSiteAmbiance[];
  activeCustomAmbianceId?: string;
  updatedAt?: number;
}

export type ShopLegalPageSlug =
  | 'mentions-legales'
  | 'cgv'
  | 'politique-confidentialite'
  | 'politique-cookies'
  | 'livraison-retours'
  | 'paiement-securite';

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

export type SiteThemeMode = 'noel' | 'hiver' | 'classique';

export interface CustomSiteAmbiance {
  id: string;
  name: string;
  shortLabel?: string;
  description?: string;
  iconEmoji: string;
  baseTheme: SiteThemeMode;
  primaryColor: string;
  accentColor: string;
  pageBgColor: string;
  softSurfaceColor: string;
  borderColor: string;
  highlightColor: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface ShopMailClubMonthlyWeight {
  formula1Grams?: number;
  formula2Grams?: number;
  note?: string;
}

export interface ShopLoyaltyRewardCatalogItem {
  id: string;
  title: string;
  pointsCost: number;
  rewardType: 'discount_5' | 'discount_10' | 'free_stickers' | 'free_mailclub_month';
  discountCents?: number;
  description: string;
  active: boolean;
}

export interface ShopLoyaltySettings {
  enabled: boolean;
  pointsPerEur: number;
  welcomeBonusPoints: number;
  mailClubBonusPoints: number;
  tierExplorateurPoints: number;
  tierEmeritePoints: number;
  rewardsCatalog: ShopLoyaltyRewardCatalogItem[];
}

export interface ShopGoogleAnalyticsSettings {
  measurementId?: string;
  propertyId?: string;
  propertyLabel?: string;
  disableLocalTracking?: boolean;
  updatedAt?: number;
}

export interface ShopFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ShopFaqCategory {
  id: string;
  title: string;
  description?: string;
  items: ShopFaqItem[];
}

export interface ShopFaqSettings {
  enabled: boolean;
  showInMenu: boolean;
  menuLabel?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  categories: ShopFaqCategory[];
  updatedAt?: number;
}

export interface ShopInactiveReminderStep {
  id: string;
  /** Friendly label shown in BV (e.g. "Relance 1", "Relance 2") */
  label?: string;
  /** Whether this step is active in automatic dispatch */
  enabled: boolean;
  /** Number of days without an order before triggering this step (7-730) */
  inactivityDays: number;
  /** Optional promo code included in this step's email */
  promoCode?: string;
  /** Email subject override for this step */
  emailSubject?: string;
  /** Email body override for this step */
  emailBody?: string;
}

export interface ShopInactiveCustomerReminderSettings {
  enabled: boolean;
  /** Number of days without an order before reminding the customer (legacy / step 1 mirror) */
  inactivityDays: number;
  /** Minimum days between two inactivity reminders to the same customer */
  cooldownDays: number;
  /** Maximum inactivity reminders sent per customer without an intervening order */
  maxRemindersPerCycle?: number;
  /** Only target customers subscribed to newsletter (RGPD recommended) */
  requireMarketingOptIn: boolean;
  /** Optional active promo code to include in the reminder email (legacy / step 1 mirror) */
  promoCode?: string;
  /** Configurable multi-step sequence of follow-up emails */
  steps?: ShopInactiveReminderStep[];
  updatedAt?: number;
}

export interface ShopBirthdayEmailSettings {
  enabled: boolean;
  /** Promo code included in the birthday email */
  promoCode?: string;
  /** Optional custom description for {avantage_promo} (auto-derived from promo code when blank) */
  promoDescription?: string;
  /** If true, restrict automatic birthday emails to newsletter subscribers */
  requireMarketingOptIn: boolean;
  updatedAt?: number;
}

export interface ShopProductFormatDef {
  id: string;
  key: string;
  singular: string;
  plural: string;
  skuPrefix?: string;
  sourceProductId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ShopStoreSettings {
  storeName: string;
  currency: string;
  siteTheme?: SiteThemeMode;
  lowStockDefaultThreshold: number;
  freeShippingGlobalThresholdCents?: number;
  orderConfirmationNote?: string;
  sumupStatementDescriptor?: string;
  sumupTestMode?: boolean;
  paypalEnabled?: boolean;
  paypalMode?: 'sandbox' | 'live';
  shippingRules: ShopShippingRule[];
  packagingWeightGrams?: number;
  formatWeights?: Record<string, number>;
  productFormats?: ShopProductFormatDef[];
  mailClubFormula1WeightGrams?: number;
  mailClubFormula2WeightGrams?: number;
  mailClubMonthlyWeights?: Record<string, ShopMailClubMonthlyWeight>;
  mailClubThreeMonthsShippingMultiplier?: 1 | 3;
  promoCodes: ShopPromoCode[];
  flashSales?: ShopFlashSale[];
  customCategories?: string[];
  customSubCategories?: string[];
  subCategoriesMigratedToCollectionsAt?: number;
  companySettings?: ShopCompanySettings;
  legalPages?: Record<ShopLegalPageSlug, ShopLegalPageDoc>;
  newsletterBlock?: ShopNewsletterBlockSettings;
  loyaltySettings?: ShopLoyaltySettings;
  reviewSettings?: ShopReviewAutomationSettings;
  inactiveCustomerReminderSettings?: ShopInactiveCustomerReminderSettings;
  birthdayEmailSettings?: ShopBirthdayEmailSettings;
  googleAnalytics?: ShopGoogleAnalyticsSettings;
  faqSettings?: ShopFaqSettings;
  catalogCopy?: {
    eyebrow?: string;
    heroTitle?: string;
    heroDescription?: string;
    giftCardButtonLabel?: string;
  };
  gamesPageCopy?: {
    eyebrow?: string;
    heroTitle?: string;
    heroSubtitle?: string;
    browseButtonLabel?: string;
    mailClubButtonLabel?: string;
    adventuresTitle?: string;
    adventuresDescription?: string;
    adminTitle?: string;
    adminSubtitle?: string;
  };
  servicePagesCopy?: {
    trackingTitle?: string;
    trackingSubtitle?: string;
    trackingButtonLabel?: string;
    retractionEyebrow?: string;
    retractionTitle?: string;
    retractionSubtitle?: string;
    retractionButtonLabel?: string;
  };
  blogPageCopy?: {
    barTitle?: string;
    featuredEyebrow?: string;
    featuredTitle?: string;
    allArticlesTitle?: string;
    emptyTitle?: string;
    emptySubtitle?: string;
  };
  updatedAt?: number;
}

export interface ShopCartBoxSelection {
  mode: ShopBoxMode;
  itemCount: number;
  totalWeightGrams: number;
  packagingWeightGrams?: number;
  /** Only populated for 'custom' mode — NEVER populated for 'surprise' mode */
  items?: Array<{
    productId: string;
    variantId?: string;
    variantLabel: string;
    illustrationName: string;
    formatLabel: string;
    imageUrl?: string;
    weightGrams?: number;
  }>;
  /** Opaque server token for 'surprise' or validated reservation */
  surpriseToken?: string;
  reservationToken?: string;
  /** Populated for autonomous homepage interactive adventures (no shop product fiche required) */
  standaloneAdventure?: {
    adventureId: string;
    title: string;
    priceCents: number;
    imageUrl?: string;
    packagingWeightGrams?: number;
  };
}

export interface ShopCartItem {
  productId: string;
  variantId?: string;
  cartLineId?: string;
  quantity: number;
  boxSelection?: ShopCartBoxSelection;
}

export interface ShopWishlistItem {
  productId: string;
  variantId?: string;
  addedAt: number;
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
  fullName?: string;
  email: string;
  phone?: string;
  /** Customer birth date in ISO YYYY-MM-DD format for automatic birthday promo emails */
  birthDate?: string;
  shippingAddress?: Omit<ShopCustomerAddress, 'email' | 'customerNote'>;
  billingAddress?: Omit<ShopCustomerAddress, 'email' | 'customerNote'>;
  savedAddresses?: ShopCustomerSavedAddress[];
  newsletterSubscribed: boolean;
  newsletterConsentAt?: number;
  newsletterUnsubscribedAt?: number;
  abandonedCartEmailOptIn?: boolean;
  newsletterOptIn?: boolean;
  adminNotes?: string;
  deletionRequested?: boolean;
  deletionRequestedAt?: number;
  deletionReason?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ShopNewsletterSubscriber {
  id: string;
  email: string;
  firstName?: string;
  status: 'subscribed' | 'unsubscribed';
  source: 'footer' | 'signup' | 'newsletter_page' | 'checkout' | 'admin';
  consentText: string;
  consentedAt: number;
  unsubscribedAt?: number;
  brevoSyncedAt?: number;
  updatedAt: number;
}

export type NewsletterCampaignType =
  | 'news'
  | 'products'
  | 'promo'
  | 'mail_club'
  | 'seasonal';

export type NewsletterVisualTheme = SiteThemeMode;

export interface NewsletterHighlightCard {
  id: string;
  eyebrow?: string;
  title: string;
  body: string;
  linkLabel?: string;
  linkUrl?: string;
}

export interface ShopNewsletterCampaign {
  id: string;
  name: string;
  type: NewsletterCampaignType;
  visualTheme: NewsletterVisualTheme;
  subject: string;
  previewText?: string;
  eyebrow: string;
  headline: string;
  introParagraph: string;
  heroImageUrl?: string;
  heroImageLink?: string;
  heroImageAlt?: string;
  showProductsSection: boolean;
  productsSectionTitle?: string;
  selectedProductIds: string[];
  showPromoSection: boolean;
  promoBadge?: string;
  promoCode?: string;
  promoTitle?: string;
  promoDescription?: string;
  promoExpiryText?: string;
  showHighlightsSection: boolean;
  highlightsTitle?: string;
  highlights: NewsletterHighlightCard[];
  closingNote?: string;
  ctaLabel: string;
  ctaUrl: string;
  senderName?: string;
  senderEmail?: string;
  brevoListIds?: number[];
  status: 'draft' | 'brevo_draft' | 'scheduled' | 'sent';
  brevoCampaignId?: number;
  sentCount?: number;
  lastError?: string;
  scheduledAt?: string;
  sentAt?: number;
  createdAt: number;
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
  paymentProvider?: 'sumup' | 'paypal';
  sumupRefundId?: string;
  paypalRefundId?: string;
  status: 'succeeded' | 'failed' | 'simulated';
  reason: string;
  message?: string;
  cancelledItems?: Array<{
    name: string;
    quantity: number;
    amountCents: number;
  }>;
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
  cartLineId?: string;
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
  cancelledQuantity?: number;
  cancelledReason?: string;
  isCustomizableBox?: boolean;
  boxMode?: ShopBoxMode;
  boxItemCount?: number;
  boxPackagingWeightGrams?: number;
  /** Populated publicly only when boxMode === 'custom'; kept out of customer data for 'surprise' */
  boxItems?: ShopBoxSelectedItem[];
  boxSurpriseSecretId?: string;
  boxSurpriseToken?: string;
  boxReservationToken?: string;
  surpriseToken?: string;
  reservationToken?: string;
  boxWeightGrams?: number;
  /** Internal only (admin/server): sum of individual retail prices inside the box */
  boxInternalValueCents?: number;
}

export interface ShopOrderSecretBoxRecord {
  itemIndex: number;
  boxIndex?: number;
  cartLineId?: string;
  productId: string;
  boxName: string;
  mode: ShopBoxMode;
  items: ShopBoxSelectedItem[];
  internalValueCents: number;
}

export interface ShopOrderSecretRecord {
  orderId: string;
  orderNumber?: string;
  secretBoxes: ShopOrderSecretBoxRecord[];
  createdAt?: number;
  updatedAt?: number;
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
  customerUid?: string;
  isGuest?: boolean;
  paymentProvider: 'sumup' | 'paypal';
  sumupCheckoutId?: string;
  sumupCheckoutReference?: string;
  sumupTransactionId?: string;
  sumupTransactionCode?: string;
  paypalOrderId?: string;
  paypalCaptureId?: string;
  paypalPayerEmail?: string;
  invoiceNumber?: string;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED';
  fulfillmentStatus: ShopOrderStatus;
  shippingCarrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  trackingAnomaly?: boolean;
  trackingAnomalyNote?: string;
  trackingLastCheckedAt?: number;
  trackingLastStatusText?: string;
  shippedAt?: number;
  shippingEmailSentAt?: number;
  deliveredAt?: number;
  deliveryDate?: number;
  adminNotes?: string;
  isTestOrder?: boolean;
  testModeType?: 'sandbox_simulator' | 'sumup_sandbox_api' | 'paypal_sandbox_api';
  cgvAcceptedAt?: number;
  cgvVersion?: number;
  cancellationRequestedAt?: number;
  cancellationReason?: string;
  cancellationMessage?: string;
  cancelledAt?: number;
  refundStatus?: 'none' | 'partial' | 'full';
  refundedCents?: number;
  refunds?: ShopOrderRefundRecord[];
  giftCards?: ShopOrderGiftCard[];
  boxStockDeducted?: boolean;
  createdAt: number;
  updatedAt: number;
  paidAt?: number;
}

export interface ShopOrderGiftCard {
  id: string;
  code: string;
  amountCents: number;
  recipientEmail: string;
  recipientName?: string;
  senderName?: string;
  personalMessage?: string;
  expiresAt: number;
  emailSent?: boolean;
  emailSentAt?: number;
}

export type ShopSubscriptionStatus = 'active' | 'paused' | 'past_due' | 'cancelled';

export interface ShopSubscriptionBillingEvent {
  id: string;
  type: 'initial' | 'renewal' | 'retry' | 'refund';
  status: 'PAID' | 'FAILED';
  amountCents: number;
  paymentProvider?: 'sumup' | 'paypal' | 'cash' | 'gift';
  checkoutId?: string;
  transactionId?: string;
  transactionCode?: string;
  paypalOrderId?: string;
  paypalCaptureId?: string;
  invoiceNumber?: string;
  errorMessage?: string;
  isTest?: boolean;
  at: number;
}

export type ShopSubscriptionPlanType =
  | 'recurring_monthly'
  | 'fixed_1_month'
  | 'fixed_3_months'
  | 'custom_duration';

export type ShopSubscriptionGiftReason =
  | 'off_site_subscriber'
  | 'contest_prize'
  | 'custom';

export interface ShopSubscription {
  id: string;
  subscriptionNumber: string;
  formulaId: string;
  formulaName: string;
  amountCents: number;
  baseAmountCents?: number;
  shippingCents?: number;
  shippingLabel?: string;
  currency: string;
  interval: 'month' | 'one_time';
  planType?: ShopSubscriptionPlanType;
  durationMonths?: number;
  startMonthYear?: string;
  startMonthLabel?: string;
  startIssueNumber?: number;
  endMonthLabel?: string;
  endIssueNumber?: number;
  /** Permanent unique Mail Club edition ID(s) linked to this purchase */
  editionId?: string;
  editionMonthKey?: string;
  editionMonthKeys?: string[];
  status: ShopSubscriptionStatus;
  cancelAtPeriodEnd?: boolean;
  customerEmail: string;
  customerUid?: string;
  customer: ShopCustomerAddress;
  paymentProvider?: 'sumup' | 'paypal' | 'cash' | 'gift';
  isGifted?: boolean;
  giftReason?: ShopSubscriptionGiftReason;
  giftPersonalMessage?: string;
  giftAnnouncementSentAt?: number;
  excludeFromRevenue?: boolean;
  sumupCustomerId?: string;
  sumupPaymentToken?: string;
  sumupCheckoutId?: string;
  paypalOrderId?: string;
  paypalCaptureId?: string;
  paypalPayerEmail?: string;
  paypalSubscriptionId?: string;
  invoiceNumber?: string;
  cardBrand?: string;
  cardLast4?: string;
  isTest?: boolean;
  mandateAcceptedAt: number;
  startedAt: number;
  currentPeriodStartAt: number;
  nextBillingAt: number;
  lastChargedAt?: number;
  pausedAt?: number;
  pauseMonths?: number;
  pausedUntil?: number;
  pendingFormulaId?: string;
  pendingFormulaName?: string;
  pendingAmountCents?: number;
  pendingBaseAmountCents?: number;
  pendingFormulaEffectiveAt?: number;
  pendingFormulaRequestedAt?: number;
  cancelledAt?: number;
  cancelReason?: string;
  continuationEmailSentAt?: number;
  failedAttempts?: number;
  lastError?: string;
  billingHistory: ShopSubscriptionBillingEvent[];
  adminNotes?: string;
  valbrumeBuildingId?: string;
  valbrumeAddress?: string;
  valbrumeAssignedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShopAnalyticsConsent {
  decided: boolean;
  necessary: boolean;
  analytics: boolean;
  marketingCartRecovery: boolean;
  updatedAt: number;
}

export type ShopTrafficSourceBucket =
  | 'newsletter'
  | 'patreon'
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'google'
  | 'search_engine'
  | 'campaign'
  | 'referral'
  | 'direct'
  | 'unknown';

export interface ShopAnalyticsDailyDoc {
  id: string;
  date: string;
  sessions?: number;
  uniqueVisitors?: number;
  newVisitors?: number;
  returningVisitors?: number;
  pageViews?: number;
  engagedSessions?: number;
  bounces?: number;
  totalDurationSeconds?: number;
  sourceCounts?: Record<string, number>;
  deviceCounts?: Record<string, number>;
  osCounts?: Record<string, number>;
  browserCounts?: Record<string, number>;
  entryPages?: Record<string, number>;
  exitPages?: Record<string, number>;
  pageCounts?: Record<string, number>;
  categoryViews?: Record<string, number>;
  productViews?: Record<string, number>;
  productClicks?: Record<string, number>;
  productAddToCarts?: Record<string, number>;
  searchTerms?: Record<string, number>;
  zeroResultSearchTerms?: Record<string, number>;
  funnel?: Record<string, number>;
  updatedAt: number;
}

export interface ShopCartRecord {
  id: string;
  customerEmail?: string;
  customerName?: string;
  customerFirstName?: string;
  customerLastName?: string;
  items: any[];
  subtotalCents: number;
  currency: string;
  createdAt: number;
  updatedAt: number;
  recovered?: boolean;
}

export interface ShopReminderLog {
  id: string;
  cartId?: string;
  orderNumber?: string;
  customerName?: string;
  customerEmail: string;
  templateKey: string;
  status?: string;
  sentAt: number;
  metadata?: Record<string, any>;
}

export interface ShopAutoReminderRule {
  id: string;
  enabled: boolean;
  delayHours: number;
  templateKey: string;
}

export interface ShopCustomerSavedAddress {
  id: string;
  fullName?: string;
  label?: string;
  isDefault?: boolean;
  addressLine1: string;
  addressLine2?: string;
  postalCode: string;
  city: string;
  countryCode: string;
  phone?: string;
}

export interface LoyaltyHistoryEntry {
  id: string;
  type: 'purchase' | 'mailclub' | 'game' | 'bonus' | 'reward_redeemed' | 'manual_adjustment';
  points: number;
  description: string;
  createdAt: number;
}

export interface LoyaltyRewardItem {
  id: string;
  code?: string;
  title: string;
  rewardType?: string;
  description?: string;
  pointsCost: number;
  discountCents?: number;
  isFreeStickers?: boolean;
  isFreeMonth?: boolean;
  expiresAt: number;
  used: boolean;
  createdAt: number;
}

export interface LoyaltyAccount {
  id: string;
  email: string;
  customerName?: string;
  points: number;
  totalPointsEarned: number;
  tier: 'Curieux' | 'Explorateur' | 'Émérite';
  activeRewards?: LoyaltyRewardItem[];
  history?: LoyaltyHistoryEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface ShopProductReview {
  id: string;
  productId: string;
  productName?: string;
  orderId?: string;
  orderNumber?: string;
  customerEmail: string;
  customerName: string;
  rating: number; // 1 to 5
  title?: string;
  comment: string;
  status: 'published' | 'pending' | 'rejected';
  isVerifiedBuyer: boolean;
  replyFromAdmin?: string;
  replyAt?: number;
  scheduledFor?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShopReviewAutomationSettings {
  enabled: boolean;
  delayDays: number; // default: 7 days
  templateKey: string;
  autoPublishVerified: boolean;
  allowPublicReviews: boolean;
}

export type MailClubExclusiveItemKind = 'visual' | 'info' | 'bonus';
export type MailClubExclusiveAudience = 'all' | 'voyageur' | 'resident';

export interface MailClubExclusiveItem {
  id: string;
  kind: MailClubExclusiveItemKind;
  title: string;
  summary?: string;
  description?: string;
  imageUrl?: string;
  linkUrl?: string;
  linkLabel?: string;
  audience: MailClubExclusiveAudience;
  publishedAt?: number;
  scheduledPublishAt?: number;
  notifiedAt?: number;
}

export interface MailClubMonthlyExclusive {
  id: string; // YYYY-MM
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. 'Décembre 2026'
  title: string;
  introText?: string;
  items: MailClubExclusiveItem[];
  published: boolean;
  publishedAt?: number;
  expiresAt: number;
  updatedAt: number;
}

export type MailClubEditionStatus = 'draft' | 'upcoming' | 'current' | 'past';
export type MailClubEditionSeries = 'valbrume' | 'snails_gazette';
export type MailClubFormulaKey = 'voyageur' | 'resident';

export interface MailClubEdition {
  id: string; // permanent unique ID, e.g. ed_valbrume_2027-01
  monthKey: string; // YYYY-MM
  year: number;
  month: number; // 1..12
  series: MailClubEditionSeries;
  themeTitle: string;
  description?: string;
  coverImageUrl?: string;
  galleryUrls?: string[];
  voyageurContents: string[];
  residentExtraContents: string[];
  enrollmentOpenDate?: string; // YYYY-MM-DD
  enrollmentDeadlineDate?: string; // YYYY-MM-DD
  shippingPeriodLabel?: string;
  singleStockVoyageur: number;
  singleStockResident: number;
  singleSoldVoyageur: number;
  singleSoldResident: number;
  allowSinglePurchase: boolean;
  publicVisible: boolean;
  status: MailClubEditionStatus;
  digitalPerksSummary?: string[];
  linkedActivityIds?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface MailClubEditionPublicView extends MailClubEdition {
  effectiveStatus: MailClubEditionStatus;
  remainingStockVoyageur: number;
  remainingStockResident: number;
  availabilityVoyageur: {
    canPurchase: boolean;
    reason: 'ok' | 'sold_out' | 'unavailable' | 'past_edition' | 'future_edition';
    remainingStock: number;
  };
  availabilityResident: {
    canPurchase: boolean;
    reason: 'ok' | 'sold_out' | 'unavailable' | 'past_edition' | 'future_edition';
    remainingStock: number;
  };
}

export type MailClubDigitalPerkType =
  | 'wallpaper_desktop'
  | 'wallpaper_mobile'
  | 'coloring'
  | 'illustration'
  | 'pdf'
  | 'printable_paper'
  | 'creator_letter'
  | 'behind_the_scenes'
  | 'tutorial'
  | 'interactive_game'
  | 'surprise_bonus'
  | 'link'
  | 'custom';

export type MailClubDigitalPerkCategory =
  | 'wallpapers'
  | 'creative_downloads'
  | 'games_activities'
  | 'monthly_investigation'
  | 'rewards'
  | 'behind_the_scenes';

export type MailClubDigitalPerkAudience =
  | 'subscribers_all'
  | 'subscribers_voyageur'
  | 'subscribers_resident'
  | 'buyers_all'
  | 'buyers_voyageur'
  | 'buyers_resident';

export interface MailClubDigitalPerkFile {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: number;
  /** Internal server storage filename — stripped before returning to public/client */
  storageName?: string;
}

export interface MailClubDigitalPerk {
  id: string;
  monthKey: string; // YYYY-MM
  editionId?: string;
  title: string;
  description?: string;
  type: MailClubDigitalPerkType;
  category: MailClubDigitalPerkCategory;
  previewImageUrl?: string;
  files: MailClubDigitalPerkFile[];
  linkUrl?: string;
  linkLabel?: string;
  audience: MailClubDigitalPerkAudience;
  publishedAt?: number;
  expiresAt?: number;
  displayOrder: number;
  status: 'draft' | 'published';
  createdAt: number;
  updatedAt: number;
}

export interface MailClubMemberEditionActivityLink {
  id: string;
  label: string;
  kind: 'post_interaction' | 'stamp' | 'archive';
  shortCode?: string;
  url: string;
  unlocked?: boolean;
  unlockedAt?: number;
  accessTier?: 'voyageur' | 'resident' | 'all';
}

export interface MailClubMemberEditionEntry {
  monthKey: string;
  year: number;
  month: number;
  monthLabel: string;
  editionId?: string;
  themeTitle: string;
  coverImageUrl?: string;
  acquiredFormulas: MailClubFormulaKey[];
  purchaseModes: Array<'recurring' | 'pack_3m' | 'single'>;
  perks: MailClubDigitalPerk[];
  activityLinks: MailClubMemberEditionActivityLink[];
  hasNewPerk: boolean;
}

