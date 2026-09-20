import React, { useState } from 'react';
import { User, Sparkles, CheckCircle2 } from 'lucide-react';

interface NamePromptModalProps {
  onSave: (name: string) => void;
}

export const NamePromptModal: React.FC<NamePromptModalProps> = ({ onSave }) => {
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSubmitting(true);
    onSave(name.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-md rounded-[2.5rem] p-6 sm:p-8 shadow-2xl border-4 border-[#FFE3E8] relative overflow-hidden animate-scale-in">
        {/* Decorative elements */}
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-rose-50 rounded-full blur-3xl opacity-60" />
        <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-purple-50 rounded-full blur-3xl opacity-60" />
        
        <div className="relative text-center space-y-6">
          <div className="w-20 h-20 bg-gradient-to-br from-[#FFF0F3] to-[#FFE4E6] rounded-3xl flex items-center justify-center text-4xl mx-auto shadow-inner border-2 border-[#FFE3E8]">
            🐌
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-black text-slate-800 tracking-tight">Bienvenue sur la Gazette !</h2>
            <p className="text-slate-500 font-medium text-sm leading-relaxed px-4">
              Pour personnaliser tes exploits et tes messages de victoire, dis-nous comment on doit t'appeler ?
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#FF758F]" />
              <input
                autoFocus
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ton petit prénom..."
                maxLength={20}
                className="w-full pl-12 pr-6 py-4 bg-stone-50 border-2 border-stone-100 rounded-2xl text-lg font-black text-slate-800 placeholder-slate-300 focus:outline-none focus:border-[#FF758F] focus:ring-4 focus:ring-[#FF758F]/10 transition-all"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="w-full py-4 bg-[#FF758F] hover:bg-[#FF4D6D] disabled:opacity-50 text-white font-black rounded-2xl text-base shadow-lg shadow-rose-200 transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer group"
            >
              {isSubmitting ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>C'est parti !</span>
                  <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                </>
              )}
            </button>
          </form>

          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pt-2">
            Tu pourras le modifier plus tard dans ton profil
          </p>
        </div>
      </div>
    </div>
  );
};
