import { escapeHtml } from '@/lib/email/templates'
import type { OfferEmailData } from '@/lib/email/offer-email-data'
import { formatDate } from './format'

/**
 * The seven text blocks of the Rumer Hof offer mail (bausteine 1–7 of the
 * delivered design). Each returns ready HTML; lines whose data is missing are
 * left out instead of leaving an empty line. All dynamic values are escaped.
 *
 * Placeholder mapping from the previous system:
 *   |Anrede| |Titel|            – not modelled in EZHost, omitted
 *   |Vorname| |Nachname|        – guests.first_name / last_name (primary guest)
 *   |AdressZusatz|              – guests.company
 *   |Adresse| … |Staat|         – guests.address, one line per comma/line break
 *   |HotelStadt|                – properties.city
 *   |DatumUhrzeit|              – reservations.created_at
 *   |BuchungsReferenz|          – reservations.reservation_number
 *   {BRIEFANREDE}               – built from the guest's name
 *   |OptionsVerfallsdatum|      – OfferEmailData.optionExpiresAt
 *   |BenutzerVorname|           – first name of the sending EZHost user
 */

const P = 'margin:13px 0;'

function line(value: string | null | undefined, bold = false) {
  if (!value) return null
  return bold ? `<strong>${escapeHtml(value)}</strong>` : escapeHtml(value)
}

/** 1 – Anschrift */
export function addressBlock(data: OfferEmailData) {
  const name = [data.guest.firstName, data.guest.lastName].filter(Boolean).join(' ')
  // Original: "|Anrede| |Titel|" on its own line above the name.
  const salutationLine = [salutationWord(data), data.guest.title].filter(Boolean).join(' ')
  const lines = [
    line(salutationLine),
    line(name, true),
    line(data.guest.company),
    ...data.guest.addressLines.map((address) => line(address)),
  ].filter(Boolean)

  const place = data.hotelCity ? `${escapeHtml(data.hotelCity)}, am ` : 'am '
  return `${lines.length > 0 ? `<p style="${P}">${lines.join('<br>')}</p>` : ''}
<p style="${P}text-align:right;">${place}${escapeHtml(formatDate(data.createdAt, data.timezone))}</p>`
}

/** 2 – Buchungsinformationen */
export function bookingInfoBlock(data: OfferEmailData) {
  if (!data.reference) return ''
  return `<div style="text-align:right;">Buchungsreferenz: <strong>${escapeHtml(data.reference)}</strong></div>`
}

function salutationWord(data: OfferEmailData) {
  return data.guest.salutation === 'MR' ? 'Herr' : data.guest.salutation === 'MS' ? 'Frau' : null
}

/**
 * Persönliche Briefanrede: "Sehr geehrter Herr Dr. Mustermann," as in the
 * original; guests without salutation get "Guten Tag Vorname Nachname,".
 */
export function letterSalutation(data: OfferEmailData) {
  const { salutation, title, lastName } = data.guest
  if (salutation && lastName) {
    const opener = salutation === 'MR' ? 'Sehr geehrter' : 'Sehr geehrte'
    return `${opener} ${[salutationWord(data), title, lastName].filter(Boolean).join(' ')},`
  }
  const name = [data.guest.firstName, data.guest.lastName].filter(Boolean).join(' ')
  return name ? `Guten Tag ${name},` : 'Sehr geehrte Damen und Herren,'
}

/** 3 – Angebotstext 1 */
export function offerIntroBlock(data: OfferEmailData) {
  return `<h2 style="margin:17px 0;font-size:21px;line-height:33.6px;font-weight:bold;">Ihr pers&ouml;nliches Angebot</h2>
<p style="${P}"><strong>${escapeHtml(letterSalutation(data))}</strong></p>
<p style="${P}">vielen Dank f&uuml;r Ihre Anfrage.</p>
<p style="${P}">Wir haben folgendes Angebot f&uuml;r Sie zusammengestellt: </p>`
}

/** 4 – Optionstext, only for option bookings with an expiry date. */
export function optionBlock(data: OfferEmailData) {
  if (!data.optionExpiresAt) return ''
  // Bare text without a paragraph, as in bausteine/4-option.html of both designs.
  return `Ihre Reservierung wurde vorerst als Option gebucht. Bitte geben Sie uns R&uuml;ckmeldung bis zum <strong>${escapeHtml(formatDate(data.optionExpiresAt, data.timezone))}</strong> ob die Buchung fixiert wird.`
}

/** 5 – Angebotstext 2 */
export function offerClosingBlock() {
  return `<p style="${P}">&nbsp;</p>
<p style="${P}">Haben Sie noch Fragen zu unserem Angebot oder w&uuml;nschen Sie weitere Informationen?</p>
<p style="${P}">Unser Team steht Ihnen jederzeit gerne pers&ouml;nlich zur Verf&uuml;gung.</p>
<p style="${P}">Wir freuen uns darauf, Ihnen bei der Planung Ihres Aufenthalts behilflich zu sein und Sie schon bald als unseren Gast herzlich willkommen hei&szlig;en zu d&uuml;rfen.</p>
<p style="${P}">&nbsp;</p>`
}

/** 6 – Signatur */
export function signatureBlock(data: OfferEmailData, hotelSignature: string) {
  const staffFirstName = data.staffName?.split(/\s+/)[0] ?? null
  const greeting = `Mit freundlichen Gr&uuml;&szlig;en${data.hotelCity ? ` aus ${escapeHtml(data.hotelCity)}` : ''}`
  // As in the original block, name and hotel line only appear with a sender.
  const sender = staffFirstName
    ? `<p style="${P}text-align:center;">${escapeHtml(staffFirstName)}&nbsp;</p>
<p style="${P}text-align:center;"><strong>${escapeHtml(hotelSignature)}</strong></p>`
    : ''
  return `<br>
<p style="${P}text-align:center;"><strong>${greeting}</strong></p>
${sender}`
}

/** 7 – Kleingedrucktes */
export function finePrintBlock() {
  return `<p style="${P}">Bitte beachten Sie unsere AGB.</p>
<p style="${P}"><strong>Wichtiger Sicherheitshinweis:</strong> Mitarbeiter des Hotel Rumer Hof werden Sie niemals &uuml;ber WhatsApp kontaktieren, Zahlungen via PayPal anfordern oder Sie zu sonstigen sicherheitskritischen Handlungen auffordern. Sollten Sie eine solche Nachricht erhalten, handelt es sich nicht um eine Kontaktaufnahme unseres Hauses. Bitte ignorieren Sie diese und wenden Sie sich im Zweifelsfall direkt an unsere Rezeption.</p>`
}
