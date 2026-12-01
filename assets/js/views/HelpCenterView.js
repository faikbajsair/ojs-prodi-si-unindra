import { UiComponents } from './UiComponents.js';

/**
 * Pusat Bantuan (Help Center Modal) ramah pemula untuk Dosen, Mahasiswa, dan Reviewer
 */
export class HelpCenterView {
  static open(config = {}) {
    const templateUrl = config.template_doc_url || '#';
    const contactEmail = config.contact_email || 'jurnal.si@unindra.ac.id';

    const bodyHtml = `
      <div class="space-y-6">
        <!-- Tab Navigasi Help Center -->
        <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3" id="help-tabs">
          <button type="button" data-help-tab="alur" class="help-tab-btn px-4 py-2 rounded-lg text-sm font-bold bg-cms-secondary text-white">1. Alur Submit Jurnal</button>
          <button type="button" data-help-tab="reviewer" class="help-tab-btn px-4 py-2 rounded-lg text-sm font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200">2. Panduan Reviewer</button>
          <button type="button" data-help-tab="faq" class="help-tab-btn px-4 py-2 rounded-lg text-sm font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200">3. FAQ Pemula</button>
        </div>

        <!-- Panel 1: Alur Submit -->
        <div data-help-panel="alur" class="space-y-4">
          <div class="bg-cms-primary-soft border border-cms-primary/50 rounded-xl p-4">
            <h4 class="font-bold text-cms-secondary text-sm mb-1">Baru Pertama Kali Submit Jurnal? Jangan Khawatir!</h4>
            <p class="text-xs text-slate-700 leading-relaxed">
              Ikuti 5 langkah mudah di bawah ini. Seluruh proses dari pengiriman hingga terbitnya LoA dan publikasi dapat dipantau secara transparan melalui Visual Status Tracker.
            </p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${[
              ['Langkah 1: Unduh Template', 'Sesuaikan naskah penelitian Anda dengan format Template Jurnal resmi (.docx) dan hapus identitas penulis di isi naskah (untuk Double-Blind Review).'],
              ['Langkah 2: Daftar / Login', 'Klik tombol Login / Daftar di pojok kanan atas. Mahasiswa dan Dosen dapat mendaftar mandiri sebagai Penulis (Author).'],
              ['Langkah 3: Submit via Wizard 3 Langkah', 'Di Dashboard Penulis, buka menu "Submit Naskah Baru": isi Metadata -> Upload file .docx/.pdf -> Konfirmasi & Kirim.'],
              ['Langkah 4: Pantau Review & Revisi', 'Jika status berubah menjadi "Revisi Diperlukan", baca catatan reviewer lalu unggah file revisi langsung dari kartu naskah Anda.'],
              ['Langkah 5: Unduh LoA Resmi & Terbit', 'Saat status "Accepted", tombol "Unduh LoA (PDF)" otomatis aktif! Artikel kemudian akan diterbitkan pada Volume/Nomor terbaru.']
            ]
              .map(
                ([title, desc]) => `
                <div class="p-3.5 rounded-xl border border-slate-200 bg-white">
                  <div class="font-bold text-sm text-cms-secondary mb-1">${title}</div>
                  <p class="text-xs text-slate-600 leading-relaxed">${desc}</p>
                </div>`
              )
              .join('')}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
            <a href="${UiComponents.escapeHtml(templateUrl)}" target="_blank" rel="noopener" class="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold btn-accent-cms">
              Unduh Template Jurnal (.docx)
            </a>
            <span class="text-xs text-slate-500">Bantuan Redaksi: <a href="mailto:${UiComponents.escapeHtml(contactEmail)}" class="font-semibold text-cms-secondary underline">${UiComponents.escapeHtml(contactEmail)}</a></span>
          </div>
        </div>

        <!-- Panel 2: Panduan Reviewer -->
        <div data-help-panel="reviewer" class="hidden space-y-4">
          <div class="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <h4 class="font-bold text-amber-900 text-sm mb-1">Prinsip Double-Blind Peer Review</h4>
            <p class="text-xs text-amber-800 leading-relaxed">
              Sistem otomatis menyembunyikan nama, email, dan afiliasi penulis di Dashboard Reviewer. Sebaliknya, penulis tidak akan mengetahui identitas Reviewer demi menjaga objektivitas akreditasi SINTA/ARJUNA.
            </p>
          </div>
          <ol class="list-decimal list-inside space-y-2.5 text-sm text-slate-700">
            <li>Masuk ke menu <strong>Tugas Review (Double-Blind)</strong> di sidebar kiri.</li>
            <li>Unduh & baca naskah, lalu klik tombol <strong>Mulai / Isi Penilaian</strong>.</li>
            <li>Pilih salah satu rekomendasi: <em>Accept, Minor Revision, Major Revision,</em> atau <em>Reject</em>.</li>
            <li>Isi <strong>Catatan untuk Penulis</strong> (bersifat konstruktif) dan <strong>Catatan Rahasia untuk Editor</strong>.</li>
            <li>Setelah klik <strong>Kirim Hasil Review</strong>, tombol <strong>Unduh E-Sertifikat Reviewer (PDF)</strong> langsung tersedia otomatis!</li>
          </ol>
        </div>

        <!-- Panel 3: FAQ -->
        <div data-help-panel="faq" class="hidden space-y-3">
          ${[
            ['Berapa batas maksimal skor plagiasi (Turnitin)?', 'Naskah yang diterima di Jurnal Sistem Informasi UNINDRA idealnya memiliki tingkat kemiripan (similarity index) maksimal 20% sesuai standar akreditasi SINTA.'],
            ['Format file apa saja yang bisa diunggah?', 'Untuk pengiriman awal & revisi disarankan format Microsoft Word (.docx) atau PDF (.pdf) dengan ukuran maksimal 8 MB.'],
            ['Bagaimana cara mendapatkan LoA (Letter of Acceptance)?', 'LoA tidak perlu diminta manual lewat WhatsApp. Begitu Editor/Kaprodi mengubah status naskah Anda menjadi Accepted, tombol "Unduh LoA Resmi (PDF)" akan langsung muncul di Dashboard Penulis.'],
            ['Apakah dosen bisa menjadi Reviewer sekaligus Penulis?', 'Bisa. Silakan hubungi Kaprodi (Bu Za\'imatun) atau Sekprodi (Bu Dwi Marlina) untuk pengaturan peran melalui menu Manajemen Pengguna.']
          ]
            .map(
              ([q, a]) => `
              <details class="group border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 open:bg-white">
                <summary class="font-bold text-sm text-cms-secondary cursor-pointer list-none flex items-center justify-between">
                  <span>${q}</span>
                  <span class="text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                </summary>
                <p class="mt-2 text-xs text-slate-600 leading-relaxed">${a}</p>
              </details>`
            )
            .join('')}
        </div>
      </div>
    `;

    UiComponents.openModal({
      title: 'Pusat Bantuan & Panduan OJS (Anti-Bingung)',
      bodyHtml,
      size: 'max-w-3xl',
      onMount: (root) => {
        const tabs = root.querySelectorAll('.help-tab-btn');
        const panels = root.querySelectorAll('[data-help-panel]');
        tabs.forEach((btn) => {
          btn.addEventListener('click', () => {
            const target = btn.dataset.helpTab;
            tabs.forEach((b) => {
              const active = b.dataset.helpTab === target;
              b.className = `help-tab-btn px-4 py-2 rounded-lg text-sm font-semibold transition ${
                active ? 'bg-cms-secondary text-white font-bold' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`;
            });
            panels.forEach((p) => {
              p.classList.toggle('hidden', p.dataset.helpPanel !== target);
            });
          });
        });
      }
    });
  }
}
