import React, { useState, useRef, useEffect } from 'react';
import { Upload, Type, Download, Trash2, Move, Image as ImageIcon, FileSpreadsheet, AlertCircle, Save, FolderOpen, FileText, AlignLeft, AlignCenter, AlignRight, Check, Eye, Plus } from 'lucide-react';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';

// Define the worker for PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface TextField {
  id: string;
  name: string;
  x: number; // percentage (0-100)
  y: number; // percentage (0-100)
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  textAlign: 'left' | 'center' | 'right';
  mappedColumn: string | null;
  rowOffset: number;
}

interface SavedTemplate {
  id: string;
  name: string;
  baseImage: string | null;
  imageDimensions: { width: number; height: number };
  textFields: TextField[];
  rowsPerPage: number;
  fileNamePattern: string;
}

interface CustomFont {
  id: string;
  name: string;
  dataUrl: string;
}

const GOOGLE_FONTS = [
  "Arial",
  "Times New Roman",
  "Courier New",
  "Georgia",
  "Verdana",
  "Trebuchet MS",
  "Roboto",
  "Open Sans",
  "Montserrat",
  "Oswald",
  "Pacifico",
  "Dancing Script",
  "Playfair Display",
  "Poppins",
  "Lato",
  "Great Vibes",
  "Lobster",
  "Caveat",
  "Cinzel",
  "Sacramento",
  "Satisfy",
  "Bungee",
  "Anton",
  "Courier Prime"
];

const getGridDimensions = (count: number) => {
  if (count <= 1) return { cols: 1, rows: 1 };
  if (count === 2) return { cols: 1, rows: 2 };
  if (count === 3) return { cols: 1, rows: 3 };
  if (count === 4) return { cols: 2, rows: 2 };
  if (count <= 6) return { cols: 2, rows: 3 };
  if (count <= 8) return { cols: 2, rows: 4 };
  if (count <= 9) return { cols: 3, rows: 3 };
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  return { cols, rows };
};

const renderCardCanvas = (
  img: HTMLImageElement,
  nativeWidth: number,
  nativeHeight: number,
  textFields: TextField[],
  rowData: any
): HTMLCanvasElement => {
  const cardCanvas = document.createElement('canvas');
  cardCanvas.width = nativeWidth;
  cardCanvas.height = nativeHeight;
  const ctx = cardCanvas.getContext('2d')!;

  ctx.drawImage(img, 0, 0, nativeWidth, nativeHeight);

  textFields.forEach(field => {
    const textToDraw = field.mappedColumn
      ? (rowData && rowData[field.mappedColumn] !== undefined && rowData[field.mappedColumn] !== null
          ? String(rowData[field.mappedColumn])
          : "")
      : field.text;

    ctx.font = `bold ${field.fontSize}px "${field.fontFamily}", sans-serif`;
    ctx.fillStyle = field.color;
    ctx.textAlign = field.textAlign || 'center';
    ctx.textBaseline = "middle";

    const pxX = (field.x / 100) * nativeWidth;
    const pxY = (field.y / 100) * nativeHeight;

    ctx.fillText(textToDraw, pxX, pxY);
  });

  return cardCanvas;
};

export const CardGenerator: React.FC = () => {
  const [baseImage, setBaseImage] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [textFields, setTextFields] = useState<TextField[]>([]);
  const [excelData, setExcelData] = useState<any[]>([]);
  const [excelColumns, setExcelColumns] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [fileNamePattern, setFileNamePattern] = useState<string>("carte_{index}");
  const [exportFormat, setExportFormat] = useState<'png_zip' | 'pdf'>('png_zip');
  const [rowsPerPage, setRowsPerPage] = useState<number>(1);
  const [containerWidth, setContainerWidth] = useState<number>(600);
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>([]);
  const [customFonts, setCustomFonts] = useState<CustomFont[]>([]);
  const [previewPageIndex, setPreviewPageIndex] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);
  const [draggingField, setDraggingField] = useState<string | null>(null);

  // ResizeObserver to track container width for proportional preview scaling
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        if (entry.contentRect.width > 0) {
          setContainerWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [baseImage]);

  const registerCustomFont = (font: CustomFont) => {
    const styleId = `custom-font-style-${font.id}`;
    if (!document.getElementById(styleId)) {
      const styleEl = document.createElement('style');
      styleEl.id = styleId;
      styleEl.innerHTML = `
        @font-face {
          font-family: '${font.name}';
          src: url('${font.dataUrl}');
          font-weight: normal;
          font-style: normal;
        }
      `;
      document.head.appendChild(styleEl);
    }

    try {
      const fontFace = new FontFace(font.name, `url(${font.dataUrl})`);
      fontFace.load().then((loaded) => {
        document.fonts.add(loaded);
      }).catch(err => {
        console.warn(`FontFace register warning for ${font.name}:`, err);
      });
    } catch (e) {}
  };

  useEffect(() => {
    // Load saved templates
    const saved = localStorage.getItem('cardGeneratorTemplates');
    if (saved) {
      try {
        setSavedTemplates(JSON.parse(saved));
      } catch (e) {}
    }

    // Load saved custom fonts
    const savedFonts = localStorage.getItem('cardGeneratorCustomFonts');
    if (savedFonts) {
      try {
        const parsed: CustomFont[] = JSON.parse(savedFonts);
        setCustomFonts(parsed);
        parsed.forEach(f => registerCustomFont(f));
      } catch (e) {}
    }

    // Dynamically load Google Fonts stylesheet
    const fontFamiliesQuery = [
      'Anton', 'Bungee', 'Caveat:wght@400;700', 'Cinzel:wght@400;700', 'Courier+Prime:wght@400;700',
      'Dancing+Script:wght@400;700', 'Great+Vibes', 'Lato:wght@400;700', 'Lobster', 'Montserrat:wght@400;700',
      'Open+Sans:wght@400;700', 'Oswald:wght@400;700', 'Pacifico', 'Playfair+Display:wght@400;700',
      'Poppins:wght@400;700', 'Roboto:wght@400;700', 'Sacramento', 'Satisfy'
    ].join('&family=');

    const link = document.createElement('link');
    link.href = `https://fonts.googleapis.com/css2?family=${fontFamiliesQuery}&display=swap`;
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    return () => {
      if (document.head.contains(link)) {
        document.head.removeChild(link);
      }
    };
  }, []);

  const handleCustomFontUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validExtensions = ['.ttf', '.otf', '.woff', '.woff2'];
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (!validExtensions.includes(ext)) {
      alert("Format de police non supporté. Veuillez importer un fichier .ttf, .otf, .woff ou .woff2");
      return;
    }

    const rawName = file.name.substring(0, file.name.lastIndexOf('.')).replace(/[^a-zA-Z0-9_\- ]/g, '').trim();
    const fontName = prompt("Nom de la police d'écriture à enregistrer :", rawName) || rawName;
    if (!fontName) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const newFont: CustomFont = {
        id: Date.now().toString(),
        name: fontName,
        dataUrl
      };

      registerCustomFont(newFont);

      const updated = [...customFonts.filter(f => f.name !== fontName), newFont];
      setCustomFonts(updated);
      try {
        localStorage.setItem('cardGeneratorCustomFonts', JSON.stringify(updated));
      } catch (err) {
        console.warn("Storage warning for custom font:", err);
      }

      if (selectedField) {
        updateField(selectedField, { fontFamily: fontName });
      }

      alert(`Police "${fontName}" importée avec succès !`);
    };

    reader.readAsDataURL(file);
    // Reset file input value
    if (e.target) e.target.value = '';
  };

  const deleteCustomFont = (id: string) => {
    const fontToDelete = customFonts.find(f => f.id === id);
    if (!fontToDelete) return;

    if (window.confirm(`Supprimer définitivement la police "${fontToDelete.name}" ?`)) {
      const updated = customFonts.filter(f => f.id !== id);
      setCustomFonts(updated);
      localStorage.setItem('cardGeneratorCustomFonts', JSON.stringify(updated));

      const styleEl = document.getElementById(`custom-font-style-${id}`);
      if (styleEl) styleEl.remove();
    }
  };

  const saveTemplate = () => {
    const name = prompt("Nom de ce modèle :");
    if (!name) return;
    const newTemplate: SavedTemplate = {
      id: Date.now().toString(),
      name,
      baseImage,
      imageDimensions,
      textFields,
      rowsPerPage,
      fileNamePattern
    };
    const updated = [...savedTemplates, newTemplate];
    setSavedTemplates(updated);
    localStorage.setItem('cardGeneratorTemplates', JSON.stringify(updated));
    alert("Modèle sauvegardé !");
  };

  const loadTemplate = (id: string) => {
    const tpl = savedTemplates.find(t => t.id === id);
    if (tpl) {
      setBaseImage(tpl.baseImage);
      setImageDimensions(tpl.imageDimensions || { width: 0, height: 0 });
      setTextFields(tpl.textFields);
      setRowsPerPage(tpl.rowsPerPage || 1);
      setFileNamePattern(tpl.fileNamePattern || "carte_{index}");
      setSelectedField(null);
    }
  };

  const deleteTemplate = (id: string) => {
    if (window.confirm("Supprimer ce modèle ?")) {
      const updated = savedTemplates.filter(t => t.id !== id);
      setSavedTemplates(updated);
      localStorage.setItem('cardGeneratorTemplates', JSON.stringify(updated));
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type === 'application/pdf') {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 2.0 }); // High res
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (ctx) {
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          await page.render({ canvasContext: ctx as any, viewport } as any).promise;
          const dataUrl = canvas.toDataURL('image/png');
          setImageDimensions({ width: canvas.width, height: canvas.height });
          setBaseImage(dataUrl);
        }
      } catch (err) {
        console.error(err);
        alert("Erreur lors de l'importation du PDF.");
      }
    } else if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        const img = new Image();
        img.onload = () => {
          setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
          setBaseImage(dataUrl);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    } else {
      alert("Format non supporté (PDF ou Image uniquement).");
    }
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Parse with defval: "" so empty cells don't drop properties
        const rawJsonData = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: "" });
        
        if (rawJsonData.length > 0) {
          // Normalize column headers (trim trailing spaces)
          const normalizedData = rawJsonData.map(row => {
            const cleanRow: Record<string, any> = {};
            Object.keys(row).forEach(k => {
              const cleanKey = k.trim();
              if (cleanKey && !cleanKey.startsWith('__EMPTY')) {
                cleanRow[cleanKey] = row[k];
              }
            });
            return cleanRow;
          });

          // Extract all unique column headers across all rows
          const allKeys = new Set<string>();
          normalizedData.forEach(row => {
            Object.keys(row).forEach(k => allKeys.add(k));
          });

          const columns = Array.from(allKeys);
          setExcelColumns(columns);
          setExcelData(normalizedData);
          setPreviewPageIndex(0);
        } else {
          alert("Le fichier Excel semble vide.");
        }
      } catch (error) {
        console.error("Erreur lecture Excel:", error);
        alert("Erreur lors de la lecture du fichier Excel.");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const addTextField = () => {
    const fieldCount = textFields.length + 1;
    const defaultFont = customFonts.length > 0 ? customFonts[0].name : "Arial";
    const newField: TextField = {
      id: Date.now().toString(),
      name: `field_${fieldCount}`,
      x: 50,
      y: 50,
      text: "Nouveau texte",
      fontSize: 24,
      fontFamily: defaultFont,
      color: "#000000",
      textAlign: 'center',
      mappedColumn: excelColumns.length > 0 ? excelColumns[0] : null,
      rowOffset: 0
    };
    setTextFields([...textFields, newField]);
    setSelectedField(newField.id);
  };

  const updateField = (id: string, updates: Partial<TextField>) => {
    setTextFields(textFields.map(f => f.id === id ? { ...f, ...updates } : f));
  };

  const deleteField = (id: string) => {
    setTextFields(textFields.filter(f => f.id !== id));
    if (selectedField === id) setSelectedField(null);
  };

  const handleMouseDown = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    setSelectedField(id);
    setDraggingField(id);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (draggingField && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        let newX = ((e.clientX - rect.left) / rect.width) * 100;
        let newY = ((e.clientY - rect.top) / rect.height) * 100;
        
        newX = Math.max(0, Math.min(100, newX));
        newY = Math.max(0, Math.min(100, newY));
        
        updateField(draggingField, { x: newX, y: newY });
      }
    };

    const handleMouseUp = () => {
      setDraggingField(null);
    };

    if (draggingField) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingField]);

  const generateImages = async () => {
    if (!baseImage || excelData.length === 0) return;
    setIsGenerating(true);

    try {
      // Ensure Google Fonts and Custom Fonts are loaded in canvas context
      try {
        await document.fonts.ready;
      } catch (e) {
        console.log("Font readiness check done");
      }

      const img = new Image();
      img.src = baseImage;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      // Maintain EXACT original image dimensions
      const nativeWidth = imageDimensions.width || img.naturalWidth || img.width;
      const nativeHeight = imageDimensions.height || img.naturalHeight || img.height;

      // Wait brief moment for canvas font rendering engine
      await new Promise(r => setTimeout(r, 150));

      const isMultiSlotTemplate = textFields.some(f => f.rowOffset > 0);
      const pages = Math.ceil(excelData.length / rowsPerPage);

      if (exportFormat === 'pdf') {
        let pdf: jsPDF | null = null;

        for (let p = 0; p < pages; p++) {
          let pageCanvas: HTMLCanvasElement;

          if (isMultiSlotTemplate) {
            pageCanvas = document.createElement('canvas');
            pageCanvas.width = nativeWidth;
            pageCanvas.height = nativeHeight;
            const ctx = pageCanvas.getContext('2d')!;
            ctx.drawImage(img, 0, 0, nativeWidth, nativeHeight);

            textFields.forEach(field => {
              const rowIndex = p * rowsPerPage + field.rowOffset;
              if (rowIndex >= excelData.length) return;
              const row = excelData[rowIndex];
              
              const textToDraw = field.mappedColumn
                ? (row[field.mappedColumn] !== undefined && row[field.mappedColumn] !== null ? String(row[field.mappedColumn]) : "")
                : field.text;
              
              ctx.font = `bold ${field.fontSize}px "${field.fontFamily}", sans-serif`;
              ctx.fillStyle = field.color;
              ctx.textAlign = field.textAlign || 'center';
              ctx.textBaseline = "middle";
              
              const pxX = (field.x / 100) * nativeWidth;
              const pxY = (field.y / 100) * nativeHeight;
              
              ctx.fillText(textToDraw, pxX, pxY);
            });
          } else {
            const grid = getGridDimensions(rowsPerPage);
            const pageWidth = nativeWidth * grid.cols;
            const pageHeight = nativeHeight * grid.rows;

            pageCanvas = document.createElement('canvas');
            pageCanvas.width = pageWidth;
            pageCanvas.height = pageHeight;
            const ctx = pageCanvas.getContext('2d')!;

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, pageWidth, pageHeight);

            for (let slot = 0; slot < rowsPerPage; slot++) {
              const rowIndex = p * rowsPerPage + slot;
              if (rowIndex >= excelData.length) break;

              const row = excelData[rowIndex];
              const cardCanvas = renderCardCanvas(img, nativeWidth, nativeHeight, textFields, row);

              const colIndex = slot % grid.cols;
              const rowIndexOnPage = Math.floor(slot / grid.cols);
              ctx.drawImage(cardCanvas, colIndex * nativeWidth, rowIndexOnPage * nativeHeight);
            }
          }

          const dataUrl = pageCanvas.toDataURL('image/png');
          const pWidth = pageCanvas.width;
          const pHeight = pageCanvas.height;

          if (!pdf) {
            pdf = new jsPDF({
              orientation: pWidth > pHeight ? 'landscape' : 'portrait',
              unit: 'px',
              format: [pWidth, pHeight]
            });
            pdf.addImage(dataUrl, 'PNG', 0, 0, pWidth, pHeight);
          } else {
            pdf.addPage([pWidth, pHeight], pWidth > pHeight ? 'landscape' : 'portrait');
            pdf.addImage(dataUrl, 'PNG', 0, 0, pWidth, pHeight);
          }
        }

        if (pdf) {
          pdf.save("cartes_generees.pdf");
        }

      } else {
        const zip = new JSZip();
        const folder = zip.folder("cartes_generees");

        for (let p = 0; p < pages; p++) {
          let pageCanvas: HTMLCanvasElement;

          if (isMultiSlotTemplate) {
            pageCanvas = document.createElement('canvas');
            pageCanvas.width = nativeWidth;
            pageCanvas.height = nativeHeight;
            const ctx = pageCanvas.getContext('2d')!;
            ctx.drawImage(img, 0, 0, nativeWidth, nativeHeight);

            textFields.forEach(field => {
              const rowIndex = p * rowsPerPage + field.rowOffset;
              if (rowIndex >= excelData.length) return;
              const row = excelData[rowIndex];
              
              const textToDraw = field.mappedColumn
                ? (row[field.mappedColumn] !== undefined && row[field.mappedColumn] !== null ? String(row[field.mappedColumn]) : "")
                : field.text;
              
              ctx.font = `bold ${field.fontSize}px "${field.fontFamily}", sans-serif`;
              ctx.fillStyle = field.color;
              ctx.textAlign = field.textAlign || 'center';
              ctx.textBaseline = "middle";
              
              const pxX = (field.x / 100) * nativeWidth;
              const pxY = (field.y / 100) * nativeHeight;
              
              ctx.fillText(textToDraw, pxX, pxY);
            });
          } else {
            const grid = getGridDimensions(rowsPerPage);
            const pageWidth = nativeWidth * grid.cols;
            const pageHeight = nativeHeight * grid.rows;

            pageCanvas = document.createElement('canvas');
            pageCanvas.width = pageWidth;
            pageCanvas.height = pageHeight;
            const ctx = pageCanvas.getContext('2d')!;

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, pageWidth, pageHeight);

            for (let slot = 0; slot < rowsPerPage; slot++) {
              const rowIndex = p * rowsPerPage + slot;
              if (rowIndex >= excelData.length) break;

              const row = excelData[rowIndex];
              const cardCanvas = renderCardCanvas(img, nativeWidth, nativeHeight, textFields, row);

              const colIndex = slot % grid.cols;
              const rowIndexOnPage = Math.floor(slot / grid.cols);
              ctx.drawImage(cardCanvas, colIndex * nativeWidth, rowIndexOnPage * nativeHeight);
            }
          }

          const dataUrl = pageCanvas.toDataURL('image/png');
          const base64Data = dataUrl.replace(/^data:image\/(png|jpg);base64,/, "");

          const firstRowData = excelData[p * rowsPerPage] || {};
          let fileName = fileNamePattern.replace('{index}', (p + 1).toString());
          
          if (firstRowData) {
            Object.keys(firstRowData).forEach(colKey => {
              const val = firstRowData[colKey];
              if (val !== undefined && val !== null) {
                fileName = fileName.replaceAll(`{${colKey}}`, String(val).replace(/[/\\?%*:|"<>]/g, '_'));
              }
            });
          }

          folder?.file(`${fileName}.png`, base64Data, { base64: true });
        }

        const content = await zip.generateAsync({ type: "blob" });
        saveAs(content, "cartes_generees.zip");
      }
      
    } catch (error) {
      console.error("Erreur lors de la génération:", error);
      alert("Une erreur est survenue lors de la génération.");
    } finally {
      setIsGenerating(false);
    }
  };

  // Preview scaling logic: proportional to natural image dimensions
  const previewScale = (imageDimensions.width > 0 && containerWidth > 0)
    ? containerWidth / imageDimensions.width
    : 1;

  const totalPagesCount = excelData.length > 0 ? Math.ceil(excelData.length / rowsPerPage) : 1;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hidden file input for font uploads */}
      <input
        type="file"
        ref={fontInputRef}
        className="hidden"
        accept=".ttf,.otf,.woff,.woff2"
        onChange={handleCustomFontUpload}
      />

      <div className="bg-white rounded-3xl p-6 md:p-8 shadow-2xs border border-stone-200/80">
        
        {/* TOP BAR */}
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4 border-b border-stone-200/60 pb-6">
          <div className="text-center md:text-left">
            <h2 className="text-3xl font-extrabold text-slate-800 flex items-center gap-3">
              <ImageIcon className="w-8 h-8 text-purple-700" /> Générateur de Fiches & Cartes
            </h2>
            <p className="text-slate-500 mt-2 font-medium">Importez vos images/PDF, appliquez vos données Excel et vos polices personnalisées (.ttf, .otf, .woff).</p>
          </div>
          
          <div className="flex flex-wrap gap-2 justify-center md:justify-end">
            {/* Custom Font Manager Button & Dropdown */}
            <div className="relative group">
              <button 
                onClick={() => fontInputRef.current?.click()}
                className="px-4 py-2.5 bg-purple-50 text-purple-700 border border-purple-200 font-bold rounded-xl flex items-center gap-2 hover:bg-purple-100 transition-colors text-sm cursor-pointer"
              >
                <Type className="w-4 h-4 text-purple-500" /> Importer Police (.ttf)
              </button>
              
              {customFonts.length > 0 && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl shadow-xl border border-purple-200 p-2 hidden group-hover:block z-50 animate-fade-in">
                  <div className="px-3 py-2 text-xs font-extrabold text-purple-600 uppercase tracking-wider border-b border-purple-100 mb-1 flex justify-between items-center">
                    <span>Polices importées ({customFonts.length})</span>
                  </div>
                  {customFonts.map(cf => (
                    <div key={cf.id} className="flex items-center justify-between p-2 hover:bg-purple-50 rounded-xl transition-colors">
                      <span className="text-sm font-bold text-slate-700 truncate" style={{ fontFamily: cf.name }}>
                        {cf.name}
                      </span>
                      <button onClick={() => deleteCustomFont(cf.id)} className="text-rose-500 hover:bg-rose-100 p-1.5 rounded-lg transition-colors cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Template Manager */}
            <div className="relative group">
              <button className="px-4 py-2.5 bg-stone-100 text-slate-800 border border-stone-200 font-bold rounded-xl flex items-center gap-2 hover:bg-stone-200 transition-colors text-sm cursor-pointer">
                <FolderOpen className="w-4 h-4 text-slate-600" /> Modèles ({savedTemplates.length})
              </button>
              {savedTemplates.length > 0 && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl shadow-xl border border-stone-200 p-2 hidden group-hover:block z-50 animate-fade-in">
                  <div className="px-3 py-2 text-xs font-extrabold text-slate-400 uppercase tracking-wider border-b border-stone-100 mb-1">
                    Mes modèles sauvegardés
                  </div>
                  {savedTemplates.map(tpl => (
                    <div key={tpl.id} className="flex items-center justify-between p-2 hover:bg-stone-50 rounded-xl transition-colors">
                      <button onClick={() => loadTemplate(tpl.id)} className="text-sm font-bold text-slate-800 flex-1 text-left truncate cursor-pointer">
                        {tpl.name}
                      </button>
                      <button onClick={() => deleteTemplate(tpl.id)} className="text-rose-500 hover:bg-rose-100 p-1.5 rounded-lg transition-colors cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <button 
              onClick={saveTemplate}
              disabled={!baseImage}
              className="px-5 py-2.5 bg-[#FF758F] hover:bg-[#FF5277] text-white font-extrabold rounded-full flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm text-sm cursor-pointer"
            >
              <Save className="w-4 h-4 text-white" /> Sauvegarder ce modèle
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* LEFT PANEL: CONFIGURATION */}
          <div className="lg:col-span-1 space-y-6 h-[800px] overflow-y-auto pr-2 custom-scrollbar">
            
            {/* Step 1: Image / PDF Upload */}
            <div className="bg-sky-50 p-5 rounded-2xl border border-sky-100">
              <h3 className="font-extrabold text-slate-800 mb-3 flex items-center gap-2">
                <span className="bg-sky-500 text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs">1</span> 
                Modèle de base (Image / PDF)
              </h3>
              <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-sky-300 border-dashed rounded-xl cursor-pointer hover:bg-sky-100/70 transition-colors bg-white">
                <div className="flex flex-col items-center justify-center py-4">
                  <Upload className="w-7 h-7 text-sky-500 mb-1" />
                  <p className="text-xs font-bold text-sky-800">Importer Image (PNG, JPG) ou PDF</p>
                  {imageDimensions.width > 0 && (
                    <p className="text-[11px] text-emerald-600 font-extrabold mt-1">
                      Dimensions d'origine: {imageDimensions.width} x {imageDimensions.height} px
                    </p>
                  )}
                </div>
                <input type="file" className="hidden" accept="image/*, application/pdf" onChange={handleFileUpload} />
              </label>
            </div>

            {/* Step 2: Excel Upload */}
            <div className="bg-emerald-50 p-5 rounded-2xl border border-emerald-100">
              <h3 className="font-extrabold text-slate-800 mb-3 flex items-center gap-2">
                <span className="bg-emerald-500 text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs">2</span> 
                Données (Excel / CSV)
              </h3>
              <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-emerald-300 border-dashed rounded-xl cursor-pointer hover:bg-emerald-100/70 transition-colors bg-white">
                <div className="flex flex-col items-center justify-center py-4">
                  <FileSpreadsheet className="w-7 h-7 text-emerald-500 mb-1" />
                  <p className="text-xs font-bold text-emerald-800">Importer fichier .xlsx / .csv</p>
                  {excelData.length > 0 ? (
                    <p className="text-xs text-emerald-600 font-extrabold mt-1">
                      {excelData.length} lignes chargées ({excelColumns.length} colonnes)
                    </p>
                  ) : (
                    <p className="text-[11px] text-emerald-600 mt-1">Liste de vos abonnés ou données</p>
                  )}
                </div>
                <input type="file" className="hidden" accept=".xlsx, .xls, .csv" onChange={handleExcelUpload} />
              </label>

              {/* Detected Columns Badge Display */}
              {excelColumns.length > 0 && (
                <div className="mt-3 p-3 bg-white rounded-xl border border-emerald-200">
                  <p className="text-[11px] font-extrabold text-emerald-800 mb-2">Colonnes Excel détectées :</p>
                  <div className="flex flex-wrap gap-1.5">
                    {excelColumns.map(col => (
                      <span key={col} className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded-md text-[11px] border border-emerald-200">
                        {col}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: FIELD PROPERTIES EDITOR */}
            {selectedField && textFields.find(f => f.id === selectedField) && (
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 animate-fade-in shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                  <h3 className="font-extrabold text-slate-800 text-sm">Propriétés du texte</h3>
                  <button onClick={() => deleteField(selectedField)} className="text-rose-500 hover:bg-rose-100 p-1.5 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold">
                    <Trash2 className="w-3.5 h-3.5" /> Supprimer
                  </button>
                </div>
                
                {(() => {
                  const field = textFields.find(f => f.id === selectedField)!;
                  return (
                    <div className="space-y-4">
                      {/* Field ID / Label */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Identifiant du champ</label>
                        <input
                          type="text"
                          value={field.name || ""}
                          onChange={(e) => updateField(field.id, { name: e.target.value })}
                          className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:ring-2 focus:ring-sky-400"
                        />
                      </div>

                      {/* Source Mapping */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Source de la donnée (Excel)</label>
                        <select
                          value={field.mappedColumn || ""}
                          onChange={(e) => updateField(field.id, { mappedColumn: e.target.value || null })}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-sky-900 focus:ring-2 focus:ring-sky-400"
                        >
                          <option value="">-- Texte fixe personnalisé --</option>
                          {excelColumns.map(col => (
                            <option key={col} value={col}>Colonne : {col}</option>
                          ))}
                        </select>
                      </div>

                      {!field.mappedColumn && (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Texte fixe</label>
                          <input
                            type="text"
                            value={field.text}
                            onChange={(e) => updateField(field.id, { text: e.target.value })}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-sky-400"
                          />
                        </div>
                      )}

                      {/* Row Offset for Multi-Cards per page */}
                      {rowsPerPage > 1 && (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Position dans la page (Fiche N°)</label>
                          <select
                            value={field.rowOffset}
                            onChange={(e) => updateField(field.id, { rowOffset: parseInt(e.target.value) })}
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-sky-400"
                          >
                            {Array.from({ length: rowsPerPage }).map((_, i) => (
                              <option key={i} value={i}>Fiche {i + 1} (Ligne +{i})</option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Font Family & Size */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <label className="block text-xs font-bold text-slate-700">Police d'écriture</label>
                            <button
                              type="button"
                              onClick={() => fontInputRef.current?.click()}
                              className="text-[10px] font-bold text-purple-600 hover:text-purple-800 flex items-center gap-0.5"
                            >
                              <Plus className="w-3 h-3" /> Importer
                            </button>
                          </div>
                          <select
                            value={field.fontFamily}
                            onChange={(e) => updateField(field.id, { fontFamily: e.target.value })}
                            className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-sky-400"
                            style={{ fontFamily: field.fontFamily }}
                          >
                            {customFonts.length > 0 && (
                              <optgroup label="✨ Polices importées (.ttf / .otf)">
                                {customFonts.map(cf => (
                                  <option key={cf.id} value={cf.name} style={{ fontFamily: cf.name }}>
                                    {cf.name} (Importée)
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <optgroup label="Polices Google / Système">
                              {GOOGLE_FONTS.map(f => (
                                <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
                              ))}
                            </optgroup>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Taille (px)</label>
                          <input
                            type="number"
                            min="6"
                            value={field.fontSize}
                            onChange={(e) => updateField(field.id, { fontSize: Math.max(1, parseInt(e.target.value) || 12) })}
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold focus:ring-2 focus:ring-sky-400"
                          />
                        </div>
                      </div>

                      {/* Text Align & Color */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Alignement</label>
                          <div className="flex border border-slate-200 bg-white rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() => updateField(field.id, { textAlign: 'left' })}
                              className={`flex-1 py-1 flex justify-center items-center rounded-md transition-colors ${field.textAlign === 'left' ? 'bg-sky-500 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
                            >
                              <AlignLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateField(field.id, { textAlign: 'center' })}
                              className={`flex-1 py-1 flex justify-center items-center rounded-md transition-colors ${field.textAlign === 'center' ? 'bg-sky-500 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
                            >
                              <AlignCenter className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateField(field.id, { textAlign: 'right' })}
                              className={`flex-1 py-1 flex justify-center items-center rounded-md transition-colors ${field.textAlign === 'right' ? 'bg-sky-500 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
                            >
                              <AlignRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Couleur</label>
                          <div className="flex gap-1.5">
                            <input
                              type="color"
                              value={field.color}
                              onChange={(e) => updateField(field.id, { color: e.target.value })}
                              className="h-8 w-8 rounded border border-slate-200 cursor-pointer p-0.5 shrink-0"
                            />
                            <input
                              type="text"
                              value={field.color}
                              onChange={(e) => updateField(field.id, { color: e.target.value })}
                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold uppercase"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Precise Position (X, Y) */}
                      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-200">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">Position X (% / px)</label>
                          <div className="flex gap-1 items-center">
                            <input
                              type="number"
                              step="0.1"
                              value={Math.round(field.x * 10) / 10}
                              onChange={(e) => updateField(field.id, { x: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)) })}
                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                            />
                            <span className="text-xs font-bold text-slate-400">%</span>
                          </div>
                          {imageDimensions.width > 0 && (
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              ~ {Math.round((field.x / 100) * imageDimensions.width)} px
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">Position Y (% / px)</label>
                          <div className="flex gap-1 items-center">
                            <input
                              type="number"
                              step="0.1"
                              value={Math.round(field.y * 10) / 10}
                              onChange={(e) => updateField(field.id, { y: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)) })}
                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                            />
                            <span className="text-xs font-bold text-slate-400">%</span>
                          </div>
                          {imageDimensions.height > 0 && (
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              ~ {Math.round((field.y / 100) * imageDimensions.height)} px
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Step 4: EXPORT OPTIONS */}
            <div className="bg-indigo-50 p-5 rounded-2xl border border-indigo-100">
              <h3 className="font-extrabold text-slate-800 mb-4 flex items-center gap-2">
                <span className="bg-indigo-500 text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs">3</span> 
                Exportation
              </h3>
              
              <div className="space-y-4 mb-5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Format d'exportation</label>
                  <div className="flex bg-white rounded-lg border border-slate-200 p-1">
                    <button 
                      onClick={() => setExportFormat('png_zip')}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-colors ${exportFormat === 'png_zip' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                    >
                      ZIP (Images PNG)
                    </button>
                    <button 
                      onClick={() => setExportFormat('pdf')}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-colors flex items-center justify-center gap-1 ${exportFormat === 'pdf' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                    >
                      <FileText className="w-3.5 h-3.5" /> PDF
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nombre de fiches par page / image</label>
                  <input
                    type="number"
                    min="1"
                    value={rowsPerPage}
                    onChange={(e) => setRowsPerPage(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:ring-2 focus:ring-indigo-400"
                  />
                  <p className="text-[10px] text-slate-500 mt-1 leading-tight">
                    Mettez 1 pour 1 image par donnée Excel, ou plus (ex: 5) si votre modèle contient plusieurs emplacements sur la même feuille.
                  </p>
                </div>

                {exportFormat === 'png_zip' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nom des fichiers dans le ZIP</label>
                    <input
                      type="text"
                      value={fileNamePattern}
                      onChange={(e) => setFileNamePattern(e.target.value)}
                      placeholder="carte_{index}"
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-400"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Ex: <code className="bg-slate-200 px-1 rounded">carte_{'{index}'}</code> ou <code className="bg-slate-200 px-1 rounded">{'{Prénom}'}</code>
                    </p>
                  </div>
                )}
              </div>

              <button
                onClick={generateImages}
                disabled={!baseImage || excelData.length === 0 || isGenerating}
                className="w-full px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-extrabold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                {isGenerating ? (
                  <span className="flex items-center gap-2">
                    <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></span>
                    Génération en cours...
                  </span>
                ) : (
                  <>
                    <Download className="w-5 h-5" /> 
                    Générer {excelData.length > 0 ? `${totalPagesCount} ${exportFormat === 'pdf' ? 'page(s) PDF' : 'image(s)'}` : ''}
                  </>
                )}
              </button>
            </div>

          </div>

          {/* RIGHT PANEL: PREVIEW & WORKSPACE */}
          <div className="lg:col-span-2">
            <div className="bg-[#F8FBFC] rounded-3xl border-2 border-slate-200 p-4 h-full min-h-[600px] flex flex-col items-center">
              
              <div className="w-full flex justify-between items-center mb-4 flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <h3 className="font-extrabold text-slate-800">Aperçu dynamique</h3>
                  {imageDimensions.width > 0 && (
                    <span className="text-xs bg-slate-200 text-slate-700 font-bold px-2.5 py-1 rounded-full">
                      Résolution carte: {imageDimensions.width} x {imageDimensions.height} px
                    </span>
                  )}
                </div>

                {/* Pagination test preview */}
                {excelData.length > 0 && totalPagesCount > 1 && (
                  <div className="flex items-center gap-2 bg-white px-3 py-1 rounded-xl border border-slate-200 shadow-xs">
                    <button
                      disabled={previewPageIndex <= 0}
                      onClick={() => setPreviewPageIndex(prev => Math.max(0, prev - 1))}
                      className="text-xs font-bold px-2 py-0.5 bg-slate-100 rounded hover:bg-slate-200 disabled:opacity-40"
                    >
                      &lt;
                    </button>
                    <span className="text-xs font-bold text-slate-700">
                      Page {previewPageIndex + 1} / {totalPagesCount}
                    </span>
                    <button
                      disabled={previewPageIndex >= totalPagesCount - 1}
                      onClick={() => setPreviewPageIndex(prev => Math.min(totalPagesCount - 1, prev + 1))}
                      className="text-xs font-bold px-2 py-0.5 bg-slate-100 rounded hover:bg-slate-200 disabled:opacity-40"
                    >
                      &gt;
                    </button>
                  </div>
                )}

                <button
                  onClick={addTextField}
                  disabled={!baseImage}
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white font-extrabold rounded-xl text-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm active:scale-95"
                >
                  <Type className="w-4 h-4" /> + Encart texte
                </button>
              </div>

              {!baseImage ? (
                <div className="flex-1 w-full flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-300 rounded-2xl bg-white/50 p-12">
                  <ImageIcon className="w-16 h-16 mb-4 text-slate-300" />
                  <p className="font-bold text-lg text-slate-600">Importez une image ou un fichier PDF</p>
                  <p className="text-xs text-slate-400 mt-1 text-center max-w-sm">
                    L'image servira de fond et conservera sa résolution originale exacte (ex: 200x200px) lors de l'export.
                  </p>
                </div>
              ) : (() => {
                const isMultiSlotTemplate = textFields.some(f => f.rowOffset > 0);
                const grid = getGridDimensions(rowsPerPage);
                const slotsCount = (!isMultiSlotTemplate && rowsPerPage > 1) ? rowsPerPage : 1;
                const slotScale = (imageDimensions.width > 0 && containerWidth > 0)
                  ? (containerWidth / grid.cols) / imageDimensions.width
                  : previewScale;

                return (
                  <div className="w-full flex justify-center">
                    <div 
                      className={`w-full ${slotsCount > 1 ? 'grid gap-4 p-3 bg-slate-200/50 rounded-2xl border border-slate-300' : ''}`}
                      style={slotsCount > 1 ? { gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))` } : undefined}
                    >
                      {Array.from({ length: slotsCount }).map((_, slot) => {
                        const isInteractiveSlot = slot === 0;
                        const slotRowIndex = previewPageIndex * rowsPerPage + (isMultiSlotTemplate ? 0 : slot);
                        const slotRow = excelData[slotRowIndex];

                        return (
                          <div 
                            key={slot}
                            ref={isInteractiveSlot ? containerRef : undefined}
                            className={`relative w-full overflow-hidden shadow-xl border border-slate-300 bg-white ${slotsCount > 1 ? 'rounded-xl' : ''}`}
                          >
                            {slotsCount > 1 && (
                              <div className="absolute top-1.5 left-1.5 bg-slate-900/80 text-white text-[10px] font-bold px-2 py-0.5 rounded-md z-20 pointer-events-none">
                                Fiche N°{slot + 1} {slotRow ? `(Ligne ${slotRowIndex + 1})` : ''}
                              </div>
                            )}

                            <img 
                              src={baseImage} 
                              alt="Template" 
                              className="w-full h-auto block pointer-events-none select-none" 
                            />
                            
                            {textFields.map(field => {
                              const isSelected = selectedField === field.id && isInteractiveSlot;
                              
                              const targetRowIndex = previewPageIndex * rowsPerPage + (isMultiSlotTemplate ? field.rowOffset : slot);
                              const targetRow = excelData[targetRowIndex];
                              
                              let displayValue = field.text;
                              if (field.mappedColumn) {
                                if (targetRow && targetRow[field.mappedColumn] !== undefined && targetRow[field.mappedColumn] !== null) {
                                  displayValue = String(targetRow[field.mappedColumn]);
                                } else if (excelData.length > 0) {
                                  displayValue = `[${field.mappedColumn}]`;
                                } else {
                                  displayValue = `{${field.mappedColumn}}`;
                                }
                              }

                              const scaledFontSize = Math.max(8, field.fontSize * slotScale);

                              let transformX = '-50%';
                              if (field.textAlign === 'left') transformX = '0%';
                              if (field.textAlign === 'right') transformX = '-100%';

                              return (
                                <div
                                  key={field.id}
                                  onMouseDown={isInteractiveSlot ? (e) => handleMouseDown(field.id, e) : undefined}
                                  className={`absolute ${isInteractiveSlot ? 'cursor-move' : 'pointer-events-none'} ${isSelected ? 'ring-2 ring-sky-500 ring-offset-2' : isInteractiveSlot ? 'hover:ring-2 hover:ring-slate-300 hover:ring-offset-2' : ''} select-none transition-shadow z-10 px-1 py-0.5 rounded`}
                                  style={{
                                    left: `${field.x}%`,
                                    top: `${field.y}%`,
                                    transform: `translate(${transformX}, -50%)`,
                                    color: field.color,
                                    fontSize: `${scaledFontSize}px`,
                                    fontFamily: field.fontFamily,
                                    fontWeight: 'bold',
                                    textAlign: field.textAlign,
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {/* Field Text Value */}
                                  <span style={{
                                    textShadow: `
                                      -1px -1px 0 rgba(255,255,255,0.8),  
                                       1px -1px 0 rgba(255,255,255,0.8),
                                      -1px  1px 0 rgba(255,255,255,0.8),
                                       1px  1px 0 rgba(255,255,255,0.8)
                                    `
                                  }}>
                                    {displayValue}
                                  </span>

                                  {/* Field Identifier Tag Badge */}
                                  {field.name && isInteractiveSlot && (
                                    <span 
                                      className={`absolute -top-5 left-0 px-2 py-0.5 rounded-md text-[10px] font-sans font-extrabold tracking-wide whitespace-nowrap shadow-sm border transition-all pointer-events-none z-20 flex items-center gap-1 ${
                                        isSelected 
                                          ? 'bg-sky-600 text-white border-sky-400 shadow-sky-200' 
                                          : 'bg-slate-900 text-slate-100 border-slate-700'
                                      }`}
                                      style={{ textShadow: 'none', color: '#ffffff' }}
                                    >
                                      {field.name}
                                    </span>
                                  )}

                                  {/* Move Drag Handle */}
                                  {isSelected && (
                                    <div 
                                      className="absolute -top-5 -right-6 bg-white shadow-md border border-slate-200 p-1 rounded-full text-slate-600 hover:text-sky-600 cursor-move z-20"
                                      style={{ textShadow: 'none' }}
                                    >
                                      <Move className="w-3.5 h-3.5" />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
              
              {baseImage && textFields.length === 0 && (
                <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3 w-full animate-fade-in">
                  <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-amber-800 text-sm">Modèle chargé !</h4>
                    <p className="text-amber-700 text-xs mt-1">
                      Cliquez sur <strong>"+ Encart texte"</strong> pour ajouter des zones de texte personnalisées. Vous pourrez les déplacer avec la souris et les connecter à vos colonnes Excel.
                    </p>
                  </div>
                </div>
              )}
              
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
