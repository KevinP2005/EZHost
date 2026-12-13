import { escapeHtml } from '@/lib/email/templates'
import type { OfferEmailData, OfferRoomGroup } from '@/lib/email/offer-email-data'
import { letterSalutation, offerClosingBlock, signatureBlock } from './blocks'
import { formatDate, formatMoney } from './format'
import {
  FONT,
  GOLD,
  HEADER_MOBILE_CSS,
  RUMER_HOF,
  TEXT,
  asset,
  bookingButton,
  closingSection,
  contact,
  documentShell,
  finePrintSection,
  footerLink,
  introSection,
  noteParagraph,
  type RenderOfferOptions,
} from './layout'

export type { RenderOfferOptions }

/**
 * Rumer Hof offer mail (one or a few rooms, one box per room type), built from
 * the design delivered on 12.12.2026 (EZHost-Rumer-Hof-Angebotsmail.zip).
 */

/**
 * As in the original: the nightly room price split per person. Display only –
 * the price itself comes from EZHost. With children the split would be
 * misleading (they may be free or discounted), so those rooms show the room price.
 */
function unitPriceLabel(group: OfferRoomGroup, money: (value: number) => string) {
  if (group.nightlyRate == null) return ''
  if (group.children === 0 && group.adults > 0) {
    return `${money(Math.round((group.nightlyRate / group.adults) * 100) / 100)}/Person`
  }
  return `${money(group.nightlyRate)}/Nacht`
}

function guestLine(group: OfferRoomGroup) {
  const parts = [`${group.adults} x ${group.adults === 1 ? 'Erwachsener' : 'Erwachsene'}`]
  if (group.children > 0) {
    const ages = group.childAgeGroups.length > 0 ? ` (${group.childAgeGroups.join(', ')} Jahre)` : ''
    parts.push(`${group.children} x ${group.children === 1 ? 'Kind' : 'Kinder'}${ages}`)
  }
  return `${parts.join(', ')} pro Zimmer`
}

function priceRow(label: string, unit: string, amount: string) {
  return `<tr><td style="padding:5px 20px 25px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
<tr>
<td class="m-full m-plabel" width="60%" valign="bottom" style="${FONT}font-size:14px;line-height:22.4px;color:${TEXT};vertical-align:bottom;">${label}</td>
<td class="m-half m-left" width="20%" valign="bottom" align="right" style="${FONT}font-size:14px;line-height:22.4px;color:${TEXT};text-align:right;vertical-align:bottom;">${unit}</td>
<td class="m-half" width="20%" valign="bottom" align="right" style="${FONT}font-size:14px;line-height:22.4px;color:${TEXT};text-align:right;vertical-align:bottom;"><strong>${amount}</strong></td>
</tr></table></td></tr>`
}

function bar(text: string, center = false) {
  return `<tr><td bgcolor="${GOLD}" style="background-color:${GOLD};color:#ffffff;${FONT}font-size:14px;line-height:22.4px;padding:5px 20px;${center ? 'text-align:center;' : ''}">${text}</td></tr>`
}

function roomGroup(group: OfferRoomGroup, data: OfferEmailData, options: RenderOfferOptions) {
  const money = (value: number) => escapeHtml(formatMoney(value, data.currency))
  const checkIn = escapeHtml(formatDate(group.checkIn, data.timezone))
  const checkOut = escapeHtml(formatDate(group.checkOut, data.timezone))
  const image = group.categoryCode ? RUMER_HOF.roomImages[group.categoryCode] : undefined
  const title = `${group.quantity} x ${escapeHtml(group.roomLabel)}`

  const details = [
    `<strong>Anreise:</strong> ${checkIn}`,
    `<strong>Abreise:</strong> ${checkOut}`,
    `<strong>Nächte:</strong> ${group.nights}`,
    `<strong>Erwachsene:</strong> ${group.adults}`,
    group.children > 0
      ? `<strong>Kinder:</strong> ${group.children}${group.childAgeGroups.length > 0 ? ` (${escapeHtml(group.childAgeGroups.join(', '))} Jahre)` : ''}`
      : null,
    group.rateLabel ? `<strong>Rate:</strong> ${escapeHtml(group.rateLabel.replace(/\s*\r?\n\s*/g, ' '))}` : null,
  ].filter(Boolean).join('<br>')

  const detailsCell = `<td class="m-full m-details" valign="top" ${image ? 'width="50%"' : ''} style="${FONT}font-size:14px;line-height:22.4px;color:${TEXT};padding:32px 20px 10px;vertical-align:top;">${details}</td>`
  const roomRow = image
    ? `<tr><td style="padding:0;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;"><tr>
<td class="m-full" width="50%" valign="top" style="padding:0;vertical-align:top;"><img src="${escapeHtml(asset(options.assetBaseUrl, image))}" width="300" alt="${escapeHtml(group.roomLabel)}" style="display:block;width:100%;max-width:300px;height:auto;border:0;"></td>
${detailsCell}
</tr></table></td></tr>`
    : `<tr>${detailsCell}</tr>`

  const services = [
    group.localTax != null && group.localTax > 0
      ? priceRow(`${group.adults} x exkl. Ortstaxe`, '', money(group.localTax))
      : null,
    ...group.extras.map((extra) => priceRow(escapeHtml(extra.label), '', money(extra.amount))),
  ].filter(Boolean)

  // Line breaks entered in the rate text are kept here, as in the original price row.
  const rateText = group.rateLabel ? `${escapeHtml(group.rateLabel).replace(/\r?\n/g, '<br>')}<br>` : ''
  const unitPrice = unitPriceLabel(group, money)
  const roomDescription = group.categoryCode ? RUMER_HOF.roomDescriptions[group.categoryCode] : undefined

  return `<tr><td align="center" style="padding:0;">
<table role="presentation" class="wrap" width="600" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background-color:#ffffff;border-collapse:collapse;">
<tr><td class="m-title" bgcolor="${GOLD}" align="center" style="background-color:${GOLD};color:#ffffff;${FONT}font-size:20px;line-height:40px;text-align:center;">${title}</td></tr>
${roomRow}
${roomDescription ? `<tr><td style="${FONT}font-size:14px;line-height:22.4px;color:${TEXT};padding:20px;">${escapeHtml(roomDescription)}</td></tr>` : ''}
${bar(escapeHtml(guestLine(group)))}
${priceRow(`${rateText}(${checkIn} - ${checkOut})`, unitPrice, money(group.subtotal))}
${services.length > 0 ? `${bar('Leistungen pro Zimmer', true)}\n${services.join('\n')}` : ''}
<tr><td style="padding:0;border-top:2px solid ${GOLD};border-bottom:2px solid ${GOLD};">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;"><tr>
<td class="m-total" width="60%" align="right" valign="middle" style="${FONT}font-size:16px;line-height:25.6px;color:${TEXT};text-align:right;padding:0 20px 0 0;vertical-align:middle;"><strong>Gesamtpreis pro Zimmer:</strong></td>
<td width="40%" bgcolor="${GOLD}" align="center" valign="middle" style="background-color:${GOLD};color:#ffffff;${FONT}font-size:20px;line-height:62px;text-align:center;">${money(group.roomTotal)}</td>
</tr></table></td></tr>
</table></td></tr>`
}

const MOBILE_CSS = `@media only screen and (max-width:540px){
.m-full{display:block!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important}
.m-half{box-sizing:border-box!important}
.m-full img{max-width:100%!important}
.m-details{padding:20px 20px 0!important}
.m-half{display:inline-block!important;width:50%!important}
.m-left{text-align:left!important}
.m-title{font-size:18px!important}
.m-total{padding:6px 12px!important}
${HEADER_MOBILE_CSS.split('\n')[0]}
.m-plabel{padding-bottom:6px!important}
${HEADER_MOBILE_CSS.split('\n').slice(1).join('\n')}
.m-foot-left{padding:30px 20px 8px!important}
.m-foot-right{padding:8px 20px 30px!important}
}`

function renderHtml(data: OfferEmailData, options: RenderOfferOptions) {
  const info = contact(data)
  const rows = `
${introSection(data, options, info)}

</td></tr>
<tr><td align="center" bgcolor="#cccccc" style="background-color:#cccccc;padding:20px 0 30px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
${data.groups.map((group, index) => `${index > 0 ? '<tr><td style="height:20px;line-height:20px;font-size:0;">&nbsp;</td></tr>' : ''}${roomGroup(group, data, options)}`).join('\n')}
<tr><td align="center" style="padding:30px 0 0;">
${bookingButton(data, `jetzt kostenpflichtig für ${formatMoney(data.offerTotal, data.currency)} buchen`, '18px')}
</td></tr>
</table>
</td></tr>

<tr><td align="center" style="padding:0;">
${closingSection(`${offerClosingBlock()}
${noteParagraph(options)}
${signatureBlock(data, RUMER_HOF.signature)}`)}
</td></tr>

<tr><td align="center" style="padding:0;">
<table role="presentation" class="wrap" width="600" bgcolor="${GOLD}" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background-color:${GOLD};border-collapse:collapse;">
<tr>
<td class="m-full m-foot-left" align="left" valign="middle" width="50%" style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22.4px;color:#ffffff;vertical-align:middle;padding:30px 0 30px 20px;text-align:left"><strong>${escapeHtml(RUMER_HOF.legalName)}</strong><br>${info.addressLines.map(escapeHtml).join('<br>')}</td>
<td class="m-full m-foot-right" align="right" valign="middle" width="50%" style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22.4px;color:#ffffff;vertical-align:middle;padding:30px 20px 30px 0;text-align:right">${footerLink(options, info.phoneHref, 'telefon.png', info.phone)}<br>
${footerLink(options, `mailto:${info.email}`, 'mail.png', info.email)}<br>
${footerLink(options, info.website, 'web.png', info.websiteLabel)}</td>
</tr></table>
</td></tr>

<tr><td align="center" style="padding:0 0 16px;">
${finePrintSection()}
</td></tr>`
  return documentShell({ css: MOBILE_CSS, topPadding: '9px', rows })
}

function renderText(data: OfferEmailData, note?: string) {
  const money = (value: number) => formatMoney(value, data.currency)
  const info = contact(data)
  const lines = [
    'Ihr persönliches Angebot',
    '',
    `Buchungsreferenz: ${data.reference}`,
    '',
    letterSalutation(data),
    '',
    'vielen Dank für Ihre Anfrage.',
    'Wir haben folgendes Angebot für Sie zusammengestellt:',
  ]
  if (data.optionExpiresAt) {
    lines.push('', `Ihre Reservierung wurde vorerst als Option gebucht. Bitte geben Sie uns Rückmeldung bis zum ${formatDate(data.optionExpiresAt, data.timezone)} ob die Buchung fixiert wird.`)
  }
  for (const group of data.groups) {
    lines.push(
      '',
      `${group.quantity} x ${group.roomLabel}`,
      `Anreise: ${formatDate(group.checkIn, data.timezone)}  Abreise: ${formatDate(group.checkOut, data.timezone)}  Nächte: ${group.nights}`,
      guestLine(group),
    )
    if (group.rateLabel) lines.push(`Rate: ${group.rateLabel.replace(/\s*\r?\n\s*/g, ' ')}`)
    lines.push(`Übernachtung: ${money(group.subtotal)}`)
    if (group.localTax != null && group.localTax > 0) lines.push(`${group.adults} x exkl. Ortstaxe: ${money(group.localTax)}`)
    for (const extra of group.extras) lines.push(`${extra.label}: ${money(extra.amount)}`)
    lines.push(`Gesamtpreis pro Zimmer: ${money(group.roomTotal)}`)
  }
  lines.push('', `Gesamtpreis des Angebots: ${money(data.offerTotal)}`)
  if (note?.trim()) lines.push('', note.trim())
  lines.push(
    '',
    'Haben Sie noch Fragen zu unserem Angebot oder wünschen Sie weitere Informationen? Unser Team steht Ihnen jederzeit gerne persönlich zur Verfügung.',
    '',
    `Mit freundlichen Grüßen${data.hotelCity ? ` aus ${data.hotelCity}` : ''}`,
  )
  if (data.staffName) lines.push(data.staffName.split(/\s+/)[0], RUMER_HOF.signature)
  lines.push('', RUMER_HOF.legalName, ...info.addressLines, info.phone, info.email, info.website)
  return lines.join('\n')
}

export function renderRumerHofOffer(data: OfferEmailData, options: RenderOfferOptions) {
  return {
    subject: RUMER_HOF.subject,
    html: renderHtml(data, options),
    text: renderText(data, options.note),
  }
}
