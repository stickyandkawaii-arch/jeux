import React, { useState } from 'react';
import { UploadedImage } from '../types';
import { Download, Copy, Check, ArrowLeft, Sparkles, Share2, ShieldCheck, Heart } from 'lucide-react';
import { getImageShortUrl } from '../utils/categoriesAndUrls';

interface SharedImageViewerProps {
  image: UploadedImage;
  onBackToApp: () => void;
}

export const SharedImageViewer: React.FC<SharedImageViewerProps> = ({ image, onBackToApp }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    const url = getImageShortUrl(image.shortId);
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="min-h-screen bg-[#FFFBFB] flex flex-col justify-between font-sans text-slate-800">
      {/* HEADER BAR */}
      <header className="bg-white border-b border-[#FFE3E8] py-4 px-6 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <button
            onClick={onBackToApp}
            className="inline-flex items-center gap-2 bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] px-4 py-2 rounded-full text-xs font-extrabold border border-[#FECDD3] transition-all cursor-pointer active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Fermer</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-black text-[#FF758F]">
            <span>🐌 Sticky & Kawaii</span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-500 font-bold hidden sm:inline">Image Partagée</span>
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 sm:p-10 flex flex-col items-center justify-center space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFE4E6] text-[#E11D48] rounded-full text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Illustration & Visuel Officiel</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-800">{image.name}</h1>
          <p className="text-xs font-bold text-slate-400">
            Taille: {image.sizeFormatted} • Téléversée le {new Date(image.createdAt).toLocaleDateString()}
          </p>
        </div>

        {/* IMAGE FRAME CARD */}
        <div className="bg-white p-4 sm:p-6 rounded-3xl border border-[#FFE3E8] shadow-md max-w-2xl w-full flex flex-col items-center space-y-4">
          <div className="w-full bg-stone-50 rounded-2xl overflow-hidden border border-stone-200/80 flex items-center justify-center p-2">
            <img 
              src={image.url} 
              alt={image.name} 
              className="max-h-[60vh] object-contain rounded-xl shadow-2xs" 
            />
          </div>

          <p className="text-xs text-slate-500 font-medium text-center">
            {image.description || "Image transmise via le service de stockage et de liens raccourcis de Sticky & Kawaii."}
          </p>

          {/* ACTIONS */}
          <div className="flex flex-wrap items-center justify-center gap-3 w-full pt-2 border-t border-stone-100">
            <a
              href={image.url}
              download={image.name}
              className="inline-flex items-center gap-2 bg-[#FF758F] hover:bg-[#FF5277] text-white px-6 py-3 rounded-full text-xs sm:text-sm font-extrabold shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4 text-white" />
              <span>Télécharger l'image</span>
            </a>

            <button
              onClick={handleCopyLink}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-full text-xs sm:text-sm font-extrabold border transition-all cursor-pointer ${
                copied 
                  ? 'bg-[#10B981] text-white border-[#10B981]' 
                  : 'bg-white text-slate-700 border-stone-200 hover:bg-stone-50'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-white" />
                  <span>Lien Copié !</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4 text-[#FF758F]" />
                  <span>Copier le Lien Raccourci</span>
                </>
              )}
            </button>
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-[#FFE3E8] py-4 text-center text-xs font-bold text-slate-400">
        Sticky & Kawaii • Partage de visuels & jeux pour abonnés ✨
      </footer>
    </div>
  );
};
