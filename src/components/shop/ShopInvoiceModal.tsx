import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  ShopInvoiceData,
  downloadInvoiceHtmlFile,
  formatInvoiceDateFr,
} from '../../utils/shopInvoiceGenerator';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../common/ChristmasThemeDecor';
import { useSiteTheme } from '../../utils/siteTheme';

interface ShopInvoiceModalProps {
  invoice: ShopInvoiceData | null;
  onClose: () => void;
}

export const ShopInvoiceModal: React.FC<ShopInvoiceModalProps> = ({
  invoice,
  onClose,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';

  if (!invoice) return null;

  const handlePrintPdf = () => {
    document.body.classList.add('sk-printing-invoice');
    const cleanup = () => {
      document.body.classList.remove('sk-printing-invoice');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 60);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto font-postal-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl bg-[#FAF7F2] border-2 border-[#E6C5C8] rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[93vh] flex flex-col relative">
        {isNoel && (
          <>
            <CandyCaneRibbonTrim className="shrink-0" />
            <HollySprigCorner className="top-2 right-2 !w-8 !h-8 z-20 pointer-events-none" />
          </>
        )}
        {/* TOP ACTION BAR */}
        <div className={`px-5 py-3.5 bg-white border-b border-[#E5DDD0] flex flex-wrap items-center justify-between gap-2 shrink-0 ${isNoel ? 'pr-12' : ''}`}>
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#B82E3D]" />
            <span className="font-postal-mono text-xs sm:text-sm font-bold text-[#1E1B18]">
              {invoice.invoiceNumber}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-3.5 py-2 bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => downloadInvoiceHtmlFile(invoice)}
              className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#B82E3D]" />
              <span>Télécharger (.html)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la facture"
              className="p-2 rounded-xl border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-[#5C534A] hover:text-[#1E1B18] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* PRINTABLE PAPER INVOICE CONTENT */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div
            id="sk-invoice-print-root"
            className="bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xs text-[#1E1B18]"
          >
            {invoice.isTest && (
              <div className="p-3 bg-amber-50 border border-dashed border-amber-300 rounded-xl text-xs font-bold text-amber-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>FACTURE DE SIMULATION SANDBOX (TEST) — AUCUN DÉBIT RÉEL EFFECTUÉ</span>
              </div>
            )}

            {/* SELLER & INVOICE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-[#E5DDD0]">
              <div className="space-y-1 text-xs text-[#5C534A]">
                <p className="font-editorial text-xl font-bold text-[#21463A]">
                  {invoice.seller.brandName}
                </p>
                <p className="font-semibold text-[#1E1B18]">{invoice.seller.legalName}</p>
                <p>{invoice.seller.legalStatus}</p>
                <p className="font-postal-mono text-[11px] tabular-nums">
                  SIRET : {invoice.seller.siret} · SIREN : {invoice.seller.siren}
                </p>
                <p>{invoice.seller.address}</p>
                <p>
                  {invoice.seller.email} · {invoice.seller.website}
                </p>
              </div>

              <div className="sm:text-right space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#B82E3D]">
                  Facture {invoice.isPaid ? 'acquittée' : 'en attente'}
                </p>
                <p className="font-postal-mono text-lg sm:text-xl font-black text-[#1E1B18]">
                  {invoice.invoiceNumber}
                </p>
                <p className="text-xs text-[#5C534A]">
                  Émise le{' '}
                  <strong className="text-[#1E1B18]">
                    {formatInvoiceDateFr(invoice.issuedAt)}
                  </strong>
                </p>
                <p className="text-xs text-[#5C534A]">
                  Référence :{' '}
                  <strong className="font-postal-mono text-[#1E1B18]">
                    {invoice.sourceReference}
                  </strong>
                </p>
              </div>
            </div>

            {/* BUYER & DELIVERY DETAILS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-4 text-xs">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C534A]">
                  Facturé à
                </p>
                <p className="font-bold text-sm text-[#1E1B18]">{invoice.buyer.fullName}</p>
                <p>{invoice.buyer.addressLine1}</p>
                {invoice.buyer.addressLine2 && <p>{invoice.buyer.addressLine2}</p>}
                <p>
                  {invoice.buyer.postalCode} {invoice.buyer.city} ({invoice.buyer.countryCode})
                </p>
                <p className="text-[#5C534A]">{invoice.buyer.email}</p>
              </div>

              <div className="space-y-1 sm:text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C534A]">
                  Moyen de règlement
                </p>
                <p className="font-semibold text-[#1E1B18] inline-flex sm:justify-end items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>{invoice.paymentProviderLabel}</span>
                </p>
                {invoice.paymentTransactionRef && (
                  <p className="font-postal-mono text-[11px] text-[#5C534A]">
                    Transaction : {invoice.paymentTransactionRef}
                  </p>
                )}
                {invoice.paidAt && (
                  <p className="text-[#5C534A]">
                    Payée le {formatInvoiceDateFr(invoice.paidAt)}
                  </p>
                )}
                {invoice.deliverySummary && (
                  <p className="font-semibold text-[#B82E3D] pt-1">{invoice.deliverySummary}</p>
                )}
              </div>
            </div>

            {/* LINE ITEMS */}
            <div className="border border-[#E5DDD0] rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EEF6F3] text-[#21463A] border-b border-[#D4E0DC]">
                  <tr>
                    <th className="p-3 font-bold">Désignation</th>
                    <th className="p-3 font-bold text-center w-16">Qté</th>
                    <th className="p-3 font-bold text-right w-28">Prix unit.</th>
                    <th className="p-3 font-bold text-right w-28">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DDD0]">
                  {invoice.lines.map((line, i) => (
                    <tr key={i}>
                      <td className="p-3">
                        <p className="font-semibold text-[#1E1B18]">{line.label}</p>
                        {line.sublabel && (
                          <p className="text-[11px] text-[#5C534A] mt-0.5">{line.sublabel}</p>
                        )}
                      </td>
                      <td className="p-3 text-center tabular-nums">{line.quantity}</td>
                      <td className="p-3 text-right tabular-nums whitespace-nowrap">
                        {formatPriceCents(line.unitPriceCents, invoice.currency)}
                      </td>
                      <td className="p-3 text-right font-bold tabular-nums whitespace-nowrap">
                        {formatPriceCents(line.totalCents, invoice.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* TOTALS */}
            <div className="sm:max-w-xs sm:ml-auto space-y-1.5 text-xs">
              <div className="flex justify-between gap-2 text-[#5C534A]">
                <span>Sous-total</span>
                <span className="tabular-nums">
                  {formatPriceCents(invoice.subtotalCents, invoice.currency)}
                </span>
              </div>
              {invoice.discountCents > 0 && (
                <div className="flex justify-between gap-2 text-[#21463A] font-semibold">
                  <span>
                    Remise{invoice.promoCode ? ` (${invoice.promoCode})` : ''}
                  </span>
                  <span className="tabular-nums">
                    −{formatPriceCents(invoice.discountCents, invoice.currency)}
                  </span>
                </div>
              )}
              {invoice.shippingLabel && (
                <div className="flex justify-between gap-2 text-[#5C534A]">
                  <span>{invoice.shippingLabel}</span>
                  <span className="tabular-nums">
                    {invoice.shippingCents > 0
                      ? formatPriceCents(invoice.shippingCents, invoice.currency)
                      : 'Inclus'}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2 pt-2 border-t-2 border-[#21463A] font-editorial text-base font-bold text-[#21463A]">
                <span>Total TTC réglé</span>
                <span className="tabular-nums">
                  {formatPriceCents(invoice.totalCents, invoice.currency)}
                </span>
              </div>
              {invoice.refundedCents > 0 && (
                <div className="flex justify-between gap-2 text-[#B82E3D] font-bold">
                  <span>Montant remboursé</span>
                  <span className="tabular-nums">
                    −{formatPriceCents(invoice.refundedCents, invoice.currency)}
                  </span>
                </div>
              )}
            </div>

            {/* LEGAL MICRO-ENTREPRISE VAT FOOTER */}
            <div className="pt-4 border-t border-[#E5DDD0] text-[11px] text-[#5C534A] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="font-bold text-[#1E1B18]">{invoice.seller.vatRegime}</p>
              <p>Merci pour ta confiance · {invoice.seller.brandName}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
