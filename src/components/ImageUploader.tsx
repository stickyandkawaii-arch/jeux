import React, { useState, useEffect } from 'react';
import { Upload, Copy, Check, Trash2, Image as ImageIcon, Link, Eye, Sparkles, Download, FileImage, ShieldCheck } from 'lucide-react';
import { UploadedImage } from '../types';
import { getImageShortUrl, generateShortId } from '../utils/categoriesAndUrls';

export const ImageUploader: React.FC = () => {
  const [images, setImages] = useState<UploadedImage[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_uploaded_images');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    // Default initial sample image if empty
    return [
      {
        id: 'img-sample-1',
        shortId: 'sn101',
        name: 'Bannière Kawaii Escargot.png',
        url: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=800&auto=format&fit=crop&q=80',
        sizeFormatted: '1.2 MB',
        createdAt: Date.now() - 3600000,
        description: 'Illustration officielle pour la gazette The Snail\'s Gazette'
      }
    ];
  });

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedPreviewImage, setSelectedPreviewImage] = useState<UploadedImage | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('sticky_uploaded_images', JSON.stringify(images));
    } catch (e) {
      console.error(e);
    }
  }, [images]);

  const handleFileUpload = (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    fileList.forEach(file => {
      if (!file.type.startsWith('image/')) {
        alert('Veuillez sélectionner un fichier image valide (PNG, JPG, WEBP, SVG, GIF)');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          const newImg: UploadedImage = {
            id: `img-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            shortId: generateShortId('i'),
            name: file.name,
            url: result,
            sizeFormatted: (file.size / 1024).toFixed(1) + ' KB',
            createdAt: Date.now(),
            description: 'Image partagée via lien raccourci Sticky & Kawaii'
          };
          setImages(prev => [newImg, ...prev]);
          setUploadNotice(`Image "${file.name}" téléversée avec succès !`);
          setTimeout(() => setUploadNotice(null), 3000);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const handleCopyLink = (shortId: string) => {
    const url = getImageShortUrl(shortId);
    try {
      navigator.clipboard.writeText(url);
    } catch (e) {
      // fallback
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopiedId(shortId);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleDelete = (id: string) => {
    setImages(prev => {
      const updated = prev.filter(img => img.id !== id && img.shortId !== id);
      try {
        localStorage.setItem('sticky_uploaded_images', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    setDeleteConfirmId(null);
    setUploadNotice("Image supprimée du stockage avec succès !");
    setTimeout(() => setUploadNotice(null), 3000);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* HEADER BANNER */}
      <div className="bg-gradient-to-r from-[#FFF0F3] via-white to-[#EEF2FF] border border-[#FFE3E8] rounded-3xl p-6 sm:p-8 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#FFE4E6] text-[#E11D48] rounded-full text-xs font-black">
              <Upload className="w-3.5 h-3.5" />
              <span>STOCKAGE & PARTAGE D'IMAGES</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight">
              Uploader d'Images & Liens Raccourcis ✨
            </h1>
            <p className="text-sm text-slate-600 font-medium max-w-2xl leading-relaxed">
              Téléversez vos illustrations, affiches et visuels de jeux. Obtenez instantanément un <span className="font-bold text-[#E11D48]">lien raccourci sécurisé</span> prêt à être envoyé à vos abonnés.
            </p>
          </div>

          <div className="shrink-0 bg-white p-4 rounded-2xl border border-[#FFE3E8] shadow-2xs text-center min-w-[180px]">
            <div className="text-2xl font-black text-[#E11D48]">{images.length}</div>
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Images stockées</div>
          </div>
        </div>
      </div>

      {/* UPLOAD NOTICE NOTIFICATION */}
      {uploadNotice && (
        <div className="bg-[#D1FAE5] border border-[#A7F3D0] text-[#047857] px-5 py-3 rounded-2xl font-bold text-xs flex items-center gap-2 animate-bounce">
          <Sparkles className="w-4 h-4 text-[#047857]" />
          <span>{uploadNotice}</span>
        </div>
      )}

      {/* DRAG & DROP UPLOAD ZONE */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files) handleFileUpload(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-3xl p-8 sm:p-12 text-center transition-all cursor-pointer bg-white ${
          isDragging 
            ? 'border-[#FF758F] bg-[#FFF0F3] scale-[1.01]' 
            : 'border-[#FFE3E8] hover:border-[#FF758F] hover:bg-[#FFF5F7]/50'
        }`}
      >
        <div className="max-w-md mx-auto space-y-4">
          <div className="w-16 h-16 bg-[#FFE4E6] rounded-full flex items-center justify-center text-[#E11D48] mx-auto shadow-2xs">
            <Upload className="w-8 h-8 text-[#E11D48]" />
          </div>
          <div>
            <h3 className="font-black text-slate-800 text-lg">Glissez-déposez vos images ici</h3>
            <p className="text-xs text-slate-500 font-medium mt-1">
              Supports pris en charge: PNG, JPG, WEBP, SVG, GIF (Jusqu'à 10 Mo)
            </p>
          </div>
          <div>
            <label className="inline-flex items-center gap-2 bg-[#FF758F] hover:bg-[#FF5277] text-white px-6 py-3 rounded-full text-xs sm:text-sm font-extrabold shadow-sm transition-all cursor-pointer active:scale-95">
              <FileImage className="w-4 h-4 text-white" />
              <span>Parcourir mes fichiers</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleFileUpload(e.target.files);
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* GALLERY OF UPLOADED IMAGES */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#FF758F]" />
            <span>Galerie d'Images & Liens Partageables</span>
          </h2>
          <span className="text-xs font-bold text-slate-400">
            Cliquez sur "Lien Raccourci" pour copier l'URL directe
          </span>
        </div>

        {images.length === 0 ? (
          <div className="bg-white border border-[#FFE3E8] rounded-3xl p-12 text-center">
            <ImageIcon className="w-12 h-12 text-stone-300 mx-auto mb-3" />
            <h3 className="font-bold text-slate-700 text-base">Aucune image téléversée</h3>
            <p className="text-xs text-slate-500 mt-1">
              Téléversez vos premières illustrations ci-dessus pour générer leurs liens raccourcis.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {images.map(img => {
              const shortUrl = getImageShortUrl(img.shortId);
              const isCopied = copiedId === img.shortId;

              return (
                <div 
                  key={img.id} 
                  className="bg-white rounded-3xl border border-[#FFE3E8] shadow-2xs hover:shadow-md transition-all flex flex-col overflow-hidden group"
                >
                  {/* IMAGE THUMBNAIL */}
                  <div className="relative h-48 bg-stone-100 overflow-hidden border-b border-[#FFE3E8]">
                    <img 
                      src={img.url} 
                      alt={img.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                    />
                    <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-full border border-white/20 flex items-center gap-1">
                      <Link className="w-3 h-3 text-[#FF758F]" />
                      <span>#i={img.shortId}</span>
                    </div>
                    <button
                      onClick={() => setSelectedPreviewImage(img)}
                      className="absolute bottom-3 right-3 bg-white/90 hover:bg-white text-slate-800 p-2 rounded-full shadow-md transition-all cursor-pointer"
                      title="Grand aperçu"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>

                  {/* IMAGE CONTENT INFO */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <h3 className="font-black text-slate-800 text-sm line-clamp-1 mb-1">{img.name}</h3>
                      <div className="flex items-center gap-3 text-[11px] font-bold text-slate-400">
                        <span>{img.sizeFormatted}</span>
                        <span>•</span>
                        <span>{new Date(img.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    {/* SHORT LINK BOX */}
                    <div className="bg-[#FFF0F3]/60 border border-[#FECDD3] rounded-2xl p-3 flex items-center justify-between gap-2">
                      <div className="text-[11px] font-bold text-[#E11D48] truncate font-mono">
                        {shortUrl}
                      </div>
                      <button
                        onClick={() => handleCopyLink(img.shortId)}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1 ${
                          isCopied 
                            ? 'bg-[#10B981] text-white' 
                            : 'bg-[#FF758F] hover:bg-[#FF5277] text-white shadow-2xs'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-white" />
                            <span>Copié !</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-white" />
                            <span>Copier</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* BOTTOM ACTIONS */}
                    <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                      <a
                        href={img.url}
                        download={img.name}
                        className="text-xs font-bold text-slate-600 hover:text-[#E11D48] flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Télécharger
                      </a>
                      {deleteConfirmId === img.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleDelete(img.id)}
                            className="text-[11px] font-black bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-xl shadow-2xs cursor-pointer transition-all active:scale-95"
                          >
                            Confirmer
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(null)}
                            className="text-[11px] font-bold text-slate-500 hover:text-slate-800 px-1.5 py-1 cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirmId(img.id)}
                          className="text-xs font-bold text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer flex items-center gap-1"
                          title="Supprimer l'image"
                        >
                          <Trash2 className="w-4 h-4 text-rose-500" />
                          <span className="text-[11px] font-extrabold">Supprimer</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* FULL PREVIEW MODAL */}
      {selectedPreviewImage && (
        <div 
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer animate-fade-in"
          onClick={() => setSelectedPreviewImage(null)}
        >
          <div 
            className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl overflow-hidden border border-[#FFE3E8] animate-scaleUp cursor-default"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-slate-800 text-lg">{selectedPreviewImage.name}</h3>
                <p className="text-xs text-slate-500 font-bold">Lien court: {getImageShortUrl(selectedPreviewImage.shortId)}</p>
              </div>
              <button
                onClick={() => setSelectedPreviewImage(null)}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-slate-700 font-extrabold flex items-center justify-center cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="max-h-[60vh] overflow-hidden rounded-2xl bg-stone-100 flex items-center justify-center border border-stone-200">
              <img src={selectedPreviewImage.url} alt={selectedPreviewImage.name} className="max-h-[55vh] object-contain" />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => handleCopyLink(selectedPreviewImage.shortId)}
                className="px-5 py-2.5 bg-[#FF758F] hover:bg-[#FF5277] text-white font-extrabold rounded-full text-xs shadow-sm flex items-center gap-2 cursor-pointer transition-all"
              >
                <Copy className="w-4 h-4 text-white" />
                <span>Copier le Lien Raccourci</span>
              </button>
              <button
                onClick={() => setSelectedPreviewImage(null)}
                className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-slate-700 font-bold rounded-full text-xs cursor-pointer transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
