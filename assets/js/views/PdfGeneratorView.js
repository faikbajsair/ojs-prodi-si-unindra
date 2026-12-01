import { APP_CONFIG } from '../config.js';
import { UiComponents } from './UiComponents.js';

/**
 * Generator PDF Otomatis Siap Cetak:
 * 1. LoA (Letter of Acceptance) resmi dengan Kop Surat UNINDRA / White-Label CMS
 * 2. E-Sertifikat Reviewer (Landscape elegan)
 */
export class PdfGeneratorView {
  /**
   * Pratinjau & Unduh PDF LoA (Letter of Acceptance)
   */
  static openLoAModal(submission, config) {
    const cfg = { ...APP_CONFIG.DEFAULT_CMS, ...config };
    const todayStr = UiComponents.formatDate(new Date().toISOString());
    const year = new Date().getFullYear();
    const loaNumber = `No. ${String(submission.id || '000').replace(/[^A-Z0-9]/g, '').slice(-6)}/LoA/SemnasRistekSI/${year}`;
    const logoSrc = (cfg.logo_url && !String(cfg.logo_url).includes('logo-unindra-default.svg')) ? cfg.logo_url : APP_CONFIG.DEFAULT_CMS.logo_url;

    const documentHtml = `
      <div id="printable-document" class="bg-white text-slate-900 p-8 sm:p-10 mx-auto border border-slate-200 shadow-sm" style="max-width: 794px; font-family: 'Times New Roman', Georgia, serif;">
        <!-- KOP SURAT RESMI -->
        <div class="flex items-center gap-5 pb-4 border-b-4 border-double" style="border-color: ${UiComponents.escapeHtml(cfg.secondary_color)};">
          <img src="${UiComponents.escapeHtml(logoSrc)}" alt="Logo Institusi" class="w-20 h-20 object-contain shrink-0" crossorigin="anonymous" />
          <div class="flex-1 text-center">
            <div class="text-xs font-bold uppercase tracking-widest" style="color: ${UiComponents.escapeHtml(cfg.secondary_color)};">
              ${UiComponents.escapeHtml(cfg.institution_name)}
            </div>
            <div class="text-sm font-bold uppercase mt-0.5">
              ${UiComponents.escapeHtml(cfg.department_name || 'Program Studi Sistem Informasi')}
            </div>
            <div class="text-lg font-extrabold mt-0.5" style="color: ${UiComponents.escapeHtml(cfg.secondary_color)};">
              ${UiComponents.escapeHtml(cfg.site_name)}
            </div>
            <div class="text-[11px] text-slate-600 mt-1">
              ${UiComponents.escapeHtml(cfg.editorial_address)} | Email: ${UiComponents.escapeHtml(cfg.contact_email)}
            </div>
            <div class="text-[11px] font-semibold text-slate-700">
              ${UiComponents.escapeHtml(cfg.issn_online)} &bull; ${UiComponents.escapeHtml(cfg.issn_print)}
            </div>
          </div>
        </div>

        <!-- JUDUL SURAT -->
        <div class="text-center my-7">
          <h2 class="text-xl font-bold uppercase tracking-wide underline underline-offset-4">LETTER OF ACCEPTANCE (LoA)</h2>
          <p class="text-sm font-semibold mt-1.5 text-slate-700">Nomor: ${UiComponents.escapeHtml(loaNumber)}</p>
        </div>

        <!-- ISI SURAT -->
        <div class="space-y-4 text-sm leading-relaxed text-justify">
          <p>Dengan hormat,</p>
          <p>
            Dewan Redaksi <strong>${UiComponents.escapeHtml(cfg.site_name)}</strong>, ${UiComponents.escapeHtml(cfg.institution_name)}, dengan ini menyatakan bahwa naskah artikel ilmiah di bawah ini telah melalui proses evaluasi redaksi dan <em>Double-Blind Peer Review</em> serta dinyatakan <strong>DITERIMA (ACCEPTED)</strong> untuk dipublikasikan:
          </p>

          <table class="w-full text-sm border border-slate-300 my-4" style="border-collapse: collapse;">
            <tbody>
              <tr class="border-b border-slate-300">
                <td class="py-2.5 px-3 font-bold bg-slate-50 w-44">ID Naskah</td>
                <td class="py-2.5 px-3 font-mono">${UiComponents.escapeHtml(submission.id)}</td>
              </tr>
              <tr class="border-b border-slate-300">
                <td class="py-2.5 px-3 font-bold bg-slate-50">Judul Artikel</td>
                <td class="py-2.5 px-3 font-bold">${UiComponents.escapeHtml(submission.title)}</td>
              </tr>
              <tr class="border-b border-slate-300">
                <td class="py-2.5 px-3 font-bold bg-slate-50">Penulis</td>
                <td class="py-2.5 px-3">${UiComponents.escapeHtml(submission.author_name || '-')}</td>
              </tr>
              <tr class="border-b border-slate-300">
                <td class="py-2.5 px-3 font-bold bg-slate-50">Afiliasi</td>
                <td class="py-2.5 px-3">${UiComponents.escapeHtml(submission.author_affiliation || cfg.institution_name)}</td>
              </tr>
              <tr class="border-b border-slate-300">
                <td class="py-2.5 px-3 font-bold bg-slate-50">Kata Kunci</td>
                <td class="py-2.5 px-3 italic">${UiComponents.escapeHtml(submission.keywords || '-')}</td>
              </tr>
              <tr>
                <td class="py-2.5 px-3 font-bold bg-slate-50">Status & Tanggal</td>
                <td class="py-2.5 px-3"><strong class="text-emerald-700">ACCEPTED</strong> &mdash; Diterbitkan pada ${UiComponents.escapeHtml(todayStr)}</td>
              </tr>
            </tbody>
          </table>

          <p>
            Demikian surat keterangan penerimaan naskah (<em>Letter of Acceptance</em>) ini diterbitkan secara resmi melalui Sistem OJS untuk dapat dipergunakan sebagaimana mestinya (keperluan kelulusan, pelaporan BKD/SISTER, maupun administrasi akademik lainnya).
          </p>
        </div>

        <!-- BLOK TANDA TANGAN -->
        <div class="grid grid-cols-2 gap-6 mt-10 text-sm">
          <div>
            <p class="mb-1">Mengetahui,</p>
            <p class="font-bold">${UiComponents.escapeHtml(cfg.loa_managing_title || 'Managing Editor')}</p>
            <div class="h-20 flex items-center">
              <div class="inline-block border-2 border-dashed px-3 py-1.5 rounded text-[11px] font-sans" style="border-color: ${UiComponents.escapeHtml(cfg.secondary_color)}; color: ${UiComponents.escapeHtml(cfg.secondary_color)};">
                TERVERIFIKASI DIGITAL<br/>OJS ${UiComponents.escapeHtml(submission.id)}
              </div>
            </div>
            <p class="font-bold underline">${UiComponents.escapeHtml(cfg.loa_managing_name || 'Bu Dwi Marlina')}</p>
          </div>
          <div class="text-right">
            <p class="mb-1">Jakarta, ${UiComponents.escapeHtml(todayStr)}</p>
            <p class="font-bold">${UiComponents.escapeHtml(cfg.loa_signatory_title || 'Editor-in-Chief')}</p>
            <div class="h-20 flex items-center justify-end">
              <div class="inline-block border-2 px-3 py-1.5 rounded text-[11px] font-sans text-center" style="border-color: ${UiComponents.escapeHtml(cfg.accent_color)}; background: #FFFDF5;">
                <span class="font-bold" style="color: ${UiComponents.escapeHtml(cfg.secondary_color)};">E-SIGNED OFFICIAL</span><br/>
                <span class="text-[10px] text-slate-600">${UiComponents.escapeHtml(loaNumber)}</span>
              </div>
            </div>
            <p class="font-bold underline">${UiComponents.escapeHtml(cfg.loa_signatory_name || "Bu Za'imatun")}</p>
          </div>
        </div>
      </div>
    `;

    this._openPrintableModal(
      'Pratinjau & Unduh LoA (Letter of Acceptance)',
      documentHtml,
      `LoA_${submission.id}.pdf`,
      'portrait'
    );
  }

  /**
   * Pratinjau & Unduh E-Sertifikat Reviewer
   */
  static openReviewerCertificateModal(review, reviewerUser, config) {
    const cfg = { ...APP_CONFIG.DEFAULT_CMS, ...config };
    const dateStr = UiComponents.formatDate(review.reviewed_at || new Date().toISOString());
    const certNumber = `CERT-REV/${String(review.id || '001').replace(/[^A-Z0-9]/g, '').slice(-6)}/${new Date().getFullYear()}`;
    const logoSrc = (cfg.logo_url && !String(cfg.logo_url).includes('logo-unindra-default.svg')) ? cfg.logo_url : APP_CONFIG.DEFAULT_CMS.logo_url;

    const documentHtml = `
      <div id="printable-document" class="bg-white text-slate-900 mx-auto relative overflow-hidden" style="max-width: 960px; border: 12px solid ${UiComponents.escapeHtml(cfg.secondary_color)}; padding: 36px 44px; font-family: Georgia, serif;">
        <div style="border: 3px solid ${UiComponents.escapeHtml(cfg.accent_color)}; padding: 30px 36px; position: relative;">
          <!-- Header -->
          <div class="flex items-center justify-between gap-4 mb-6">
            <img src="${UiComponents.escapeHtml(logoSrc)}" alt="Logo" class="w-16 h-16 object-contain" crossorigin="anonymous" />
            <div class="text-center flex-1">
              <div class="text-xs font-sans font-bold uppercase tracking-[0.22em]" style="color: ${UiComponents.escapeHtml(cfg.secondary_color)};">
                ${UiComponents.escapeHtml(cfg.institution_name)}
              </div>
              <div class="text-base font-sans font-extrabold mt-0.5" style="color: ${UiComponents.escapeHtml(cfg.secondary_color)};">
                ${UiComponents.escapeHtml(cfg.site_name)}
              </div>
              <div class="text-[11px] font-sans text-slate-500">${UiComponents.escapeHtml(cfg.issn_online)} &bull; ${UiComponents.escapeHtml(cfg.issn_print)}</div>
            </div>
            <div class="w-16 text-right text-[10px] font-sans text-slate-500 font-mono">
              ${UiComponents.escapeHtml(certNumber)}
            </div>
          </div>

          <!-- Title -->
          <div class="text-center my-5">
            <div class="text-3xl font-extrabold uppercase tracking-[0.16em]" style="color: ${UiComponents.escapeHtml(cfg.secondary_color)};">
              SERTIFIKAT PENGHARGAAN
            </div>
            <div class="text-xs font-sans uppercase tracking-[0.25em] mt-1 font-bold" style="color: #B45309;">
              CERTIFICATE OF APPRECIATION &mdash; PEER REVIEWER
            </div>
          </div>

          <div class="text-center space-y-3 my-6">
            <p class="text-sm italic text-slate-600">Dengan penuh rasa hormat diberikan kepada:</p>
            <div class="text-2xl sm:text-3xl font-bold pb-2 inline-block border-b-2 px-8" style="color: ${UiComponents.escapeHtml(cfg.secondary_color)}; border-color: ${UiComponents.escapeHtml(cfg.accent_color)};">
              ${UiComponents.escapeHtml(reviewerUser?.full_name || review.reviewer_name || 'Mitra Bestari')}
            </div>
            <p class="text-xs font-sans text-slate-500">
              ${UiComponents.escapeHtml(reviewerUser?.affiliation || cfg.institution_name)}
              ${reviewerUser?.nidn_or_orcid ? ` &bull; NIDN/ORCID: ${UiComponents.escapeHtml(reviewerUser.nidn_or_orcid)}` : ''}
            </p>
            <p class="text-sm max-w-2xl mx-auto leading-relaxed pt-2">
              Atas kontribusi ilmiah dan dedikasinya sebagai <strong>Mitra Bestari (Peer Reviewer)</strong> dalam menelaah naskah berjudul:
            </p>
            <p class="text-sm font-bold italic max-w-2xl mx-auto px-4 py-2 rounded-lg bg-slate-50 border border-slate-200">
              "${UiComponents.escapeHtml(review.manuscript_title || '-')}"
            </p>
          </div>

          <!-- Footer TTD -->
          <div class="flex items-end justify-between mt-8 pt-4 border-t border-slate-200 text-xs font-sans">
            <div>
              <div class="font-semibold text-slate-600">Tanggal Penilaian:</div>
              <div class="font-bold text-slate-800">${UiComponents.escapeHtml(dateStr)}</div>
              <div class="text-[10px] text-slate-500 mt-1">ID Review: ${UiComponents.escapeHtml(review.id)}</div>
            </div>
            <div class="text-center">
              <div class="text-slate-600">Jakarta, ${UiComponents.escapeHtml(dateStr)}</div>
              <div class="font-bold mt-0.5" style="color: ${UiComponents.escapeHtml(cfg.secondary_color)};">
                ${UiComponents.escapeHtml(cfg.loa_signatory_title || 'Editor-in-Chief')}
              </div>
              <div class="my-3 inline-block px-3 py-1 rounded border text-[10px] font-bold" style="border-color: ${UiComponents.escapeHtml(cfg.primary_color)}; color: ${UiComponents.escapeHtml(cfg.secondary_color)};">
                VERIFIED DIGITAL CERTIFICATE
              </div>
              <div class="font-bold underline text-sm">${UiComponents.escapeHtml(cfg.loa_signatory_name || "Bu Za'imatun")}</div>
            </div>
          </div>
        </div>
      </div>
    `;

    this._openPrintableModal(
      'E-Sertifikat Mitra Bestari (Reviewer)',
      documentHtml,
      `Sertifikat_Reviewer_${review.id}.pdf`,
      'landscape'
    );
  }

  static _openPrintableModal(title, documentHtml, filename, orientation = 'portrait') {
    const bodyHtml = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span class="text-xs text-slate-600">Dokumen siap diunduh dalam format PDF resmi atau dicetak langsung.</span>
          <div class="flex items-center gap-2">
            <button type="button" id="btn-print-native" class="px-3.5 py-2 rounded-lg text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-100">
              Cetak / Print
            </button>
            <button type="button" id="btn-download-pdf" class="px-4 py-2 rounded-lg text-xs font-bold btn-accent-cms">
              Unduh File PDF
            </button>
          </div>
        </div>
        <div class="overflow-x-auto bg-slate-100 p-3 rounded-xl">
          ${documentHtml}
        </div>
      </div>
    `;

    UiComponents.openModal({
      title,
      bodyHtml,
      size: orientation === 'landscape' ? 'max-w-5xl' : 'max-w-4xl',
      onMount: (root) => {
        root.querySelector('#btn-print-native').addEventListener('click', () => {
          window.print();
        });

        root.querySelector('#btn-download-pdf').addEventListener('click', async () => {
          const el = root.querySelector('#printable-document');
          if (typeof window.html2pdf === 'function') {
            UiComponents.setLoading(true, 'Menyiapkan file PDF...');
            try {
              await window
                .html2pdf()
                .set({
                  margin: 8,
                  filename,
                  image: { type: 'jpeg', quality: 0.98 },
                  html2canvas: { scale: 2, useCORS: true },
                  jsPDF: { unit: 'mm', format: 'a4', orientation }
                })
                .from(el)
                .save();
              UiComponents.showToast(`File ${filename} berhasil diunduh!`, 'success');
            } catch {
              UiComponents.showToast('Menggunakan mode cetak browser untuk menyimpan PDF.', 'info');
              window.print();
            } finally {
              UiComponents.setLoading(false);
            }
          } else {
            window.print();
          }
        });
      }
    });
  }
}
