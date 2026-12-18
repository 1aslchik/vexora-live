function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function downloadAsWordDoc(title: string, content: string): void {
  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:w="urn:schemas-microsoft-com:office:word"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.55; margin: 2cm; color: #0f172a; }
          h1 { font-size: 15pt; text-align: center; margin-bottom: 18pt; text-transform: uppercase; }
          pre { font-family: "Times New Roman", serif; white-space: pre-wrap; margin: 0; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        <pre>${escapeHtml(content)}</pre>
      </body>
    </html>
  `;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.toLowerCase().replace(/[^a-z0-9\u0400-\u04FF]+/gi, '_')}.doc`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printAsPdf(title: string, content: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(`
    <!doctype html>
    <html lang="uz">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          @page { size: A4; margin: 20mm; }
          body { font-family: "Times New Roman", Georgia, serif; font-size: 12pt; line-height: 1.6; color: #0f172a; }
          .header { border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 18px; display: flex; justify-content: space-between; font-size: 10pt; color: #475569; }
          h1 { font-size: 15pt; text-align: center; margin: 0 0 18px; }
          pre { font-family: "Times New Roman", Georgia, serif; white-space: pre-wrap; margin: 0; }
        </style>
      </head>
      <body>
        <div class="header">
          <span>Vexora Rasmiy Hujjatlar Konstruktori (vexora.uz)</span>
          <span>${new Date().toLocaleDateString('uz-UZ')}</span>
        </div>
        <h1>${escapeHtml(title)}</h1>
        <pre>${escapeHtml(content)}</pre>
      </body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 2000);
  }, 250);
}

export function downloadOfficialPetitionDoc(
  title: string,
  topRightHeader: string,
  bodyContent: string,
  signatureFooter: string
): void {
  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:w="urn:schemas-microsoft-com:office:word"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.55; margin: 2cm; color: #0f172a; }
          .top-right-wrap { width: 100%; text-align: right; margin-bottom: 24pt; }
          .top-right-box { display: inline-block; text-align: left; width: 52%; white-space: pre-wrap; font-size: 12pt; line-height: 1.45; }
          h1 { font-size: 15pt; text-align: center; margin: 14pt 0 18pt; text-transform: uppercase; letter-spacing: 1pt; }
          .body-text { white-space: pre-wrap; text-align: justify; margin-bottom: 22pt; }
          .sig-block { white-space: pre-wrap; font-weight: bold; margin-top: 24pt; }
        </style>
      </head>
      <body>
        <div class="top-right-wrap"><div class="top-right-box">${escapeHtml(topRightHeader)}</div></div>
        <h1>${escapeHtml(title)}</h1>
        <div class="body-text">${escapeHtml(bodyContent)}</div>
        <div class="sig-block">${escapeHtml(signatureFooter)}</div>
      </body>
    </html>
  `;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.toLowerCase().replace(/[^a-z0-9\u0400-\u04FF]+/gi, '_')}_${Date.now().toString().slice(-4)}.doc`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printOfficialPetition(
  title: string,
  topRightHeader: string,
  bodyContent: string,
  signatureFooter: string
): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(`
    <!doctype html>
    <html lang="uz">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          @page { size: A4; margin: 20mm; }
          body { font-family: "Times New Roman", Georgia, serif; font-size: 12.5pt; line-height: 1.6; color: #0f172a; }
          .top-right-wrap { display: flex; justify-content: flex-end; margin-bottom: 24px; }
          .top-right-box { width: 54%; white-space: pre-wrap; text-align: left; font-size: 11.5pt; line-height: 1.45; }
          h1 { font-size: 15pt; text-align: center; margin: 16px 0 20px; text-transform: uppercase; letter-spacing: 1px; }
          .body-text { white-space: pre-wrap; text-align: justify; margin-bottom: 26px; }
          .sig-block { white-space: pre-wrap; font-weight: 600; margin-top: 24px; }
        </style>
      </head>
      <body>
        <div class="top-right-wrap"><div class="top-right-box">${escapeHtml(topRightHeader)}</div></div>
        <h1>${escapeHtml(title)}</h1>
        <div class="body-text">${escapeHtml(bodyContent)}</div>
        <div class="sig-block">${escapeHtml(signatureFooter)}</div>
      </body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 2000);
  }, 250);
}

