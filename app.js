/**
 * Sampath Bakery Label Studio — App Logic (Offline-First Native-Style PWA)
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'sampath_bakery_label_studio_v2';

  const GRID_PRESETS = {
    '2x7': { cols: 2, rows: 7, perPage: 14 },
    '2x8': { cols: 2, rows: 8, perPage: 16 },
    '2x6': { cols: 2, rows: 6, perPage: 12 }
  };

  const VIEW_META = {
    home: {
      title: 'මුල් පිටුව',
      subtitle: 'ඔබේ නිෂ්පාදන ලේබල් කළමනාකරණය කරන්න'
    },
    edit: {
      title: 'වෙනස් කරන්න',
      subtitle: 'මිල, දින, කාණ්ඩ අංකය සහ අඩංගු ද්‍රව්‍ය සංස්කරණය කරන්න'
    },
    barcode: {
      title: 'බාර්කෝඩ්',
      subtitle: 'FoodCity / Supermarket සඳහා Unique Barcode කළමනාකරණය'
    },
    print: {
      title: 'Print / PDF',
      subtitle: 'A4 කොළය පරීක්ෂා කර PDF බාගන්න හෝ කෙලින්ම Print කරන්න'
    }
  };

  const THEME_LABELS = {
    bw: 'B&W',
    color: 'Color',
    amber: 'Kraft'
  };

  function createDefaultState() {
    return {
      activeProductId: 'saw-boruwa',
      nextBarcodeSeq: 6,
      settings: {
        grid: '2x7',
        theme: 'bw',
        printMode: 'single',
        pages: 1,
        showLogo: true,
        cutLines: true,
        blankDates: true,
        uniquePerLabel: false,
        serialStart: 0,
        zoom: 'fit'
      },
      mixCounts: {
        'saw-boruwa': 7,
        'gnanakatha': 7
      },
      products: [
        {
          id: 'saw-boruwa',
          nameSi: 'සව් බොරුවා',
          nameEn: 'Saw Boruwa',
          price: '120',
          pieces: '',
          batch: '0005',
          reg: 'ගා/7/8536',
          mfgDate: '',
          expDate: '',
          ingredients: 'සව්, සීනි, පොල්, බිස්කට් කුඩු, ලුණු',
          business: 'සම්පත් බේකරිය, කොතාවල, වදුරඹ',
          phone: '',
          barcodeFormat: 'EAN13',
          barcodeValue: BakeryBarcode.generateUniqueEAN13(5)
        },
        {
          id: 'gnanakatha',
          nameSi: 'ඥානකතා',
          nameEn: 'Gnanakatha',
          price: '120',
          pieces: '05',
          batch: '0004',
          reg: 'ගා/7/8536',
          mfgDate: '',
          expDate: '',
          ingredients: 'පිටි, සීනි, මාගරින්, බේකින් පවුඩර්, ලුණු',
          business: 'සම්පත් බේකරිය, කොතාවල, වදුරඹ',
          phone: '',
          barcodeFormat: 'EAN13',
          barcodeValue: BakeryBarcode.generateUniqueEAN13(4)
        }
      ]
    };
  }

  let state = loadState();
  let currentView = 'home';
  let deferredInstallPrompt = null;

  // ---- Helpers ----
  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const def = createDefaultState();
      if (!Array.isArray(parsed.products) || !parsed.products.length) return def;
      return {
        ...def,
        ...parsed,
        settings: { ...def.settings, ...(parsed.settings || {}) },
        mixCounts: { ...(parsed.mixCounts || {}) }
      };
    } catch {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  function getActiveProduct() {
    return state.products.find((p) => p.id === state.activeProductId) || state.products[0];
  }

  function formatDisplayDate(iso) {
    if (!iso) return '';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function formatPrice(val) {
    const num = parseFloat(val);
    if (isNaN(num)) return String(val || '0');
    return Number.isInteger(num) ? `${num}` : num.toFixed(2);
  }

  function getResolvedBarcode(product, serialOffset) {
    const fmt = product.barcodeFormat || 'EAN13';
    if (fmt === 'EAN13') {
      const digits = String(product.barcodeValue || '').replace(/\D/g, '');
      let base12 = digits.slice(0, 12).padStart(12, '0');
      if (serialOffset > 0) {
        const prefix = base12.slice(0, 7);
        const seqNum = (parseInt(base12.slice(7), 10) + serialOffset) % 100000;
        base12 = prefix + String(seqNum).padStart(5, '0');
      }
      return base12 + BakeryBarcode.computeEAN13CheckDigit(base12);
    }
    const base = String(product.barcodeValue || product.batch || 'SB-0001').trim();
    if (serialOffset > 0) {
      return `${base}-${String(serialOffset).padStart(3, '0')}`;
    }
    return base;
  }

  function checkBarcodeDuplicates() {
    const seen = new Map();
    const duplicates = new Set();
    for (const p of state.products) {
      const code = `${p.barcodeFormat}:${getResolvedBarcode(p, 0)}`;
      if (seen.has(code)) {
        duplicates.add(p.id);
        duplicates.add(seen.get(code));
      } else {
        seen.set(code, p.id);
      }
    }
    return duplicates;
  }

  function generateNextUniqueBarcode(format) {
    const existing = new Set(
      state.products.map((p) => `${p.barcodeFormat}:${getResolvedBarcode(p, 0)}`)
    );
    for (let i = 0; i < 500; i++) {
      const seq = state.nextBarcodeSeq++;
      const candidate =
        format === 'CODE128'
          ? `SB-8536-${String(seq).padStart(4, '0')}`
          : BakeryBarcode.generateUniqueEAN13(seq);
      if (!existing.has(`${format}:${candidate}`)) {
        return candidate;
      }
    }
    return BakeryBarcode.generateUniqueEAN13(Date.now() % 99999);
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  // ---- Navigation ----
  function switchView(viewName) {
    if (!VIEW_META[viewName]) return;
    currentView = viewName;

    document.querySelectorAll('.nav-item').forEach((btn) => {
      const isActive = btn.dataset.view === viewName;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    document.querySelectorAll('.app-view').forEach((sec) => {
      sec.classList.remove('active');
    });
    const targetId = 'view' + viewName.charAt(0).toUpperCase() + viewName.slice(1);
    const targetEl = $(targetId);
    if (targetEl) targetEl.classList.add('active');

    $('topbarTitle').textContent = VIEW_META[viewName].title;
    $('topbarSubtitle').textContent = VIEW_META[viewName].subtitle;

    window.scrollTo({ top: 0, behavior: 'instant' });
    if (viewName === 'print') {
      requestAnimationFrame(applyZoom);
    }
  }

  // ---- Label Builder ----
  function buildLabelHTML(product, serialIndex) {
    const offset = state.settings.uniquePerLabel
      ? (parseInt(state.settings.serialStart, 10) || 0) + serialIndex
      : 0;
    const code = getResolvedBarcode(product, offset);
    const fmt = product.barcodeFormat || 'EAN13';
    const barColor = state.settings.theme === 'bw' ? '#000000' : '#1f1611';
    const barcodeSvg = BakeryBarcode.renderBarcodeSVG(code, {
      format: fmt,
      height: state.settings.grid === '2x8' ? 30 : 36,
      barColor,
      background: '#ffffff'
    });

    const mfgText = state.settings.blankDates ? '' : formatDisplayDate(product.mfgDate);
    const expText = state.settings.blankDates ? '' : formatDisplayDate(product.expDate);
    const piecesVal = String(product.pieces || '').trim();
    const batchVal = String(product.batch || '').trim();
    const phonePart = product.phone ? ` • ${escapeHtml(product.phone)}` : '';
    const logoHtml = state.settings.showLogo
      ? `<img src="./assets/logo.png" alt="" class="lbl-logo" />`
      : '';
    const nameEnHtml = product.nameEn
      ? `<div class="lbl-title-en">${escapeHtml(product.nameEn)}</div>`
      : '';

    return `
      <article class="bakery-label">
        <div class="lbl-head">
          <div class="lbl-brand-group">
            ${logoHtml}
            <div class="lbl-titles">
              <div class="lbl-title-si">${escapeHtml(product.nameSi || 'නිෂ්පාදනය')}</div>
              ${nameEnHtml}
            </div>
          </div>
          <div class="lbl-price-box">
            <span class="lbl-price-label">මිල රු. / Rs.</span>
            <span class="lbl-price-val">${escapeHtml(formatPrice(product.price))}</span>
          </div>
        </div>

        <div class="lbl-body">
          <div class="lbl-meta">
            <div class="lbl-meta-row">
              <span class="lbl-meta-key">නි.දි / MFG:</span>
              <div class="lbl-date-box">${escapeHtml(mfgText)}</div>
            </div>
            <div class="lbl-meta-row">
              <span class="lbl-meta-key">ක.ඉ.දි / EXP:</span>
              <div class="lbl-date-box">${escapeHtml(expText)}</div>
            </div>
            <div class="lbl-chips-row">
              <span class="lbl-chip">කාණ්ඩය: <b>${escapeHtml(batchVal || '----')}</b></span>
              <span class="lbl-chip">කෑලි: <b>${escapeHtml(piecesVal || '___')}</b></span>
            </div>
          </div>
          <div class="lbl-barcode-wrap">${barcodeSvg}</div>
        </div>

        <div class="lbl-ingredients"><strong>අඩංගු ද්‍රව්‍ය:</strong> ${escapeHtml(product.ingredients || '')}</div>

        <div class="lbl-footer">
          <span>${escapeHtml(product.business || '')}${phonePart}</span>
          <span class="lbl-reg">Reg: ${escapeHtml(product.reg || '')}</span>
        </div>
      </article>
    `;
  }

  // ---- View Renderers ----
  function renderHome() {
    const dups = checkBarcodeDuplicates();
    const preset = GRID_PRESETS[state.settings.grid] || GRID_PRESETS['2x7'];

    $('statProductCount').textContent = state.products.length;
    $('statPerPage').textContent = preset.perPage;
    $('statThemeLabel').textContent = THEME_LABELS[state.settings.theme] || 'B&W';
    $('navStatusText').textContent = `${THEME_LABELS[state.settings.theme] || 'B&W'} • ${preset.perPage}/A4`;

    const bcPill = $('statBarcodePill');
    if (dups.size > 0) {
      bcPill.className = 'stat-pill warn';
      bcPill.querySelector('.stat-num').textContent = '!';
      bcPill.querySelector('.stat-label').textContent = 'Duplicate!';
    } else {
      bcPill.className = 'stat-pill ok';
      bcPill.querySelector('.stat-num').textContent = '✓';
      bcPill.querySelector('.stat-label').textContent = 'Unique Barcode';
    }

    const grid = $('productCardsGrid');
    grid.innerHTML = '';

    state.products.forEach((p) => {
      const code = getResolvedBarcode(p, 0);
      const isDup = dups.has(p.id);
      const barcodeSvg = BakeryBarcode.renderBarcodeSVG(code, {
        format: p.barcodeFormat || 'EAN13',
        height: 30,
        barColor: '#000000',
        background: '#ffffff'
      });

      const card = document.createElement('div');
      card.className = 'home-product-card' + (p.id === state.activeProductId ? ' selected' : '');
      card.innerHTML = `
        <div class="hpc-top">
          <div class="hpc-title">
            <img src="./assets/logo.png" alt="" class="hpc-logo" />
            <div>
              <h3>${escapeHtml(p.nameSi || 'නිෂ්පාදනය')}</h3>
              <span>${escapeHtml(p.nameEn || '')}</span>
            </div>
          </div>
          <div class="hpc-price-badge">Rs. ${escapeHtml(formatPrice(p.price))}</div>
        </div>
        <div class="hpc-meta">
          <span class="hpc-tag mono">Batch: ${escapeHtml(p.batch || '-')}</span>
          <span class="hpc-tag">කෑලි: ${escapeHtml(p.pieces || '___')}</span>
          <span class="hpc-tag ${isDup ? 'warn' : 'mono'}">${isDup ? '⚠ Duplicate' : escapeHtml(p.barcodeFormat || 'EAN13')}</span>
        </div>
        <div class="hpc-barcode">${barcodeSvg}</div>
        <div class="hpc-actions">
          <button type="button" class="btn btn-outline btn-sm" data-act="edit">වෙනස් කරන්න</button>
          <button type="button" class="btn btn-primary btn-sm" data-act="print">A4 Print →</button>
        </div>
      `;

      card.querySelector('[data-act="edit"]').addEventListener('click', () => {
        state.activeProductId = p.id;
        saveState();
        syncAll();
        switchView('edit');
      });

      card.querySelector('[data-act="print"]').addEventListener('click', () => {
        state.activeProductId = p.id;
        state.settings.printMode = 'single';
        saveState();
        syncAll();
        switchView('print');
      });

      grid.appendChild(card);
    });
  }

  function renderSwitcherBars() {
    ['editProductSwitcher', 'barcodeProductSwitcher'].forEach((id) => {
      const bar = $(id);
      bar.innerHTML = '';
      state.products.forEach((p) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'switch-pill' + (p.id === state.activeProductId ? ' active' : '');
        pill.textContent = p.nameSi || 'නිෂ්පාදනය';
        pill.addEventListener('click', () => {
          state.activeProductId = p.id;
          saveState();
          syncAll();
        });
        bar.appendChild(pill);
      });
    });
  }

  function syncFormInputs() {
    const p = getActiveProduct();
    if (!p) return;

    $('inputNameSi').value = p.nameSi || '';
    $('inputNameEn').value = p.nameEn || '';
    $('inputPrice').value = p.price || '';
    $('inputPieces').value = p.pieces || '';
    $('inputBatch').value = p.batch || '';
    $('inputReg').value = p.reg || '';
    $('inputMfg').value = p.mfgDate || '';
    $('inputExp').value = p.expDate || '';
    $('inputIngredients').value = p.ingredients || '';
    $('inputBusiness').value = p.business || '';
    $('inputPhone').value = p.phone || '';
    $('inputBarcode').value = p.barcodeValue || '';

    $('toggleBlankDates').checked = !!state.settings.blankDates;
    $('mfgDateWrap').classList.toggle('hidden', !!state.settings.blankDates);
    $('expDateWrap').classList.toggle('hidden', !!state.settings.blankDates);
    $('dateQuickRow').classList.toggle('hidden', !!state.settings.blankDates);

    $('toggleUniquePerLabel').checked = !!state.settings.uniquePerLabel;
    $('inputSerialStart').value = state.settings.serialStart || 0;
    $('serialStartWrap').classList.toggle('hidden', !state.settings.uniquePerLabel);

    $('toggleShowLogo').checked = !!state.settings.showLogo;
    $('toggleCutLines').checked = !!state.settings.cutLines;
    $('pagesCountVal').textContent = state.settings.pages || 1;

    // Format segmented cards
    document.querySelectorAll('#formatCards .seg-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.format === (p.barcodeFormat || 'EAN13'));
    });

    // Print pills
    document.querySelectorAll('#themePills .seg-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.theme === state.settings.theme);
    });
    document.querySelectorAll('#gridPills .seg-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.grid === state.settings.grid);
    });
    document.querySelectorAll('#modePills .seg-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === state.settings.printMode);
    });

    $('mixCountsWrap').classList.toggle('hidden', state.settings.printMode !== 'mix');
    $('pagesCountWrap').classList.toggle('hidden', state.settings.printMode === 'mix');

    renderEditMiniPreview();
    renderBarcodeView();
    renderMixCounts();
  }

  function renderEditMiniPreview() {
    const p = getActiveProduct();
    if (!p) return;
    const themeClass = `theme-${state.settings.theme || 'bw'}`;
    const wrap = $('editMiniPreview');
    wrap.className = `edit-mini-preview ${themeClass}`;
    wrap.innerHTML = buildLabelHTML(p, 0);
  }

  function renderBarcodeView() {
    const p = getActiveProduct();
    if (!p) return;
    const fmt = p.barcodeFormat || 'EAN13';
    const resolved = getResolvedBarcode(p, 0);
    const dups = checkBarcodeDuplicates();

    $('singleBarcodePreview').innerHTML = BakeryBarcode.renderBarcodeSVG(resolved, {
      format: fmt,
      height: 52,
      barColor: '#000000',
      background: '#ffffff'
    });
    $('barcodePreviewCaption').textContent = `${fmt} • ${resolved}`;

    const badge = $('barcodeStatus');
    if (dups.has(p.id)) {
      badge.className = 'bc-status-badge warn';
      badge.textContent = '⚠ මෙම Barcode එක තවත් නිෂ්පාදනයකටම තිබේ';
    } else {
      badge.className = 'bc-status-badge ok';
      badge.textContent = `✓ Unique Barcode Ready`;
    }

    const list = $('allBarcodesList');
    list.innerHTML = '';
    state.products.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'bc-list-row';
      const itemCode = getResolvedBarcode(item, 0);
      row.innerHTML = `<strong>${escapeHtml(item.nameSi)}</strong><code>${escapeHtml(itemCode)}</code>`;
      list.appendChild(row);
    });
  }

  function renderMixCounts() {
    const wrap = $('mixCountsList');
    wrap.innerHTML = '';
    state.products.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'mix-chip-row';
      row.innerHTML = `<span>${escapeHtml(p.nameSi)}</span>`;
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.max = '96';
      input.value = state.mixCounts[p.id] ?? 0;
      input.addEventListener('input', () => {
        state.mixCounts[p.id] = Math.max(0, parseInt(input.value, 10) || 0);
        saveState();
        renderSheets();
      });
      row.appendChild(input);
      wrap.appendChild(row);
    });
  }

  function buildLabelQueue() {
    const preset = GRID_PRESETS[state.settings.grid] || GRID_PRESETS['2x7'];
    const queue = [];

    if (state.settings.printMode === 'mix') {
      const serialCounters = {};
      state.products.forEach((p) => {
        const count = Math.max(0, parseInt(state.mixCounts[p.id], 10) || 0);
        for (let i = 0; i < count; i++) {
          serialCounters[p.id] = serialCounters[p.id] || 0;
          queue.push({ product: p, serialIndex: serialCounters[p.id]++ });
        }
      });
      if (!queue.length) {
        const active = getActiveProduct();
        for (let i = 0; i < preset.perPage; i++) {
          queue.push({ product: active, serialIndex: i });
        }
      }
    } else {
      const active = getActiveProduct();
      const pages = Math.max(1, Math.min(10, parseInt(state.settings.pages, 10) || 1));
      const total = pages * preset.perPage;
      for (let i = 0; i < total; i++) {
        queue.push({ product: active, serialIndex: i });
      }
    }
    return queue;
  }

  function renderSheets() {
    const preset = GRID_PRESETS[state.settings.grid] || GRID_PRESETS['2x7'];
    const queue = buildLabelQueue();
    const totalPages = Math.max(1, Math.ceil(queue.length / preset.perPage));
    const container = $('pagesContainer');
    container.innerHTML = '';

    const themeClass = `theme-${state.settings.theme || 'bw'}`;
    const cutClass = state.settings.cutLines ? 'with-cut-lines' : '';

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const sheet = document.createElement('div');
      sheet.className = `a4-sheet grid-${state.settings.grid} ${themeClass} ${cutClass}`.trim();

      const slice = queue.slice(pageIdx * preset.perPage, (pageIdx + 1) * preset.perPage);
      let html = '';
      for (const item of slice) {
        html += buildLabelHTML(item.product, item.serialIndex);
      }
      for (let r = slice.length; r < preset.perPage; r++) {
        html += `<div class="lbl-empty"></div>`;
      }
      sheet.innerHTML = html;
      container.appendChild(sheet);
    }

    const pageWord = totalPages === 1 ? '1 Page' : `${totalPages} Pages`;
    $('labelCountBadge').textContent = `${queue.length} Labels • ${pageWord}`;

    const dups = checkBarcodeDuplicates();
    const uniqueBadge = $('uniqueBadge');
    if (dups.size > 0) {
      uniqueBadge.className = 'badge-pill warn';
      uniqueBadge.textContent = 'Duplicate Barcode! ⚠';
    } else if (state.settings.uniquePerLabel) {
      uniqueBadge.className = 'badge-pill ok';
      uniqueBadge.textContent = 'Serial Unique / Label ✓';
    } else {
      uniqueBadge.className = 'badge-pill ok';
      uniqueBadge.textContent = 'Unique / Product ✓';
    }

    if (currentView === 'print') {
      requestAnimationFrame(applyZoom);
    }
  }

  function applyZoom() {
    const viewport = $('sheetViewport');
    const scaler = $('sheetScaler');
    const sheets = scaler.querySelectorAll('.a4-sheet');
    if (!sheets.length || !viewport.clientWidth) return;

    const zoomVal = state.settings.zoom || 'fit';
    document.querySelectorAll('.zoom-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.zoom === String(zoomVal));
    });

    scaler.style.transform = 'none';
    scaler.style.height = 'auto';

    let scale = 1;
    if (zoomVal === 'fit') {
      const available = Math.max(240, viewport.clientWidth - 16);
      const sheetPx = sheets[0].offsetWidth || 794;
      scale = Math.min(1, available / sheetPx);
    } else {
      scale = parseFloat(zoomVal) || 1;
    }

    scaler.style.transform = `scale(${scale})`;
    const totalHeight = $('pagesContainer').offsetHeight;
    scaler.style.height = `${Math.ceil(totalHeight * scale)}px`;
  }

  function syncAll() {
    renderHome();
    renderSwitcherBars();
    syncFormInputs();
    renderSheets();
  }

  // ---- PDF Export (switches to Print view briefly so sheets are measurable!) ----
  async function downloadPdf() {
    if (currentView !== 'print') {
      switchView('print');
      await new Promise((r) => setTimeout(r, 80));
    }

    const buttons = [$('btnDownloadPdf'), $('btnTopPdf')];
    buttons.forEach((b) => (b.disabled = true));
    const mainSpan = $('btnDownloadPdf').querySelector('span');
    const origText = mainSpan.textContent;
    mainSpan.textContent = 'PDF හදමින් පවතී...';

    try {
      if (typeof window.html2canvas === 'undefined' || typeof window.jspdf === 'undefined') {
        showToast('Print A4 → Save as PDF භාවිතා කරන්න.');
        window.print();
        return;
      }

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const scaler = $('sheetScaler');
      const prevTransform = scaler.style.transform;
      const prevHeight = scaler.style.height;
      scaler.style.transform = 'none';
      scaler.style.height = 'auto';

      const sheets = Array.from(document.querySelectorAll('#pagesContainer .a4-sheet'));
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

      for (let i = 0; i < sheets.length; i++) {
        const sheet = sheets[i];
        const prevShadow = sheet.style.boxShadow;
        sheet.style.boxShadow = 'none';

        const canvas = await window.html2canvas(sheet, {
          scale: 2.5,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false
        });

        sheet.style.boxShadow = prevShadow;
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        if (i > 0) pdf.addPage('a4', 'portrait');
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
      }

      scaler.style.transform = prevTransform;
      scaler.style.height = prevHeight;

      const today = new Date().toISOString().slice(0, 10);
      pdf.save(`sampath-bakery-labels-${today}.pdf`);
      showToast('✓ A4 PDF file එක බාගත විය!');
    } catch (err) {
      console.error(err);
      showToast('PDF ගැටලුවක් — Print → Save as PDF භාවිතා කරන්න.');
    } finally {
      buttons.forEach((b) => (b.disabled = false));
      mainSpan.textContent = origText;
    }
  }

  function triggerPrint() {
    showToast('Paper: A4 • Scale: 100% • Margins: None');
    window.print();
  }

  // ---- Event Wiring ----
  function bindProductInput(id, key) {
    $(id).addEventListener('input', (e) => {
      const p = getActiveProduct();
      if (!p) return;
      p[key] = e.target.value;
      saveState();
      renderHome();
      renderEditMiniPreview();
      if (key === 'barcodeValue') renderBarcodeView();
      renderSheets();
    });
  }

  function initEvents() {
    // Navigation buttons
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.querySelectorAll('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.go));
    });

    // Product input bindings
    bindProductInput('inputNameSi', 'nameSi');
    bindProductInput('inputNameEn', 'nameEn');
    bindProductInput('inputPrice', 'price');
    bindProductInput('inputPieces', 'pieces');
    bindProductInput('inputBatch', 'batch');
    bindProductInput('inputReg', 'reg');
    bindProductInput('inputMfg', 'mfgDate');
    bindProductInput('inputExp', 'expDate');
    bindProductInput('inputIngredients', 'ingredients');
    bindProductInput('inputBusiness', 'business');
    bindProductInput('inputPhone', 'phone');
    bindProductInput('inputBarcode', 'barcodeValue');

    // Tactile price steppers (-10 / +10)
    $('btnPriceMinus').addEventListener('click', () => {
      const p = getActiveProduct();
      const val = Math.max(0, (parseInt(p.price, 10) || 0) - 10);
      p.price = String(val);
      saveState();
      syncAll();
    });
    $('btnPricePlus').addEventListener('click', () => {
      const p = getActiveProduct();
      const val = (parseInt(p.price, 10) || 0) + 10;
      p.price = String(val);
      saveState();
      syncAll();
    });

    // Quick EXP date chips
    document.querySelectorAll('[data-exp-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = getActiveProduct();
        const days = parseInt(btn.dataset.expDays, 10);
        const now = new Date();
        const exp = new Date(now.getTime() + days * 86400000);
        p.mfgDate = now.toISOString().slice(0, 10);
        p.expDate = exp.toISOString().slice(0, 10);
        state.settings.blankDates = false;
        saveState();
        syncAll();
        showToast('✓ MFG / EXP දින යෙදුවා!');
      });
    });

    // Add / Duplicate / Delete product
    $('btnAddProduct').addEventListener('click', () => {
      const base = getActiveProduct();
      const id = 'prod-' + Date.now();
      state.products.push({
        id,
        nameSi: 'අලුත් නිෂ්පාදනය',
        nameEn: 'New Item',
        price: '100',
        pieces: '05',
        batch: String(state.nextBarcodeSeq).padStart(4, '0'),
        reg: base ? base.reg : 'ගා/7/8536',
        mfgDate: '',
        expDate: '',
        ingredients: 'පිටි, සීනි, ලුණු',
        business: base ? base.business : 'සම්පත් බේකරිය, කොතාවල, වදුරඹ',
        phone: base ? base.phone : '',
        barcodeFormat: 'EAN13',
        barcodeValue: generateNextUniqueBarcode('EAN13')
      });
      state.activeProductId = id;
      state.mixCounts[id] = 4;
      saveState();
      syncAll();
      switchView('edit');
      showToast('✓ අලුත් නිෂ්පාදනයක් එක් කළා!');
    });

    $('btnDuplicateProduct').addEventListener('click', () => {
      const p = getActiveProduct();
      const id = 'prod-' + Date.now();
      state.products.push({
        ...p,
        id,
        nameSi: p.nameSi + ' (Copy)',
        barcodeValue: generateNextUniqueBarcode(p.barcodeFormat || 'EAN13')
      });
      state.activeProductId = id;
      state.mixCounts[id] = 4;
      saveState();
      syncAll();
      showToast('✓ Unique barcode සමඟ පිටපත් කළා!');
    });

    $('btnDeleteProduct').addEventListener('click', () => {
      if (state.products.length <= 1) {
        showToast('අවම වශයෙන් එක් නිෂ්පාදනයක් තිබිය යුතුයි.');
        return;
      }
      const p = getActiveProduct();
      state.products = state.products.filter((item) => item.id !== p.id);
      delete state.mixCounts[p.id];
      state.activeProductId = state.products[0].id;
      saveState();
      syncAll();
      switchView('home');
      showToast('නිෂ්පාදනය මකා දමන ලදී.');
    });

    // Toggles
    $('toggleBlankDates').addEventListener('change', (e) => {
      state.settings.blankDates = e.target.checked;
      saveState();
      syncAll();
    });

    $('toggleUniquePerLabel').addEventListener('change', (e) => {
      state.settings.uniquePerLabel = e.target.checked;
      saveState();
      syncAll();
    });

    $('inputSerialStart').addEventListener('input', (e) => {
      state.settings.serialStart = Math.max(0, parseInt(e.target.value, 10) || 0);
      saveState();
      renderSheets();
    });

    $('toggleShowLogo').addEventListener('change', (e) => {
      state.settings.showLogo = e.target.checked;
      saveState();
      syncAll();
    });

    $('toggleCutLines').addEventListener('change', (e) => {
      state.settings.cutLines = e.target.checked;
      saveState();
      renderSheets();
    });

    // Barcode format cards
    document.querySelectorAll('#formatCards .seg-card').forEach((card) => {
      card.addEventListener('click', () => {
        const p = getActiveProduct();
        p.barcodeFormat = card.dataset.format;
        if (p.barcodeFormat === 'EAN13' && !/^\d{12,13}$/.test(p.barcodeValue)) {
          p.barcodeValue = generateNextUniqueBarcode('EAN13');
        }
        saveState();
        syncAll();
      });
    });

    $('btnGenBarcode').addEventListener('click', () => {
      const p = getActiveProduct();
      p.barcodeValue = generateNextUniqueBarcode(p.barcodeFormat || 'EAN13');
      saveState();
      syncAll();
      showToast('✓ අලුත් Unique Barcode එකක් සෑදුවා!');
    });

    // Print pills
    document.querySelectorAll('#themePills .seg-pill').forEach((b) => {
      b.addEventListener('click', () => {
        state.settings.theme = b.dataset.theme;
        saveState();
        syncAll();
      });
    });
    document.querySelectorAll('#gridPills .seg-pill').forEach((b) => {
      b.addEventListener('click', () => {
        state.settings.grid = b.dataset.grid;
        saveState();
        syncAll();
      });
    });
    document.querySelectorAll('#modePills .seg-pill').forEach((b) => {
      b.addEventListener('click', () => {
        state.settings.printMode = b.dataset.mode;
        saveState();
        syncAll();
      });
    });

    // Page stepper
    $('btnPagesMinus').addEventListener('click', () => {
      state.settings.pages = Math.max(1, (parseInt(state.settings.pages, 10) || 1) - 1);
      saveState();
      syncAll();
    });
    $('btnPagesPlus').addEventListener('click', () => {
      state.settings.pages = Math.min(10, (parseInt(state.settings.pages, 10) || 1) + 1);
      saveState();
      syncAll();
    });

    // Zoom
    document.querySelectorAll('.zoom-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.zoom = btn.dataset.zoom;
        saveState();
        applyZoom();
      });
    });

    window.addEventListener('resize', () => {
      if (currentView === 'print') applyZoom();
    });

    // Backup / Restore / Reset
    $('btnExportJson').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sampath-bakery-labels-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('✓ Backup file save විය!');
    });

    $('inputImportJson').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (Array.isArray(parsed.products) && parsed.products.length) {
            state = { ...createDefaultState(), ...parsed };
            saveState();
            syncAll();
            showToast('✓ Backup restore විය!');
          } else {
            showToast('වැරදි backup file එකක්.');
          }
        } catch {
          showToast('File එක කියවීමට නොහැක.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    $('btnResetDefaults').addEventListener('click', () => {
      if (!confirm('මුල් සැකසුම් වෙත ආපසු යවන්නද?')) return;
      state = createDefaultState();
      saveState();
      syncAll();
      showToast('මුල් සැකසුම් ප්‍රතිස්ථාපනය විය.');
    });

    // Print & PDF triggers
    $('btnTopPdf').addEventListener('click', downloadPdf);
    $('btnDownloadPdf').addEventListener('click', downloadPdf);
    $('btnTopPrint').addEventListener('click', triggerPrint);
    $('btnPrintA4').addEventListener('click', triggerPrint);

    // PWA Install
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('btnInstallPwa').classList.remove('hidden');
    });

    $('btnInstallPwa').addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const res = await deferredInstallPrompt.userChoice;
      if (res.outcome === 'accepted') $('btnInstallPwa').classList.add('hidden');
      deferredInstallPrompt = null;
    });
  }

  // Register Service Worker
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  initEvents();
  syncAll();
})();
