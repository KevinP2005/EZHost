/**
 * Group conditions of the group offer mail (bausteine/5-gruppenkonditionen.html).
 *
 * Editable per property in Settings → Properties (properties.group_offer_text).
 * Hotels write a small HTML subset: <p>, <ul>, <li>, <strong>, <em>, <br>.
 * Those tags are re-emitted without attributes (plus the mail's inline
 * styles); every other character, including any other tag, is escaped. So the
 * stored text can never inject markup, links or scripts into a guest mail.
 */

/** Text of the delivered design (block 5 up to the closing lines). */
export const DEFAULT_GROUP_CONDITIONS = `<p><strong>Bitte beachten Sie:</strong></p>
<ul><li>Für Gruppenkonditionen müssen mindestens 15 Zimmer und mindestens 20 Personen gebucht werden. Andernfalls gelten die FIT-Raten.</li>
<li>Unsere Doppelbetten können nicht auseinandergeschoben werden, verfügen jedoch über zwei separate Matratzen. Insgesamt bieten wir 4 Zweibettzimmer mit getrennten Einzelbetten an, die ausdrücklich angefragt werden müssen.</li></ul>
<p><strong>Freiplatzregelung:</strong></p>
<ul><li>Pro 20 vollzahlenden Gästen gewähren wir 1 Freiplatz im Einzelzimmer</li></ul>
<p><strong>Halbpensionszuschlag:</strong></p>
<ul><li>EUR 35,- pro Person<br>(Restaurantöffnungszeiten: Montag – Samstag: 15:00 – 22:00 Uhr, warme Küche 17-21:00 Uhr)<br><em>Halbpension bieten wir nur ab einer Gruppengröße von min. 20 Personen an.</em></li></ul>
<p><strong>Inkludierte Leistungen:</strong></p>
<ul><li>Frühstücksbuffet (Montag bis Samstag: 06:00 – 09:30 Uhr, Sonntag: 07:00 – 10:30 Uhr)</li>
<li>Großer Parkplatz direkt vor dem Hotel</li><li>W-LAN Internetzugang im gesamten Haus</li></ul>
<p><strong>Stornobedingungen:</strong></p>
<ul><li>Bis 6 Wochen vor Anreise: Kostenfreie Stornierung möglich.</li>
<li>6 bis 4 Wochen vor Anreise: 50 % Stornogebühren.</li>
<li>4 bis 2 Wochen vor Anreise: 70 % Stornogebühren.</li>
<li>In der Anreisewoche: 95 % Stornogebühren.</li>
<li>Nicht stornierte Buchungen und No-Shows: 100 % Verrechnung.</li></ul>
<p><strong>Zahlungskonditionen:</strong></p>
<ul><li>Eine Anzahlung von 50 % ist bis 4 Wochen vor Anreise fällig.</li>
<li>Der Restbetrag ist bis spätestens 5 Tage vor Anreise per Überweisung zu begleichen.</li>
<li>Für Reisebüros mit Sitz außerhalb Europas wird die Gruppenreservierung nach Eingang einer rückerstattbaren Anzahlung von 500 € per Banküberweisung bestätigt.<br>Der Betrag wird nach Abreise zurückerstattet, sofern bei der Zimmerübergabe alles in Ordnung ist.</li></ul>
<p>Bitte geben Sie bei der Überweisung die Buchungsnummer als Zahlungsreferenz an.</p>
<p><strong>Bankverbindung:</strong><br><br>Raiffeisen Landesbank Tirol AG<br>BLZ: 36000<br>Konto-Nr.: 514216<br>IBAN: AT78 3600 0000 0051 4216<br>BIC/S.W.I.F.T.: RZTIAT22<br>UID: ATU82444419</p>
<p>Zur Sicherstellung der Buchung bitten wir um Übermittlung der Kreditkartendetails (Nummer, Ablaufdatum) sowie der Verrechnungsinformationen.</p>`

const ALLOWED = new Set(['p', 'ul', 'li', 'strong', 'em', 'br'])

const STYLES: Record<string, string> = {
  p: 'margin:13px 0;',
  ul: 'margin:14px 0;padding-left:40px;',
}

function escapeText(text: string) {
  // Named and numeric entities stay as written (e.g. &uuml;, &nbsp;); a bare & is escaped.
  return text
    .replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]{1,31}|#\d{1,7}|#x[0-9a-fA-F]{1,6});)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Renders stored group conditions as mail-safe HTML (see the module comment). */
export function renderGroupConditions(source: string) {
  let html = ''
  let last = 0
  const tag = /<(\/?)([a-zA-Z]+)\s*\/?>/g
  for (let match = tag.exec(source); match; match = tag.exec(source)) {
    const [whole, closing, rawName] = match
    const name = rawName.toLowerCase()
    html += escapeText(source.slice(last, match.index))
    if (!ALLOWED.has(name)) {
      html += escapeText(whole)
    } else if (name === 'br') {
      html += '<br>'
    } else if (closing) {
      html += `</${name}>`
    } else {
      const style = STYLES[name]
      html += style ? `<${name}${name === 'ul' ? ' class="m-ul"' : ''} style="${style}">` : `<${name}>`
    }
    last = match.index + whole.length
  }
  return html + escapeText(source.slice(last))
}

/** Plain-text version for the text part of the mail. */
export function groupConditionsToText(source: string) {
  return source
    .replace(/\s*\n\s*/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li>/gi, '- ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/(p|ul)>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
