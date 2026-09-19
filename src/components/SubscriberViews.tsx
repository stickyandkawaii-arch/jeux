import React, { useState, useEffect } from 'react';
import { GameItem, PlayerScore } from '../types';
import { Play, Trophy, LogOut, Gamepad2, Sparkles, User, History, Lock, Unlock } from 'lucide-react';
import { OfficialShopHeader } from './OfficialShopHeader';
import { db, doc, getDoc } from '../firebase';

interface SubscriberDashboardProps {
  currentUserEmail: string;
  scores: PlayerScore[];
  games: GameItem[];
  accessedGameIds?: string[];
  onLogout: () => void;
  isEmbedded?: boolean;
}

export const SubscriberDashboard: React.FC<SubscriberDashboardProps> = ({ 
  currentUserEmail, 
  scores, 
  games, 
  accessedGameIds = [], 
  onLogout, 
  isEmbedded 
}) => {
  // Filter scores for current user
  const userScores = scores.filter(s => s.playerName === currentUserEmail || s.playerName === currentUserEmail.split('@')[0]);
  
  // Group by game to find best scores
  const bestScoresByGame = new Map<string, PlayerScore>();
  userScores.forEach(score => {
    const currentBest = bestScoresByGame.get(score.gameId);
    if (!currentBest || (score.score / score.maxScore) > (currentBest.score / currentBest.maxScore) || 
        ((score.score / score.maxScore) === (currentBest.score / currentBest.maxScore) && score.timeSpentSeconds < currentBest.timeSpentSeconds)) {
      bestScoresByGame.set(score.gameId, score);
    }
  });

  // Filter games unlocked for this subscriber (either accessed via link or played)
  const unlockedGames = games.filter(g => 
    accessedGameIds.includes(g.id) || bestScoresByGame.has(g.id)
  );

  return (
    <div className={`${isEmbedded ? 'w-full' : 'min-h-screen bg-[#F5EEFE] flex flex-col'} font-sans text-slate-800`}>
      {!isEmbedded && <OfficialShopHeader />}
      {!isEmbedded && (
        <header className="bg-white/90 backdrop-blur-md border-b border-[#FFE3E8] px-6 py-3 flex items-center justify-between shadow-2xs z-10">
          <div className="flex items-center gap-3">
            <img
              src="/assets/logo.png"
              alt="The Snail's Gazette"
              className="w-9 h-9 object-contain rounded-2xl shadow-2xs"
            />
            <div>
              <span className="font-extrabold text-slate-800 block text-sm leading-tight">Espace Abonné Sticky & Kawaii</span>
              <span className="text-[10px] font-bold text-[#E11D48] uppercase tracking-widest">{currentUserEmail}</span>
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
            <span>Votre Espace Personnel</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-800">Mes Jeux Débloqués</h1>
          <p className="text-slate-500 font-medium text-xs sm:text-sm max-w-xl mx-auto">
            Retrouvez tous les jeux auxquels vous avez accédé via les liens partagés par KarineCréa. Vos scores sont sauvegardés automatiquement !
          </p>
        </div>

        {unlockedGames.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-[#FFE3E8] shadow-2xs p-8 max-w-lg mx-auto">
            <History className="w-16 h-16 text-[#FF758F]/40 mx-auto mb-4" />
            <h3 className="text-lg font-black text-slate-800">Aucun jeu débloqué pour le moment</h3>
            <p className="text-xs text-slate-500 mt-2 mb-6 leading-relaxed font-medium">
              Dès que vous cliquez sur un lien de jeu (par ex. <span className="font-mono text-[#E11D48] font-bold">#g=x9k2p</span>) partagé par la créatrice, il s'ajoute automatiquement à votre tableau de bord !
            </p>
            <div className="bg-[#FFF0F3] p-4 rounded-2xl border border-[#FECDD3] text-left text-xs space-y-2 mb-6">
              <div className="font-extrabold text-[#E11D48]">💡 Comment ça marche ?</div>
              <ul className="list-disc list-inside text-slate-600 space-y-1 font-medium">
                <li>Ouvrez le lien de jeu envoyé par email ou publication.</li>
                <li>Le jeu est débloqué à vie dans votre espace personnel.</li>
                <li>Jouez autant de fois que vous le souhaitez et battez votre record !</li>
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
                    <div className="mt-auto bg-[#FFF9C4]/60 rounded-2xl p-4 border border-[#FEF08A] mb-4">
                      <div className="text-[10px] font-extrabold text-[#A16207] uppercase tracking-wider mb-2 flex items-center gap-1">
                        <Trophy className="w-3.5 h-3.5 text-[#A16207]" /> Votre Meilleur Score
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
                  ) : (
                    <div className="mt-auto bg-stone-50 rounded-2xl p-4 border border-stone-200/80 mb-4 text-center">
                      <div className="text-xs font-bold text-slate-500">
                        Pas encore joué. Lancez une partie pour enregistrer votre premier score !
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
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmailInput, setGoogleEmailInput] = useState('');
  const [googleFirstName, setGoogleFirstName] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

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
      const accounts = getRegisteredAccounts();

      if (mode === 'signup') {
        // First check if email is already in local accounts
        if (accounts[trimmedEmail]) {
          setAuthError("Un compte existe déjà avec cette adresse. Veuillez vous connecter.");
          setMode('login');
          setIsLoggingIn(false);
          return;
        }

        // Check if email already exists in Firestore subscribers
        try {
          const docSnap = await getDoc(doc(db, 'subscribers', trimmedEmail));
          if (docSnap.exists()) {
            // Import existing cloud account into local accounts to heal state
            accounts[trimmedEmail] = trimmedPwd;
            localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
            setAuthError("Un compte existe déjà sur notre serveur pour cet e-mail. Nous l'avons synchronisé sur cet appareil ! Veuillez vous connecter avec vos identifiants.");
            setMode('login');
            setIsLoggingIn(false);
            return;
          }
        } catch (err) {
          console.warn("Firestore access error on signup check:", err);
        }

        accounts[trimmedEmail] = trimmedPwd;
        localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
        onLogin(trimmedEmail, true, firstName.trim() || undefined);
      } else {
        // Login mode
        let accountPassword = accounts[trimmedEmail];

        // If the account is not found in the local device's localStorage,
        // let's check if they are registered in our Firestore subscribers collection!
        if (!accountPassword) {
          try {
            const docSnap = await getDoc(doc(db, 'subscribers', trimmedEmail));
            if (docSnap.exists()) {
              // Excellent! They exist on the cloud. Since we don't store passwords on the server (client-local security key),
              // we can automatically import them and save the password they just entered as their local password on this device!
              accounts[trimmedEmail] = trimmedPwd;
              localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
              accountPassword = trimmedPwd;
              console.log(`Frictionless sync of existing subscriber from Firestore: ${trimmedEmail}`);
            }
          } catch (err) {
            console.error("Firestore access error during login sync:", err);
          }
        }

        if (!accountPassword) {
          // If not found in login mode anywhere, prompt to register
          setAuthError("Aucun compte n'est enregistré avec cette adresse e-mail. Cliquez sur l'onglet 'Créer mon compte gratuit' ci-dessus pour vous inscrire en 1 clic !");
          setIsLoggingIn(false);
          return;
        }

        if (accountPassword !== 'google-oauth' && accountPassword !== trimmedPwd) {
          setAuthError("Mot de passe incorrect pour cette adresse e-mail !");
          setIsLoggingIn(false);
          return;
        }

        onLogin(trimmedEmail, false);
      }
    } catch (err: any) {
      console.error("Error during authentication form submit:", err);
      setAuthError("Une erreur de réseau s'est produite lors de l'authentification.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSelect = async (selectedEmail: string, selectedFirstName?: string) => {
    setShowGoogleModal(false);
    const accounts = getRegisteredAccounts();
    const cleanEmail = selectedEmail.trim().toLowerCase();
    
    setIsLoggingIn(true);
    try {
      // Check if they already exist locally or in cloud
      let alreadyExists = !!accounts[cleanEmail];
      if (!alreadyExists) {
        try {
          const docSnap = await getDoc(doc(db, 'subscribers', cleanEmail));
          if (docSnap.exists()) {
            alreadyExists = true;
          }
        } catch (e) {
          console.warn("Firestore check on google login error:", e);
        }
      }

      if (!alreadyExists) {
        // Auto-register with Google
        accounts[cleanEmail] = 'google-oauth';
        localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
        onLogin(cleanEmail, true, selectedFirstName || undefined);
      } else {
        if (!accounts[cleanEmail]) {
          accounts[cleanEmail] = 'google-oauth';
          localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
        }
        onLogin(cleanEmail, false);
      }
    } catch (e) {
      console.error("Google selection error:", e);
    } finally {
      setIsLoggingIn(false);
    }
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
          {mode === 'signup' ? "Création de compte gratuit" : "Connexion à votre espace"}
        </h1>
        <p className="text-slate-500 text-xs font-medium mb-5 leading-relaxed">
          {mode === 'signup' 
            ? "Créez votre compte gratuitement pour sauvegarder vos jeux préférés, conserver votre progression et vos scores."
            : "Saisissez vos identifiants pour retrouver votre progression, vos jeux favoris et votre historique."
          }
        </p>

        {/* GOOGLE ONE-CLICK SIGN IN BUTTON */}
        <div className="space-y-3 mb-5">
          <button
            type="button"
            onClick={() => setShowGoogleModal(true)}
            className="w-full bg-white hover:bg-stone-50 border border-stone-300 text-slate-700 font-extrabold py-2.5 px-4 rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-3 shadow-2xs transition-all active:scale-95 cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span>{mode === 'signup' ? "S'inscrire avec Google" : "Continuer avec Google"}</span>
          </button>

          <div className="flex items-center my-3">
            <div className="flex-1 border-t border-stone-200"></div>
            <span className="px-3 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">ou par email</span>
            <div className="flex-1 border-t border-stone-200"></div>
          </div>
        </div>
        
        {/* EMAIL & PASSWORD FORM */}
        <form onSubmit={handleFormSubmit} className="space-y-3 text-left">
          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-[#E11D48] text-xs font-bold leading-relaxed animate-fade-in flex items-start gap-2">
              <span className="shrink-0 text-sm">⚠️</span>
              <span>{authError}</span>
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                Votre Prénom <span className="text-slate-400 font-normal lowercase">(optionnel)</span>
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
            <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
              Adresse Email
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
                placeholder="votre.email@domaine.com"
                className="w-full bg-[#FFFBFB] border border-[#FFE3E8] rounded-2xl px-3.5 py-2 pl-10 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#FF758F] text-xs font-bold transition-all"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
              Mot de passe
            </label>
            <input
              type="password"
              value={password}
              onChange={e => {
                setPassword(e.target.value);
                if (authError) setAuthError(null);
              }}
              placeholder="••••••••"
              className="w-full bg-[#FFFBFB] border border-[#FFE3E8] rounded-2xl px-3.5 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#FF758F] text-xs font-bold transition-all"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            className="w-full py-3 bg-[#FF758F] hover:bg-[#FF5277] disabled:opacity-50 text-white font-extrabold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 text-xs sm:text-sm mt-3"
          >
            {isLoggingIn ? (
              <span className="flex items-center gap-1.5 justify-center">
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>Vérification...</span>
              </span>
            ) : (
              <span>{mode === 'signup' ? "Créer mon compte gratuit" : "Se connecter"}</span>
            )}
          </button>

          {mode === 'signup' && (
            <p className="text-center text-[10px] text-slate-400 font-medium pt-1">
              ✓ Inscription 100% gratuite • Accès instantané à tous les jeux publics
            </p>
          )}
        </form>
      </div>

      {/* GOOGLE AUTH MODAL */}
      {showGoogleModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-stone-200 text-center space-y-4 relative">
            <button
              onClick={() => {
                setShowGoogleModal(false);
                setGoogleEmailInput('');
                setGoogleFirstName('');
              }}
              className="absolute top-4 right-4 w-7 h-7 bg-stone-100 hover:bg-stone-200 text-slate-600 rounded-full font-bold flex items-center justify-center cursor-pointer transition-colors text-xs"
            >
              ✕
            </button>

            <div className="w-14 h-14 bg-white rounded-2xl border border-stone-200 flex items-center justify-center mx-auto shadow-2xs">
              <svg className="w-8 h-8" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
            </div>

            <div>
              <h3 className="font-black text-slate-800 text-base sm:text-lg">
                {mode === 'signup' ? "Inscription avec Google" : "Connexion avec Google"}
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-1">
                Entrez votre adresse Google (Gmail) pour accéder instantanément à vos jeux :
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (googleEmailInput.trim() && googleEmailInput.includes('@')) {
                  handleGoogleSelect(googleEmailInput.trim(), googleFirstName.trim());
                }
              }}
              className="space-y-3 pt-2 text-left"
            >
              {mode === 'signup' && (
                <div>
                  <label className="text-[11px] font-black text-slate-600 uppercase tracking-wider block mb-1">
                    Votre prénom <span className="text-slate-400 font-normal lowercase">(optionnel)</span>
                  </label>
                  <input
                    type="text"
                    value={googleFirstName}
                    onChange={e => setGoogleFirstName(e.target.value)}
                    placeholder="Ex : Camille"
                    className="w-full bg-[#FFFBFB] border border-stone-300 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#4285F4] shadow-2xs"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-black text-slate-600 uppercase tracking-wider block mb-1">
                  Votre compte Google
                </label>
                <input
                  type="email"
                  required
                  autoFocus
                  value={googleEmailInput}
                  onChange={e => setGoogleEmailInput(e.target.value)}
                  placeholder="votre.adresse@gmail.com"
                  className="w-full bg-[#FFFBFB] border border-stone-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#4285F4] shadow-2xs"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-[#4285F4] hover:bg-[#3367D6] text-white font-black rounded-xl text-xs sm:text-sm shadow-md cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <span>{mode === 'signup' ? "Créer mon compte avec Google" : "Continuer avec Google"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowGoogleModal(false);
                  setGoogleEmailInput('');
                  setGoogleFirstName('');
                }}
                className="w-full py-2 bg-stone-100 hover:bg-stone-200 text-slate-600 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Annuler
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

