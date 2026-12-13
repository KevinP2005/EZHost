import { escapeHtml } from '@/lib/email/templates'
import type { OfferEmailData, OfferRoomGroup } from '@/lib/email/offer-email-data'
import { letterSalutation, offerClosingBlock, signatureBlock } from './blocks'
import { formatDate, formatMoney } from './format'
import { DEFAULT_GROUP_CONDITIONS, groupConditionsToText, renderGroupConditions } from './group-conditions'
import {
  FONT,
  GOLD,
  HEADER_MOBILE_CSS,
  RUMER_HOF,
  TEXT,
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

/**
 * Rumer Hof group offer, built from the design delivered on 13.12.2026
 * (EZHost-Rumer-Hof-Gruppenangebot.zip). Instead of one box per room type it
 * lists the whole group as price lines per guest group, followed by the
 * property's editable group conditions.
 *
 * All amounts are the ones EZHost stored on the stays (see offer-email-data.ts);
 * this module only adds them up for display.
 */

export interface GroupPriceLine {
  label: string
  /** e.g. "€ 72,00/Person/Nacht"; null when EZHost stored no nightly price. */
  unitPrice: string | null
  amount: number
}

export interface GroupOfferSummary {
  checkIn: string | null
  checkOut: string | null
  rooms: number
  prices: GroupPriceLine[]
  services: GroupPriceLine[]
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many)
const nightsLabel = (nights: number) => `${nights} ${plural(nights, 'Nacht', 'Nächte')}`
const round2 = (value: number) => Math.round(value * 100) / 100

function roomOccupancy(group: OfferRoomGroup) {
  const parts = [`${group.adults} ${plural(group.adults, 'Erwachsener', 'Erwachsene')}`]
  if (group.children > 0) {
    const ages = group.childAgeGroups.length > 0 ? ` ${group.childAgeGroups.join(', ')} Jahre` : ''
    parts.push(`${group.children} ${plural(group.children, 'Kind', 'Kinder')}${ages}`)
  }
  return parts.join(', ')
}

/**
 * Groups the offer's rooms into price lines. Adults-only rooms become lines per
 * person: same nights, rate and price per person and night are added up, any
 * other price stays on its own line. Rooms with children keep their room price,
 * because EZHost prices rooms, not children – a per-person split would invent prices.
 */
export function summarizeGroupOffer(data: OfferEmailData): GroupOfferSummary {
  const money = (value: number) => formatMoney(value, data.currency)
  const showRate = new Set(data.groups.map((group) => group.rateLabel ?? '')).size > 1

  type Line = { quantity: number; amount: number; build: (quantity: number) => Omit<GroupPriceLine, 'amount'> }
  const lines = new Map<string, Line>()
  const add = (key: string, quantity: number, amount: number, build: Line['build']) => {
    const line = lines.get(key)
    if (line) {
      line.quantity += quantity
      line.amount += amount
    } else {
      lines.set(key, { quantity, amount, build })
    }
  }

  for (const group of data.groups) {
    const rate = showRate && group.rateLabel ? ` – ${group.rateLabel.replace(/\s*\r?\n\s*/g, ' ')}` : ''
    const amount = group.subtotal * group.quantity

    if (group.children === 0 && group.adults > 0 && group.nightlyRate != null) {
      const perPerson = round2(group.nightlyRate / group.adults)
      add(JSON.stringify(['person', group.nights, group.rateLabel, perPerson]), group.adults * group.quantity, amount, (quantity) => ({
        label: `${quantity} x ${plural(quantity, 'Erwachsener', 'Erwachsene')} für ${nightsLabel(group.nights)}${rate}`,
        unitPrice: `${money(perPerson)}/Person/Nacht`,
      }))
    } else {
      add(
        JSON.stringify(['room', group.nights, group.rateLabel, group.nightlyRate, group.adults, group.children, group.childAgeGroups]),
        group.quantity,
        amount,
        (quantity) => ({
          label: `${quantity} x Zimmer (${roomOccupancy(group)}) für ${nightsLabel(group.nights)}${rate}`,
          unitPrice: group.nightlyRate != null ? `${money(group.nightlyRate)}/Zimmer/Nacht` : null,
        }),
      )
    }
  }

  const taxedGuests = data.groups.reduce((sum, group) => sum + (group.localTax ? group.adults * group.quantity : 0), 0)
  const localTax = data.groups.reduce((sum, group) => sum + (group.localTax ?? 0) * group.quantity, 0)
  const extras = new Map<string, { count: number; amount: number }>()
  for (const group of data.groups) {
    for (const extra of group.extras) {
      const entry = extras.get(extra.label) ?? { count: 0, amount: 0 }
      entry.count += group.quantity
      entry.amount += extra.amount * group.quantity
      extras.set(extra.label, entry)
    }
  }

  return {
    checkIn: data.groups.map((group) => group.checkIn).sort()[0] ?? null,
    checkOut: data.groups.map((group) => group.checkOut).sort().at(-1) ?? null,
    rooms: data.groups.reduce((sum, group) => sum + group.quantity, 0),
    prices: [...lines.values()].map((line) => ({ ...line.build(line.quantity), amount: line.amount })),
    services: [
      ...(localTax > 0 ? [{ label: `${taxedGuests} x exkl. Ortstaxe`, unitPrice: null, amount: localTax }] : []),
      ...[...extras].map(([label, entry]) => ({
        label: entry.count > 1 ? `${entry.count} x ${label}` : label,
        unitPrice: null,
        amount: entry.amount,
      })),
    ],
  }
}

const ROW_TEXT = `${FONT}font-size:14px;line-height:22px;color:${TEXT};`

/**
 * One price line: label and unit price left (stacked on mobile), amount right.
 * 79/21 % of the 580 px row box gives the original columns 280/168/112 px.
 */
function priceLine(line: GroupPriceLine, currency: string, first: boolean) {
  const border = first ? '' : `border-top:1px solid ${GOLD};`
  return `<tr><td style="padding:0;${border}">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;"><tr>
<td class="g-left" width="79%" valign="top" style="padding:5px 0 5px 10px;vertical-align:top;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;"><tr>
<td class="g-stack" width="62.5%" valign="top" style="${ROW_TEXT}vertical-align:top;">${escapeHtml(line.label)}</td>
<td class="g-stack g-unit" width="37.5%" valign="top" align="right" style="${ROW_TEXT}vertical-align:top;text-align:right;">${line.unitPrice ? escapeHtml(line.unitPrice) : ''}</td>
</tr></table>
</td>
<td class="g-amount" width="21%" valign="top" align="right" style="${ROW_TEXT}padding:5px 10px 5px 0;vertical-align:top;text-align:right;white-space:nowrap;"><strong>${escapeHtml(formatMoney(line.amount, currency))}</strong></td>
</tr></table>
</td></tr>`
}

function priceTable(lines: GroupPriceLine[], currency: string) {
  return `<tr><td style="padding:0 10px 20px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
${lines.map((line, index) => priceLine(line, currency, index === 0)).join('\n')}
</table>
</td></tr>`
}

function goldBar(text: string) {
  return `<tr><td bgcolor="${GOLD}" align="center" style="background-color:${GOLD};color:#ffffff;${FONT}font-size:14px;line-height:33px;text-align:center;">${text}</td></tr>`
}

const MOBILE_CSS = `@media only screen and (max-width:540px){
${HEADER_MOBILE_CSS}
.g-left{width:auto!important}
.g-stack{display:block!important;width:auto!important}
.g-unit{text-align:left!important}
.g-amount{width:1%!important;vertical-align:middle!important;padding-left:0!important}
.m-ul{padding-left:22px!important}
.g-foot{font-size:12px!important;line-height:19.2px!important}
.g-foot-left{width:auto!important}
.g-foot-right{width:1%!important;white-space:nowrap!important;padding-left:8px!important}
}
@media only screen and (max-width:340px){
.g-foot-left,.g-foot-right{display:block!important;width:auto!important;box-sizing:border-box!important}
.g-foot-left{padding-bottom:0!important}
.g-foot-right{padding:8px 20px 39px!important;text-align:left!important}
}`

function renderHtml(data: OfferEmailData, options: RenderOfferOptions) {
  const info = contact(data)
  const summary = summarizeGroupOffer(data)
  const date = (value: string | null) => (value ? escapeHtml(formatDate(value, data.timezone)) : '')
  const details = [
    summary.checkIn ? `<strong>Anreise:</strong> ${date(summary.checkIn)}` : null,
    summary.checkOut ? `<strong>Abreise:</strong> ${date(summary.checkOut)}` : null,
    `<strong>Zimmer:</strong> ${summary.rooms}`,
  ].filter(Boolean).join('<br>')
  // Without any priced room there is nothing to book: no button, no invented total.
  const button = summary.prices.length > 0
    ? `<tr><td align="center" style="padding:30px 0 0;">
${bookingButton(data, `jetzt kostenpflichtig für ${formatMoney(data.offerTotal, data.currency)} buchen`, '19px')}
</td></tr>`
    : ''

  const footerCell = `${FONT}font-size:14px;line-height:22.4px;color:#ffffff;vertical-align:top;`
  const rows = `
${introSection(data, options, info, 'middle')}

</td></tr>
<tr><td align="center" bgcolor="#cdcdcd" style="background-color:#cdcdcd;padding:20px 0 30px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
<tr><td align="center" style="padding:0;">
<table role="presentation" class="wrap" width="600" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background-color:#ffffff;border-collapse:collapse;">
<tr><td style="${FONT}font-size:14px;line-height:22.4px;color:${TEXT};padding:15px 20px 20px;">${details}</td></tr>
${summary.prices.length > 0 ? `${goldBar('Preise')}\n${priceTable(summary.prices, data.currency)}` : ''}
${summary.services.length > 0 ? `${goldBar('Leistungen')}\n${priceTable(summary.services, data.currency)}` : ''}
</table>
</td></tr>
${button}
</table>
</td></tr>

<tr><td align="center" style="padding:0;">
${closingSection(`${renderGroupConditions(data.groupConditionsText ?? DEFAULT_GROUP_CONDITIONS)}
${offerClosingBlock()}
${noteParagraph(options)}
${signatureBlock(data, RUMER_HOF.signature)}`)}
</td></tr>

<tr><td align="center" style="padding:0;">
<table role="presentation" class="wrap" width="600" bgcolor="${GOLD}" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background-color:${GOLD};border-collapse:collapse;">
<tr>
<td class="g-foot g-foot-left" width="50%" valign="top" style="${footerCell}padding:20px 0 39px 20px;text-align:left;"><strong>${escapeHtml(RUMER_HOF.legalName)}</strong><br>${info.addressLines.map(escapeHtml).join('<br>')}</td>
<td class="g-foot g-foot-right" width="50%" valign="middle" align="right" style="${footerCell}padding:20px 20px 39px 0;text-align:right;vertical-align:middle;">${footerLink(options, info.phoneHref, 'telefon.png', info.phone)}<br>
${footerLink(options, `mailto:${info.email}`, 'mail.png', info.email)}<br>
${footerLink(options, info.website, 'web.png', info.websiteLabel)}</td>
</tr></table>
</td></tr>

<tr><td align="center" style="padding:0 0 16px;">
${finePrintSection()}
</td></tr>`
  return documentShell({ css: MOBILE_CSS, topPadding: '17px', rows })
}

function renderText(data: OfferEmailData, note?: string) {
  const money = (value: number) => formatMoney(value, data.currency)
  const info = contact(data)
  const summary = summarizeGroupOffer(data)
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
  lines.push('')
  if (summary.checkIn) lines.push(`Anreise: ${formatDate(summary.checkIn, data.timezone)}`)
  if (summary.checkOut) lines.push(`Abreise: ${formatDate(summary.checkOut, data.timezone)}`)
  lines.push(`Zimmer: ${summary.rooms}`)
  const block = (title: string, entries: GroupPriceLine[]) => {
    if (entries.length === 0) return
    lines.push('', title)
    for (const entry of entries) {
      lines.push(`${entry.label}${entry.unitPrice ? ` à ${entry.unitPrice}` : ''}: ${money(entry.amount)}`)
    }
  }
  block('Preise', summary.prices)
  block('Leistungen', summary.services)
  if (summary.prices.length > 0) lines.push('', `Gesamtpreis des Angebots: ${money(data.offerTotal)}`)
  lines.push('', groupConditionsToText(data.groupConditionsText ?? DEFAULT_GROUP_CONDITIONS))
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

export function renderRumerHofGroupOffer(data: OfferEmailData, options: RenderOfferOptions) {
  return {
    subject: RUMER_HOF.subject,
    html: renderHtml(data, options),
    text: renderText(data, options.note),
  }
}
