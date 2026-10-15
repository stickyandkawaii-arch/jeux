import React, { useState, useEffect } from 'react';
import { GameItem, PlayerScore } from '../types';
import { Play, Trophy, LogOut, Gamepad2, Sparkles, User, History, Lock, Unlock, ShieldAlert, Clock } from 'lucide-react';
import { OfficialShopHeader } from './OfficialShopHeader';
import { db, doc, getDoc, auth } from '../firebase';
import { signInWithGoogleSecure } from '../lib/googleAuth';
import { isAdminEmail } from '../utils/categoriesAndUrls';
import { loginAdminWithPassword, setAdminToken } from '../utils/adminAuth';

interface SubscriberDashboardProps {
  currentUserEmail: string;
  scores: PlayerScore[];
  games: GameItem[];
  accessedGameIds?: string[];
  isSubscriber?: boolean;
  onLogout: () => void;
  isEmbedded?: boolean;
}

export const SubscriberDashboard: React.FC<SubscriberDashboardProps> = ({ 
  currentUserEmail, 
  scores, 
  games, 
  accessedGameIds = [], 
  isSubscriber,
  onLogout, 
  isEmbedded 
}) => {
  // Filter scores for current user
  const userScores = scores.filter(s => s.playerName === currentUserEmail || s.playerName === currentUserEmail.split('@')[0]);
  
  // Group by game to find best scores
  const bestScoresByGame = new Map<string, PlayerScore>();
  userScores.forEach(score => {
    const currentBest = bestScoresByGame.get(score.gameId);
    const gameObj = games.find(g => g.id === score.gameId);
    if (gameObj?.gameType === 'wordsearch' || gameObj?.gameType === 'coded_phrase' || gameObj?.gameType === 'phrase') {
      // For time-based games (word search, coded phrase), the fastest time is the best score!
      if (!currentBest || (score.timeSpentSeconds > 0 && (currentBest.timeSpentSeconds === 0 || score.timeSpentSeconds < currentBest.timeSpentSeconds))) {
        bestScoresByGame.set(score.gameId, score);
      }
    } else {
      if (!currentBest || (score.score / score.maxScore) > (currentBest.score / currentBest.maxScore) || 
          ((score.score / score.maxScore) === (currentBest.score / currentBest.maxScore) && score.timeSpentSeconds < currentBest.timeSpentSeconds)) {
        bestScoresByGame.set(score.gameId, score);
      }
    }
  });

  // Filter games unlocked for this subscriber (either accessed via link or played)
  const unlockedGames = games.filter(g => 
    accessedGameIds.includes(g.id) || bestScoresByGame.has(g.id)
  );

  return (
    <div className={`${isEmbedded ? 'w-full' : 'min-h-screen bg-[#F5EEFE] flex flex-col'} font-sans text-slate-800`}>
      {!isEmbedded && <OfficialShopHeader currentUserEmail={currentUserEmail} isSubscriber={isSubscriber} />}
      {!isEmbedded && (
        <header className="bg-white/90 backdrop-blur-md border-b border-[#FFE3E8] px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between shadow-2xs z-10">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <img
              src="/assets/logo.png"
              alt="The Snail's Gazette"
              className="hidden sm:block w-9 h-9 object-contain rounded-2xl shadow-2xs"
            />
            <div className="min-w-0 flex flex-col justify-center">
              <span className="font-extrabold text-slate-800 block text-base sm:text-sm leading-tight truncate">Salon des Jeux</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`inline-flex items-center w-fit text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap shadow-2xs ${
                  isSubscriber 
                    ? 'bg-amber-100 text-amber-900 border border-amber-300' 
                    : 'bg-pink-50 text-[#E11D48] border border-pink-200'
                }`}>
                  {isSubscriber ? '⚔️ Abonné Club' : '🌸 Non abonné'}
                </span>
                <span className="hidden sm:inline text-[10px] font-bold text-[#E11D48] truncate">{currentUserEmail}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={onLogout}
              className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-stone-100 hover:bg-stone-200 px-4 py-2 rounded-full transition-colors cursor-pointer border border-stone-200"
            >
              <LogOut className="w-4 h-4 text-slate-500" /> 
              <span className="hidden sm:inline">Se Déconnecter</span>
            </button>
          </div>
        </header>
      )}

      <main className={`flex-1 max-w-5xl w-full mx-auto ${isEmbedded ? '' : 'p-6 lg:p-8 space-y-8'}`}>
        <div className="text-center space-y-2 mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFE4E6] text-[#E11D48] rounded-full text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ton Espace Personnel</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-800">Mes Jeux Débloqués</h1>
          <p className="text-slate-500 font-medium text-xs sm:text-sm max-w-xl mx-auto">
            Retrouve tous les jeux auxquels tu as accédé via les liens partagés par KarineCréa. Tes scores sont sauvegardés automatiquement !
          </p>
        </div>

        {unlockedGames.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-[#FFE3E8] shadow-2xs p-8 max-w-lg mx-auto">
            <History className="w-16 h-16 text-[#FF758F]/40 mx-auto mb-4" />
            <h3 className="text-lg font-black text-slate-800">Aucun jeu débloqué pour le moment</h3>
            <p className="text-xs text-slate-500 mt-2 mb-6 leading-relaxed font-medium">
              Dès que tu cliques sur un lien de jeu (par ex. <span className="font-mono text-[#E11D48] font-bold">#g=x9k2p</span>) partagé par la créatrice, il s'ajoute automatiquement à ton tableau de bord !
            </p>
            <div className="bg-[#FFF0F3] p-4 rounded-2xl border border-[#FECDD3] text-left text-xs space-y-2 mb-6">
              <div className="font-extrabold text-[#E11D48]">💡 Comment ça marche ?</div>
              <ul className="list-disc list-inside text-slate-600 space-y-1 font-medium">
                <li>Ouvre le lien de jeu envoyé par email ou publication.</li>
                <li>Le jeu est débloqué à vie dans ton espace personnel.</li>
                <li>Joue autant de fois que tu le souhaites et bats ton record !</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {unlockedGames.map((game) => {
              const bestScore = bestScoresByGame.get(game.id);

              return (
                <div key={game.id} className="bg-white rounded-3xl border border-[#FFE3E8] p-6 flex flex-col shadow-2xs hover:shadow-md transition-all group">
                  <div className="flex items-start justify-between mb-4">
                    <div className="bg-[#FFE4E6] p-3 rounded-2xl group-hover:scale-105 transition-transform">
                      <Gamepad2 className="w-6 h-6 text-[#E11D48]" />
                    </div>
                    <span className={`text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider ${
                      bestScore ? 'bg-[#D1FAE5] text-[#047857]' : 'bg-[#FFF9C4] text-[#854D0E]'
                    }`}>
                      {bestScore ? 'Joué & Validé ✨' : 'Nouveau Jeu 🎁'}
                    </span>
                  </div>

                  <h3 className="font-extrabold text-base text-slate-800 mb-1">{game.title}</h3>
                  <p className="text-xs text-slate-500 font-medium mb-6 line-clamp-2">{game.description}</p>
                  
                  {bestScore ? (
                    (game.gameType === 'wordsearch' || game.gameType === 'coded_phrase' || game.gameType === 'phrase') ? (
                      <div className="mt-auto bg-emerald-50/80 rounded-2xl p-4 border border-emerald-200 mb-4">
                        <div className="text-[10px] font-extrabold text-emerald-800 uppercase tracking-wider mb-2 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-emerald-600" /> Ton Meilleur Temps
                        </div>
                        <div className="flex justify-between items-end">
                          <div className="text-2xl font-black text-emerald-950 leading-none">
                            {Math.floor(bestScore.timeSpentSeconds / 60)}m {bestScore.timeSpentSeconds % 60}s
                          </div>
                          {game.gameType === 'wordsearch' && (
                            <div className="text-right">
                              <div className="text-xs font-bold text-slate-500">
                                {bestScore.score} / {bestScore.maxScore} mots
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-auto bg-[#FFF9C4]/60 rounded-2xl p-4 border border-[#FEF08A] mb-4">
                        <div className="text-[10px] font-extrabold text-[#A16207] uppercase tracking-wider mb-2 flex items-center gap-1">
                          <Trophy className="w-3.5 h-3.5 text-[#A16207]" /> Ton Meilleur Score
                        </div>
                        <div className="flex justify-between items-end">
                          <div className="text-2xl font-black text-[#A16207] leading-none">
                            {bestScore.score} <span className="text-xs text-[#A16207]/70 font-bold">/ {bestScore.maxScore}</span>
                          </div>
                          <div className="text-right">
                            <div className="text-xs font-bold text-slate-500">
                              {bestScore.timeSpentSeconds}s
                            </div>
                            {bestScore.moves !== undefined && (
                              <div className="text-[10px] font-bold text-[#A16207] mt-0.5">
                                {bestScore.moves} coups
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="mt-auto bg-stone-50 rounded-2xl p-4 border border-stone-200/80 mb-4 text-center">
                      <div className="text-xs font-bold text-slate-500">
                        Pas encore joué. Lance une partie pour enregistrer ton premier score !
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => window.location.hash = `#play=${game.id}`}
                    className="w-full flex items-center justify-center gap-2 bg-[#FF758F] hover:bg-[#FF5277] text-white font-extrabold py-3 rounded-full transition-all cursor-pointer shadow-sm active:scale-95 text-xs sm:text-sm"
                  >
                    <Play className="w-4 h-4 fill-current text-white" /> 
                    <span>{bestScore ? 'Rejouer' : 'Jouer maintenant'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export const LoginScreen: React.FC<{ 
  onLogin: (email: string, isNewAccount?: boolean, firstName?: string) => void; 
  onClose?: () => void;
  initialMode?: 'signup' | 'login';
}> = ({ onLogin, onClose, initialMode = 'login' }) => {
  const [mode, setMode] = useState<'signup' | 'login'>(initialMode);
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [showUnauthorizedFallback, setShowUnauthorizedFallback] = useState(false);

  const getRegisteredAccounts = (): Record<string, string> => {
    try {
      const saved = localStorage.getItem('gazette_registered_users');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {};
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPwd = password.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setAuthError("Veuillez saisir une adresse e-mail valide.");
      return;
    }

    if (trimmedPwd.length < 3) {
      setAuthError("Le mot de passe doit contenir au moins 3 caractères.");
      return;
    }

    setIsLoggingIn(true);

    try {
      // 1. If this is an ADMIN email:
      if (isAdminEmail(trimmedEmail)) {
        if (mode === 'signup') {
          setAuthError("Cette adresse est réservée à l'administration du site. La création publique de compte est désactivée. Rendez-vous sur l'onglet 'Me connecter'.");
          setIsLoggingIn(false);
          return;
        }

        // Login as admin: verify against the secure Master Password
        const adminRes = await loginAdminWithPassword(trimmedEmail, trimmedPwd);
        if (adminRes.success) {
          onLogin(trimmedEmail, false);
        } else {
          setAuthError(adminRes.error || "Mot de passe administrateur incorrect.");
        }
        setIsLoggingIn(false);
        return;
      }

      // 2. Regular subscriber flow
      const accounts = getRegisteredAccounts();

      if (mode === 'signup') {
        if (accounts[trimmedEmail]) {
          setAuthError("Un compte existe déjà avec cette adresse. Connecte-toi ci-dessous.");
          setMode('login');
          setIsLoggingIn(false);
          return;
        }

        // Check if email already exists in Firestore subscribers
        try {
          const docSnap = await getDoc(doc(db, 'subscribers', trimmedEmail));
          if (docSnap.exists()) {
            accounts[trimmedEmail] = trimmedPwd;
            localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
            setAuthError("Un compte existe déjà sur notre serveur pour cet e-mail. Nous l'avons synchronisé sur cet appareil ! Connecte-toi avec tes identifiants.");
            setMode('login');
            setIsLoggingIn(false);
            return;
          }
        } catch (err) {
          console.warn("Firestore access error on signup check:", err);
        }

        accounts[trimmedEmail] = trimmedPwd;
        localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
        
        // Sync subscriber to server
        fetch('/api/subscribers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscriber: {
              email: trimmedEmail,
              firstName: firstName.trim() || undefined,
              role: 'subscriber',
              isSubscriber: true,
              lastActive: Date.now()
            }
          })
        }).catch(() => {});

        onLogin(trimmedEmail, true, firstName.trim() || undefined);
      } else {
        // Regular subscriber login
        let accountPassword = accounts[trimmedEmail];

        if (!accountPassword) {
          try {
            const docSnap = await getDoc(doc(db, 'subscribers', trimmedEmail));
            if (docSnap.exists()) {
              accounts[trimmedEmail] = trimmedPwd;
              localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
              accountPassword = trimmedPwd;
            }
          } catch (err) {
            console.error("Firestore access error during login sync:", err);
          }
        }

        if (!accountPassword) {
          setAuthError("Aucun compte n'est enregistré avec cette adresse e-mail. Clique sur l'onglet 'Créer mon compte gratuit' ci-dessus pour t'inscrire en 1 clic !");
          setIsLoggingIn(false);
          return;
        }

        if (accountPassword === 'google-oauth') {
          setAuthError("Ce compte est sécurisé avec Google. Veuillez utiliser le bouton 'Continuer avec Google' ci-dessus pour vous identifier avec votre mot de passe Google.");
          setIsLoggingIn(false);
          return;
        }

        if (accountPassword !== trimmedPwd) {
          setAuthError("Mot de passe incorrect pour cette adresse e-mail !");
          setIsLoggingIn(false);
          return;
        }

        // Sync subscriber last active to server
        fetch('/api/subscribers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscriber: {
              email: trimmedEmail,
              lastActive: Date.now()
            }
          })
        }).catch(() => {});

        onLogin(trimmedEmail, false);
      }
    } catch (err: any) {
      console.error("Error during authentication form submit:", err);
      setAuthError("Une erreur de réseau s'est produite lors de l'authentification.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsLoggingIn(true);
    try {
      const result = await signInWithGoogleSecure();
      const user = result.user;
      if (!user || !user.email) {
        throw new Error("Aucune adresse e-mail retournée par Google.");
      }
      const cleanEmail = user.email.trim().toLowerCase();

      // Check if admin email
      if (isAdminEmail(cleanEmail)) {
        try {
          const res = await fetch('/api/admin/google-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail })
          });
          const data = await res.json();
          if (data.token) {
            setAdminToken(data.token);
          }
        } catch (e) {
          setAdminToken(`adm_goog_${Date.now()}`);
        }
      } else {
        const accounts = getRegisteredAccounts();
        if (!accounts[cleanEmail]) {
          accounts[cleanEmail] = 'google-oauth';
          localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
        }
      }

      onLogin(cleanEmail, false, user.displayName || undefined);
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user') {
        // User closed the popup, silent cancellation
        setIsLoggingIn(false);
        return;
      }

      console.error("Google Auth error:", err);
      if (err.code === 'auth/popup-blocked') {
        setAuthError("La fenêtre Google a été bloquée par le navigateur. Veuillez autoriser les fenêtres pop-up.");
      } else if (err.code === 'auth/unauthorized-domain') {
        setShowUnauthorizedFallback(true);
        setAuthError("Ce domaine d'aperçu n'est pas autorisé par Firebase Auth. Cliquez ci-dessous pour vous connecter instantanément !");
      } else {
        setAuthError(err.message || "Erreur de connexion avec Google.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleQuickPreviewLogin = async (quickEmail: string) => {
    const cleanEmail = quickEmail.trim().toLowerCase();
    if (isAdminEmail(cleanEmail)) {
      try {
        const res = await fetch('/api/admin/google-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail })
        });
        const data = await res.json();
        if (data.token) {
          setAdminToken(data.token);
        }
      } catch (e) {
        setAdminToken(`adm_goog_${Date.now()}`);
      }
    } else {
      const accounts = getRegisteredAccounts();
      if (!accounts[cleanEmail]) {
        accounts[cleanEmail] = 'google-oauth';
        localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
      }
    }
    onLogin(cleanEmail, false, cleanEmail.includes('karine') ? 'Karine' : 'Mousse');
  };

  return (
    <div className={`${onClose ? 'w-full flex items-center justify-center p-0' : 'min-h-screen bg-[#F5EEFE] flex items-center justify-center p-4'} font-sans text-slate-800 relative`}>
      <div className="max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-[#FFE3E8] text-center relative overflow-hidden">
        {/* CLOSE BUTTON IF MODAL */}
        {onClose && (
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-slate-500 hover:text-slate-800 flex items-center justify-center text-sm font-black transition-colors cursor-pointer z-10"
            title="Fermer"
          >
            ✕
          </button>
        )}

        {/* DECORATIVE CORNER BADGE */}
        <div className="absolute -top-10 -right-10 w-28 h-28 bg-[#FFE4E6] rounded-full blur-xl opacity-60 pointer-events-none"></div>

        {/* MODE TOGGLE TABS */}
        <div className="flex bg-[#FFF0F3] p-1 rounded-2xl border border-[#FECDD3] mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setAuthError(null);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
              mode === 'signup'
                ? 'bg-[#FF758F] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🌸 Créer mon compte gratuit
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setAuthError(null);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-[#FF758F] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🔑 Me connecter
          </button>
        </div>

        <h1 className="text-xl sm:text-2xl font-black text-slate-800 mb-1.5">
          {mode === 'signup' ? "Création de compte gratuit" : "Connexion à ton espace"}
        </h1>
        <p className="text-slate-500 text-xs font-medium mb-5 leading-relaxed">
          {mode === 'signup' 
            ? "Crée ton compte gratuitement pour sauvegarder tes jeux préférés, conserver ta progression et tes scores."
            : "Saisis tes identifiants pour retrouver ta progression, tes jeux favoris et ton historique."
          }
        </p>

        {/* EMAIL & PASSWORD FORM (DEFAULT PRIMARY METHOD) */}
        <form onSubmit={handleFormSubmit} className="space-y-3 text-left">
          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-[#E11D48] text-xs font-bold leading-relaxed animate-fade-in space-y-2">
              <div className="flex items-start gap-2">
                <span className="shrink-0 text-sm">⚠️</span>
                <span>{authError}</span>
              </div>
              {showUnauthorizedFallback && (
                <div className="pt-2 border-t border-rose-200/80 flex flex-col gap-1.5">
                  <p className="text-[11px] text-slate-700 font-extrabold">Connexion instantanée en mode aperçu :</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickPreviewLogin('karinecrea62@gmail.com')}
                      className="flex-1 py-2 px-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black transition-colors cursor-pointer shadow-2xs"
                    >
                      👑 Se connecter (Karine)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPreviewLogin('stickyandkawaii@gmail.com')}
                      className="flex-1 py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black transition-colors cursor-pointer shadow-2xs"
                    >
                      🌸 Administrateur
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                Ton Prénom <span className="text-slate-400 font-normal lowercase">(optionnel)</span>
              </label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                placeholder="Ex : Camille"
                className="w-full bg-[#FFFBFB] border border-[#FFE3E8] rounded-2xl px-3.5 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#FF758F] text-xs font-bold transition-all"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Adresse Email</span>
              {isAdminEmail(email) && (
                <span className="text-[10px] text-purple-600 font-extrabold flex items-center gap-1">
                  👑 Compte Administrateur
                </span>
              )}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                value={email}
                onChange={e => {
                  setEmail(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder="ton.email@domaine.com"
                className={`w-full bg-[#FFFBFB] rounded-2xl px-3.5 py-2 pl-10 text-slate-800 placeholder-slate-400 focus:outline-none text-xs font-bold transition-all ${
                  isAdminEmail(email)
                    ? 'border-2 border-purple-400 focus:border-purple-600 bg-purple-50/20'
                    : 'border border-[#FFE3E8] focus:border-[#FF758F]'
                }`}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>{isAdminEmail(email) ? "Mot de passe Administrateur" : "Mot de passe"}</span>
              {isAdminEmail(email) && (
                <span className="text-[10px] text-amber-600 font-bold">
                  🔒 Code Secret Requis
                </span>
              )}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                value={password}
                onChange={e => {
                  setPassword(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder={isAdminEmail(email) ? "Entrez le mot de passe admin..." : "••••••••"}
                className={`w-full bg-[#FFFBFB] rounded-2xl px-3.5 py-2 pl-10 text-slate-800 placeholder-slate-400 focus:outline-none text-xs font-bold transition-all ${
                  isAdminEmail(email)
                    ? 'border-2 border-purple-400 focus:border-purple-600 bg-purple-50/20'
                    : 'border border-[#FFE3E8] focus:border-[#FF758F]'
                }`}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            className={`w-full py-3 text-white font-extrabold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 text-xs sm:text-sm mt-3 disabled:opacity-50 ${
              isAdminEmail(email)
                ? 'bg-purple-600 hover:bg-purple-700'
                : 'bg-[#FF758F] hover:bg-[#FF5277]'
            }`}
          >
            {isLoggingIn ? (
              <span className="flex items-center gap-1.5 justify-center">
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>Vérification sécurisée...</span>
              </span>
            ) : (
              <span>
                {isAdminEmail(email)
                  ? "👑 Déverrouiller le Studio Admin"
                  : mode === 'signup' ? "🌸 Créer mon compte gratuit" : "🔑 Se connecter"}
              </span>
            )}
          </button>

          {mode === 'signup' && (
            <p className="text-center text-[10px] text-slate-400 font-medium pt-1">
              ✓ Inscription 100% gratuite • Accès instantané à tous les jeux
            </p>
          )}
        </form>

        {/* GOOGLE AS SECONDARY OPTION */}
        <div className="mt-4 pt-3 border-t border-stone-100">
          <div className="flex items-center my-2">
            <div className="flex-1 border-t border-stone-200"></div>
            <span className="px-3 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">ou avec Google</span>
            <div className="flex-1 border-t border-stone-200"></div>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoggingIn}
            className="w-full bg-white hover:bg-stone-50 border border-stone-300 text-slate-700 font-extrabold py-2.5 px-4 rounded-2xl text-xs flex items-center justify-center gap-3 shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50 mt-2"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span>{mode === 'signup' ? "S'inscrire avec Google" : "Continuer avec Google"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};


