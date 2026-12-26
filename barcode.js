/**
 * Pure-JS Vector SVG Barcode Generator (Zero Dependencies)
 * Supports:
 *  - EAN-13 (GS1 standard with automatic Mod-10 check digit calculation)
 *  - Code 128 (Subset B, supports ASCII 32–126)
 */
(function (global) {
  'use strict';

  // ---- EAN-13 tables ----
  const EAN_L = [
    '0001101', '0011001', '0010011', '0111101', '0100011',
    '0110001', '0101111', '0111011', '0110111', '0001011'
  ];
  const EAN_G = [
    '0100111', '0110011', '0011011', '0100001', '0011101',
    '0111001', '0000101', '0010001', '0001001', '0010111'
  ];
  const EAN_R = [
    '1110010', '1100110', '1101100', '1000010', '1011100',
    '1001110', '1010000', '1000100', '1001000', '1110100'
  ];
  const EAN_PARITY = [
    'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
    'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'
  ];

  function computeEAN13CheckDigit(digits12) {
    const clean = String(digits12).replace(/\D/g, '').padStart(12, '0').slice(0, 12);
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const n = parseInt(clean[i], 10);
      sum += i % 2 === 0 ? n : n * 3;
    }
    return String((10 - (sum % 10)) % 10);
  }

  function normalizeEAN13(input) {
    const digits = String(input || '').replace(/\D/g, '');
    const base12 = (digits.slice(0, 12)).padStart(12, '0');
    return base12 + computeEAN13CheckDigit(base12);
  }

  function encodeEAN13Bits(code13) {
    const first = parseInt(code13[0], 10);
    const parity = EAN_PARITY[first];
    const bars = [];
    // Guard start
    bars.push({ bits: '101', guard: true });
    // Left 6 digits
    for (let i = 0; i < 6; i++) {
      const d = parseInt(code13[i + 1], 10);
      const enc = parity[i] === 'L' ? EAN_L[d] : EAN_G[d];
      bars.push({ bits: enc, guard: false });
    }
    // Center guard
    bars.push({ bits: '01010', guard: true });
    // Right 6 digits
    for (let i = 0; i < 6; i++) {
      const d = parseInt(code13[i + 7], 10);
      bars.push({ bits: EAN_R[d], guard: false });
    }
    // Guard end
    bars.push({ bits: '101', guard: true });
    return bars;
  }

  // ---- Code 128 Subset B patterns (107 entries: 0..106) ----
  const C128_PATTERNS = [
    '11011001100', '11001101100', '11001100110', '10010011000', '10010001100',
    '10001001100', '10011001000', '10011000100', '10001100100', '11001001000',
    '11001000100', '11000100100', '10110011100', '10011011100', '10011001110',
    '10111001100', '10011101100', '10011100110', '11001110010', '11001011100',
    '11001001110', '11011100100', '11001110100', '11101101110', '11101001100',
    '11100101100', '11100100110', '11101100100', '11100110100', '11100110010',
    '11011011000', '11011000110', '11000110110', '10100011000', '10001011000',
    '10001000110', '10110001000', '10001101000', '10001100010', '11010001000',
    '11000101000', '11000100010', '10110111000', '10110001110', '10001101110',
    '10111011000', '10111000110', '10001110110', '11101110110', '11010001110',
    '11000101110', '11011101000', '11011100010', '11011101110', '11101011000',
    '11101000110', '11100010110', '11101110100', '11101110010', '11100011100',
    '11101111010', '11001000010', '11110001010', '10100110000', '10100001100',
    '10010110000', '10010000110', '10000101100', '10000100110', '10110010000',
    '10110000100', '10011010000', '10011000010', '10000110100', '10000110010',
    '11000010010', '11001010000', '11110111010', '11000010100', '10001111010',
    '10100111100', '10010111100', '10010011110', '10111100100', '10011110100',
    '10011110010', '11110100100', '11110010100', '11110010010', '11011011110',
    '11011110110', '11110110110', '10101111000', '10100011110', '10001011110',
    '10111101000', '10111100010', '11110101000', '11110100010', '10111011110',
    '10111101110', '11101011110', '11110101110', '11010000100', '11010010000',
    '11010011100', '1100011101011'
  ];

  function encodeCode128Bits(text) {
    const clean = String(text || '0001').replace(/[^\x20-\x7E]/g, '') || '0001';
    const codes = [104]; // Start Code B
    let checksum = 104;
    for (let i = 0; i < clean.length; i++) {
      const val = clean.charCodeAt(i) - 32;
      codes.push(val);
      checksum += val * (i + 1);
    }
    codes.push(checksum % 103);
    codes.push(106); // Stop
    return codes.map((c) => C128_PATTERNS[c]).join('');
  }

  /**
   * Build crisp inline SVG string for EAN-13 or Code 128 barcode.
   */
  function renderBarcodeSVG(value, options) {
    const opts = Object.assign({
      format: 'EAN13',
      barColor: '#1a1410',
      background: '#ffffff',
      height: 36,
      showText: true
    }, options);

    if (opts.format === 'EAN13') {
      const code = normalizeEAN13(value);
      const segments = encodeEAN13Bits(code);
      const quietLeft = 9;
      const quietRight = 7;
      const moduleCount = 95;
      const totalWidth = quietLeft + moduleCount + quietRight;
      const textHeight = opts.showText ? 11 : 0;
      const totalHeight = opts.height + textHeight + 2;

      let x = quietLeft;
      let rects = '';
      for (const seg of segments) {
        const h = seg.guard ? opts.height + (opts.showText ? 3.5 : 0) : opts.height;
        let runStart = -1;
        for (let i = 0; i < seg.bits.length; i++) {
          if (seg.bits[i] === '1') {
            if (runStart === -1) runStart = i;
          } else if (runStart !== -1) {
            rects += `<rect x="${x + runStart}" y="1" width="${i - runStart}" height="${h}"/>`;
            runStart = -1;
          }
        }
        if (runStart !== -1) {
          rects += `<rect x="${x + runStart}" y="1" width="${seg.bits.length - runStart}" height="${h}"/>`;
        }
        x += seg.bits.length;
      }

      const txt = opts.showText
        ? `<g fill="${opts.barColor}" font-family="'JetBrains Mono','Courier New',monospace" font-size="9.5" font-weight="700">
            <text x="4" y="${totalHeight - 1.5}" text-anchor="middle">${code[0]}</text>
            <text x="${quietLeft + 24}" y="${totalHeight - 1.5}" text-anchor="middle" letter-spacing="0.8">${code.slice(1, 7)}</text>
            <text x="${quietLeft + 71}" y="${totalHeight - 1.5}" text-anchor="middle" letter-spacing="0.8">${code.slice(7, 13)}</text>
           </g>`
        : '';

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${totalHeight}" preserveAspectRatio="none" class="barcode-svg" aria-label="EAN-13 Barcode ${code}" role="img">
        <rect x="0" y="0" width="${totalWidth}" height="${totalHeight}" fill="${opts.background}"/>
        <g fill="${opts.barColor}">${rects}</g>
        ${txt}
      </svg>`;
    }

    // Code 128
    const cleanText = String(value || '0001').replace(/[^\x20-\x7E]/g, '') || '0001';
    const bits = encodeCode128Bits(cleanText);
    const quiet = 8;
    const totalWidth = bits.length + quiet * 2;
    const textHeight = opts.showText ? 11 : 0;
    const totalHeight = opts.height + textHeight + 2;

    let rects = '';
    let runStart = -1;
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === '1') {
        if (runStart === -1) runStart = i;
      } else if (runStart !== -1) {
        rects += `<rect x="${quiet + runStart}" y="1" width="${i - runStart}" height="${opts.height}"/>`;
        runStart = -1;
      }
    }
    if (runStart !== -1) {
      rects += `<rect x="${quiet + runStart}" y="1" width="${bits.length - runStart}" height="${opts.height}"/>`;
    }

    const txt = opts.showText
      ? `<text x="${totalWidth / 2}" y="${totalHeight - 1.5}" fill="${opts.barColor}" font-family="'JetBrains Mono','Courier New',monospace" font-size="9.5" font-weight="700" text-anchor="middle" letter-spacing="0.5">${escapeXml(cleanText)}</text>`
      : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${totalHeight}" preserveAspectRatio="xMidYMid meet" class="barcode-svg" aria-label="Code 128 Barcode ${escapeXml(cleanText)}" role="img">
      <rect x="0" y="0" width="${totalWidth}" height="${totalHeight}" fill="${opts.background}"/>
      <g fill="${opts.barColor}">${rects}</g>
      ${txt}
    </svg>`;
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function generateUniqueEAN13(seedNumber) {
    // Prefix 479 = Sri Lanka GS1 prefix (demo/internal format; replace with official GS1 Sri Lanka code for retail chains)
    const seq = String(Math.abs(parseInt(seedNumber, 10) || 1)).padStart(5, '0').slice(-5);
    const base12 = '4798536' + seq;
    return base12 + computeEAN13CheckDigit(base12);
  }

  global.BakeryBarcode = {
    computeEAN13CheckDigit,
    normalizeEAN13,
    generateUniqueEAN13,
    renderBarcodeSVG
  };
})(window);
