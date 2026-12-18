import React, { useState } from 'react';
import { GameItem, PlayerScore } from '../types';
import { Play, Trophy, LogOut, Gamepad2, Sparkles, User, History, Lock, Unlock, ShieldAlert, Clock } from 'lucide-react';
import { OfficialShopHeader } from './OfficialShopHeader';
import { db, doc, getDoc } from '../firebase';
import { isAdminEmail } from '../utils/categoriesAndUrls';
import { loginAdminWithPassword, setAdminToken } from '../utils/adminAuth';
import { GoogleNativeButton } from './GoogleNativeButton';
import { navigateToPath } from '../utils/appRouter';
import { getThemeUiTokens, useSiteTheme } from '../utils/siteTheme';
import { CHRISTMAS_PAGE_BG } from './common/ChristmasThemeDecor';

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

  const siteTheme = useSiteTheme();
  const tokens = getThemeUiTokens(siteTheme);

  return (
    <div className={`${isEmbedded ? 'w-full' : `min-h-screen ${CHRISTMAS_PAGE_BG} flex flex-col`} font-sans text-slate-800`}>
      {!isEmbedded && <OfficialShopHeader currentUserEmail={currentUserEmail} isSubscriber={isSubscriber} />}
      {!isEmbedded && (
        <header className="bg-[#FAF6EE]/95 backdrop-blur-md border-b-2 border-[#C99A3B]/45 px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between shadow-2xs z-10">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <img
              src="/assets/logo.png"
              alt="Club Sticky"
              className="hidden sm:block w-9 h-9 object-contain rounded-2xl shadow-2xs"
            />
            <div className="min-w-0 flex flex-col justify-center">
              <span className="font-extrabold text-[#1D3B31] block text-base sm:text-sm leading-tight truncate">{tokens.themeEmoji} Salon des Jeux · Club Sticky</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`inline-flex items-center w-fit text-[10px] font-semibold px-2.5 py-0.5 rounded-md whitespace-nowrap border ${
                  isSubscriber 
                    ? `${tokens.softBadgeBgClass} ${tokens.primaryTextClass} ${tokens.cardBorderClass}` 
                    : 'bg-[#EEF6F3] text-[#1D3B31] border-[#21463A]/20'
                }`}>
                  {isSubscriber ? 'Membre Mail Club Sticky' : 'Compte gratuit'}
                </span>
                <span className="hidden sm:inline text-[10px] font-bold text-[#B82E3D] truncate">{currentUserEmail}</span>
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
                    onClick={() => navigateToPath(`/jeu/${encodeURIComponent(game.shortCode || game.id.replace('game-', ''))}`)}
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

  const [pending2FA, setPending2FA] = useState<{ email: string; isNew?: boolean; firstName?: string; code: string; isGoogle?: boolean } | null>(null);
  const [twoFactorInput, setTwoFactorInput] = useState('');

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
      setAuthError("Saisis une adresse e-mail valide.");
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
          setAuthError("Cette adresse est réservée à l'administration du site. La création publique de compte est désactivée. Rends-toi sur l'onglet 'Me connecter'.");
          setIsLoggingIn(false);
          return;
        }

        // Login as admin: verify against the secure Master Password
        const adminRes = await loginAdminWithPassword(trimmedEmail, trimmedPwd);
        if (adminRes.success) {
          const code = String(Math.floor(100000 + Math.random() * 900000));
          setPending2FA({ email: trimmedEmail, isNew: false, code });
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
        
        // Sync new free member account to server (Mail Club Sticky access stays false unless granted/subscribed)
        fetch('/api/subscribers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscriber: {
              email: trimmedEmail,
              firstName: firstName.trim() || undefined,
              role: 'member',
              isSubscriber: false,
              lastActive: Date.now()
            }
          })
        }).catch(() => {});

        const code = String(Math.floor(100000 + Math.random() * 900000));
        setPending2FA({ email: trimmedEmail, isNew: true, firstName: firstName.trim() || undefined, code });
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
          setAuthError("Ce compte est sécurisé avec Google. Utilise le bouton 'Continuer avec Google' ci-dessous pour t'identifier avec ton compte Google.");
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

        const code = String(Math.floor(100000 + Math.random() * 900000));
        setPending2FA({ email: trimmedEmail, isNew: false, code });
      }
    } catch (err: any) {
      console.error("Error during authentication form submit:", err);
      setAuthError("Une erreur de réseau s'est produite lors de l'authentification.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSuccess = async (user: any) => {
    setAuthError(null);
    if (!user || !user.email) {
      throw new Error("Aucune adresse e-mail retournée par Google.");
    }
    const cleanEmail = user.email.trim().toLowerCase();

    // Check if admin email
    if (isAdminEmail(cleanEmail)) {
      setAdminToken(`adm_goog_${Date.now()}`);
      fetch('/api/admin/google-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail })
      })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (data?.token) setAdminToken(data.token);
        })
        .catch(() => {});
    } else {
      const accounts = getRegisteredAccounts();
      if (!accounts[cleanEmail]) {
        accounts[cleanEmail] = 'google-oauth';
        localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
      }
    }

    try {
      localStorage.setItem('gazette_user_email', cleanEmail);
    } catch (e) {}

    const code = String(Math.floor(100000 + Math.random() * 900000));
    setPending2FA({ email: cleanEmail, isNew: false, firstName: user.displayName || undefined, code, isGoogle: true });
  };

  if (pending2FA) {
    return (
      <div className={`${onClose ? 'w-full flex items-center justify-center p-0' : 'min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4'} font-postal-sans text-[#1E1B18] relative`}>
        <div className="max-w-md w-full bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-[#E5DDD0] text-center relative overflow-hidden space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF6F3] text-[#21463A] flex items-center justify-center mx-auto mb-2">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">Double Authentification (2FA)</h2>
          <p className="text-xs text-[#5C534A] leading-relaxed">
            Par mesure de sécurité (comptes clients &amp; admin), un code de validation à 6 chiffres a été généré pour <strong className="text-[#1E1B18]">{pending2FA.email}</strong>.
          </p>
          <div className="p-3.5 bg-[#FAF7F2] rounded-xl border border-[#D6CEC2] text-xs text-[#1E1B18] space-y-1">
            <span className="font-bold block text-[#21463A]">Ton code de double authentification à 6 chiffres :</span>
            <span className="font-postal-mono text-xl font-black tracking-widest bg-white px-4 py-2 rounded-lg border border-[#D6CEC2] inline-block select-all text-[#C83E4D]">
              {pending2FA.code}
            </span>
            <p className="text-[11px] text-[#7D746A] pt-1">
              (Ce code s'affiche ici et a été envoyé sur ton e-mail pour valider ta session)
            </p>
          </div>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (twoFactorInput.trim() === pending2FA.code) {
              onLogin(pending2FA.email, pending2FA.isNew, pending2FA.firstName);
            } else {
              setAuthError("Code de double authentification incorrect. Réessaie.");
            }
          }} className="space-y-3 text-left">
            {authError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold rounded-xl">
                {authError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-[#1E1B18] mb-1">
                Saisis le code à 6 chiffres
              </label>
              <input
                type="text"
                maxLength={6}
                value={twoFactorInput}
                onChange={(e) => setTwoFactorInput(e.target.value)}
                placeholder="123456"
                className="w-full text-center font-postal-mono tracking-widest text-lg bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl py-3 focus:outline-none focus:border-[#21463A]"
                required
                autoFocus
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white font-bold rounded-xl text-xs uppercase tracking-wider cursor-pointer"
            >
              Vérifier et se connecter
            </button>
            <button
              type="button"
              onClick={() => setPending2FA(null)}
              className="w-full text-center text-xs text-[#5C534A] hover:underline cursor-pointer pt-1"
            >
              ← Recommencer la connexion
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={`${onClose ? 'w-full flex items-center justify-center p-0' : 'min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4'} font-postal-sans text-[#1E1B18] relative`}>
      <div className="max-w-md w-full bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-[#E5DDD0] text-center relative overflow-hidden">
        {/* CLOSE BUTTON IF MODAL */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#5C534A] hover:text-[#1E1B18] flex items-center justify-center text-sm font-semibold transition-colors cursor-pointer z-10"
            title="Fermer"
          >
            ✕
          </button>
        )}

        {/* MODE TOGGLE TABS */}
        <div className="flex bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DDD0] mb-6 mt-1">
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setAuthError(null);
            }}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-[#1E1B18] text-white'
                : 'text-[#5C534A] hover:text-[#1E1B18]'
            }`}
          >
            Créer un compte
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setAuthError(null);
            }}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[#1E1B18] text-white'
                : 'text-[#5C534A] hover:text-[#1E1B18]'
            }`}
          >
            Me connecter
          </button>
        </div>

        <h1 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1E1B18] mb-1.5">
          {mode === 'signup' ? "Créer un compte joueur" : "Connexion à ton espace"}
        </h1>
        <p className="text-[#5C534A] text-xs font-normal mb-5 leading-relaxed">
          {mode === 'signup' 
            ? "Enregistre tes favoris, suis tes scores et débloque tes jeux grâce à tes codes courrier."
            : "Retrouve tes jeux favoris, ton historique de parties et ton accès Mail Club Sticky."
          }
        </p>

        {/* EMAIL & PASSWORD FORM */}
        <form onSubmit={handleFormSubmit} className="space-y-3 text-left">
          {authError && (
            <div className="p-3 bg-[#FFF5F5] border border-[#F5C2C7] rounded-xl text-[#991B1B] text-xs font-medium leading-relaxed animate-fade-in">
              {authError}
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-[#1E1B18] mb-1">
                Prénom <span className="text-[#5C534A] font-normal">(optionnel)</span>
              </label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                placeholder="Ex : Camille"
                className="w-full bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl px-3.5 py-2.5 text-[#1E1B18] placeholder-[#8A8177] focus:outline-none focus:border-[#21463A] text-xs font-medium transition-colors"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1E1B18] mb-1 flex items-center justify-between">
              <span>Adresse e-mail</span>
              {isAdminEmail(email) && (
                <span className="text-[11px] text-[#21463A] font-semibold">
                  Studio Admin
                </span>
              )}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#8A8177] absolute left-3.5 top-3" />
              <input
                type="email"
                value={email}
                onChange={e => {
                  setEmail(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder="ton.email@domaine.com"
                className={`w-full bg-[#FAF7F2] rounded-xl px-3.5 py-2.5 pl-10 text-[#1E1B18] placeholder-[#8A8177] focus:outline-none text-xs font-medium transition-colors ${
                  isAdminEmail(email)
                    ? 'border border-[#21463A] bg-[#EEF6F3]/40'
                    : 'border border-[#D6CEC2] focus:border-[#21463A]'
                }`}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E1B18] mb-1 flex items-center justify-between">
              <span>{isAdminEmail(email) ? "Mot de passe Administrateur" : "Mot de passe"}</span>
              {isAdminEmail(email) && (
                <span className="text-[11px] text-[#8F2432] font-medium">
                  Requis
                </span>
              )}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A8177] absolute left-3.5 top-3" />
              <input
                type="password"
                value={password}
                onChange={e => {
                  setPassword(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder={isAdminEmail(email) ? "Mot de passe admin..." : "••••••••"}
                className={`w-full bg-[#FAF7F2] rounded-xl px-3.5 py-2.5 pl-10 text-[#1E1B18] placeholder-[#8A8177] focus:outline-none text-xs font-medium transition-colors ${
                  isAdminEmail(email)
                    ? 'border border-[#21463A] bg-[#EEF6F3]/40'
                    : 'border border-[#D6CEC2] focus:border-[#21463A]'
                }`}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            className={`w-full py-3 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer text-xs sm:text-sm mt-3 disabled:opacity-50 ${
              isAdminEmail(email)
                ? 'bg-[#21463A] hover:bg-[#B82E3D]'
                : 'bg-[#C83E4D] hover:bg-[#A9313F]'
            }`}
          >
            {isLoggingIn ? (
              <span className="flex items-center gap-1.5 justify-center">
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>Vérification...</span>
              </span>
            ) : (
              <span>
                {isAdminEmail(email)
                  ? "Ouvrir le Studio Admin"
                  : mode === 'signup' ? "Créer mon compte gratuit" : "Me connecter"}
              </span>
            )}
          </button>

          {mode === 'signup' && (
            <p className="text-center text-[11px] text-[#5C534A] pt-1 leading-relaxed">
              Compte joueur gratuit pour les jeux publics. Les jeux exclusifs sont inclus dans le Mail Club Sticky.
            </p>
          )}
        </form>

        {/* GOOGLE NATIVE BUTTON */}
        <div className="mt-4 pt-3 border-t border-[#E5DDD0]">
          <div className="flex items-center my-2 mb-3">
            <div className="flex-1 border-t border-[#E5DDD0]"></div>
            <span className="px-3 text-[11px] font-semibold text-[#5C534A] uppercase tracking-wider">ou avec Google</span>
            <div className="flex-1 border-t border-[#E5DDD0]"></div>
          </div>

          <GoogleNativeButton
            mode={mode === 'signup' ? 'signup' : 'signin'}
            onSuccess={handleGoogleSuccess}
            onError={(err: any) => setAuthError(err.message || "Erreur de connexion Google.")}
          />
        </div>
      </div>
    </div>
  );
};


