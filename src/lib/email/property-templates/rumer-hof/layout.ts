import { escapeHtml } from '@/lib/email/templates'
import type { OfferEmailData } from '@/lib/email/offer-email-data'
import {
  addressBlock,
  bookingInfoBlock,
  finePrintBlock,
  offerIntroBlock,
  optionBlock,
} from './blocks'

/**
 * Parts shared by the Rumer Hof offer mails (single offer and group offer):
 * hotel data, header with hero image and blocks 1–4, closing section, fine
 * print and the document shell. Table layout with inline styles for Outlook,
 * Gmail and Apple Mail; the <style> block only adds the mobile layout.
 */

export const GOLD = '#af9a64'
export const TEXT = '#1a1a1a'
export const FONT = 'font-family:Arial,Helvetica,sans-serif;'
export const TEXT_CELL = `${FONT}font-size:14px;line-height:22.4px;color:${TEXT};`

/** Hotel-specific content that EZHost has no fields for yet. */
export const RUMER_HOF = {
  subject: 'Ihr persönliches Angebot | Hotel Rumer Hof',
  signature: 'Hotel Rumer Hof****',
  legalName: 'Rumer Hof GmbH',
  // Used only while the property's own contact data is not maintained in EZHost.
  fallbackAddressLines: ['Bundesstrasse 11', '6063 Rum', 'Österreich'],
  fallbackPhone: '+43 512262215',
  fallbackEmail: 'info@rumerhof.at',
  website: 'https://www.rumerhof.at/',
  /** Room photos by unit_categories.code; categories without a photo show text only. */
  roomImages: { 'SUP-DZ': 'zimmer.png' } as Record<string, string>,
  /**
   * Guest-facing room texts by unit_categories.code, from the delivered design.
   * The categories' own descriptions in EZHost hold internal notes for staff
   * (room numbers, extra beds), so they never go into guest mails.
   */
  roomDescriptions: {
    'SUP-DZ': 'Unsere Superior-Zimmer bieten höchsten Komfort in ruhiger, sonniger Süd-Lage. Dank ihrer Großzügigkeit sind sie ideal für anspruchsvolle Geschäftsreisende und Erholungssuchende. Jedes Zimmer verfügt über eine Kaffeemaschine, einen Wasserkocher sowie ein Bügelbrett mit Bügeleisen. Der Zugang zum Balkon ermöglicht entspannte Momente an der frischen Luft. Selbstverständlich sind auch Klimaanlage und Kühlschrank vorhanden, um Ihren Aufenthalt noch angenehmer zu gestalten.',
  } as Record<string, string>,
}

export interface RenderOfferOptions {
  /** Absolute origin the images are served from, e.g. https://www.ezhost.at */
  assetBaseUrl: string
  /** Optional personal note from the composer. */
  note?: string
}

export function asset(base: string, file: string) {
  return `${base.replace(/\/$/, '')}/email/rumer-hof/${file}`
}

export type ContactInfo = ReturnType<typeof contact>

export function contact(data: OfferEmailData) {
  const phone = data.hotelPhone ?? RUMER_HOF.fallbackPhone
  const email = data.hotelEmail ?? RUMER_HOF.fallbackEmail
  const website = data.hotelWebsite ?? RUMER_HOF.website
  return {
    addressLines: data.hotelAddressLines.length > 0 ? data.hotelAddressLines : RUMER_HOF.fallbackAddressLines,
    phone,
    phoneHref: `tel:${phone.replace(/[^\d+]/g, '')}`,
    email,
    website,
    websiteLabel: website.replace(/^https?:\/\//, ''),
  }
}

/** Footer contact link; spacing as in the preview (icon 7px before the text, 1px below the baseline). */
export function footerLink(options: RenderOfferOptions, href: string, file: string, label: string) {
  return `<a style="color:#ffffff;text-decoration:none" href="${escapeHtml(href)}"><img width="16" height="16" style="vertical-align:-1px;margin-right:7px;border:0" src="${escapeHtml(asset(options.assetBaseUrl, file))}" alt="">${escapeHtml(label)}</a>`
}

/** Mobile rules for the shared header. */
export const HEADER_MOBILE_CSS = `.m-hdr{font-size:12px!important;line-height:19.2px!important}
.m-logo{padding-left:6px!important;height:98px!important;width:46%!important}
.m-logo img{width:calc(100% - 2px)!important;max-width:200px!important}`

/**
 * White box with logo, contact links, hero image and blocks 1–4.
 * `contacts`: 'bottom' puts the phone/mail lines at the bottom of the logo row
 * (offer design), 'middle' centres them vertically on the logo (group offer).
 */
export function introSection(
  data: OfferEmailData,
  options: RenderOfferOptions,
  info: ContactInfo,
  contacts: 'bottom' | 'middle' = 'bottom',
) {
  const icon = (file: string) =>
    `<img src="${escapeHtml(asset(options.assetBaseUrl, file))}" width="16" height="16" alt="" style="vertical-align:-1px;margin-right:7px;border:0;">`
  const link = (href: string, content: string) =>
    `<a href="${escapeHtml(href)}" style="display:block;color:${TEXT};text-decoration:none;">${content}</a>`

  return `<table role="presentation" class="wrap" width="600" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background-color:#ffffff;border-collapse:collapse;">
<tr><td style="padding:0;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;"><tr>
<td class="m-logo" width="50%" valign="middle" style="padding:7px 0 0 15px;height:120px;vertical-align:middle;"><img src="${escapeHtml(asset(options.assetBaseUrl, 'logo.png'))}" width="200" height="60" alt="Rumer Hof – Hotel Restaurant" style="display:block;width:200px;max-width:100%;height:auto;border:0;"></td>
${contacts === 'middle'
    // Same top/bottom padding as the logo cell, so both centre on the same line.
    ? `<td class="m-hdr" valign="middle" align="right" style="${TEXT_CELL}padding:7px 10px 0 0;text-align:right;vertical-align:middle;">`
    : `<td class="m-hdr" valign="bottom" align="right" style="${TEXT_CELL}padding:7px 10px 20px 0;text-align:right;vertical-align:bottom;">`}
${link(info.phoneHref, `${icon('kopftelefon.png')}${escapeHtml(info.phone)}`)}
${link(`mailto:${info.email}`, `${icon('kopfmail.png')}${escapeHtml(info.email)}`)}
</td></tr></table>
</td></tr>
<tr><td style="padding:0;"><img src="${escapeHtml(asset(options.assetBaseUrl, 'hotel.png'))}" width="600" alt="Eingang des Hotels Rumer Hof" style="display:block;width:100%;height:auto;border:0;"></td></tr>
<tr><td style="${TEXT_CELL}padding:20px;">
${addressBlock(data)}
${bookingInfoBlock(data)}
${offerIntroBlock(data)}
${optionBlock(data)}
</td></tr>
</table>`
}

/** Grey "jetzt kostenpflichtig … buchen" button; disabled until EZHost has offer links. */
export function bookingButton(data: OfferEmailData, label: string, lineHeight: string) {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;max-width:95%;"><tr>
<td bgcolor="#666666" align="center" style="background-color:#666666;border-radius:4px;padding:12px 20px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:${lineHeight};font-weight:bold;color:#ffffff;text-align:center;">${escapeHtml(label)}</td>
</tr></table>`
}

export function noteParagraph(options: RenderOfferOptions) {
  return options.note?.trim()
    ? `<p style="margin:13px 0;">${escapeHtml(options.note.trim()).replace(/\n/g, '<br>')}</p>`
    : ''
}

/** White box after the offer: closing text, note and signature. */
export function closingSection(content: string) {
  return `<table role="presentation" class="wrap" width="600" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background-color:#ffffff;border-collapse:collapse;">
<tr><td style="${TEXT_CELL}padding:20px;">
${content}
</td></tr>
</table>`
}

export function finePrintSection() {
  return `<table role="presentation" class="wrap" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;">
<tr><td align="center" style="${FONT}font-size:12px;line-height:19.2px;color:${TEXT};text-align:center;padding:10px 20px 0;">
${finePrintBlock()}
</td></tr></table>`
}

/**
 * Classic Outlook for Windows (Word engine) ignores max-width, so the
 * `width:100%;max-width:600px` boxes would fill the whole window there. Each
 * box gets a centred 600px table around it that only Outlook sees
 * (conditional comments); every other client ignores it.
 */
export function centerForOutlook(html: string) {
  const open = /<table\b[^>]*\bclass="wrap"[^>]*>/g
  let out = ''
  let last = 0
  for (let match = open.exec(html); match; match = open.exec(html)) {
    // Find the </table> that closes this box, skipping nested tables.
    const tags = /<table\b|<\/table>/g
    tags.lastIndex = match.index + match[0].length
    let depth = 1
    let end = -1
    for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
      depth += tag[0] === '</table>' ? -1 : 1
      if (depth === 0) {
        end = tag.index + tag[0].length
        break
      }
    }
    if (end < 0) break
    out += html.slice(last, match.index)
      + '<!--[if mso]><table role="presentation" width="600" align="center" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->'
      + html.slice(match.index, end)
      + '<!--[if mso]></td></tr></table><![endif]-->'
    last = end
    open.lastIndex = end
  }
  return out + html.slice(last)
}

/** Full document: rows are the cells of the outer grey table, top to bottom. */
export function documentShell({ css, topPadding, rows }: { css: string; topPadding: string; rows: string }) {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(RUMER_HOF.subject)}</title>
<style>
:root{color-scheme:light only;supported-color-schemes:light only}
${css}
</style>
</head>
<body style="margin:0;padding:0;background-color:#e6e6e6;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#e6e6e6" style="background-color:#e6e6e6;border-collapse:collapse;">
<tr><td align="center" style="padding:${topPadding} 0 0;">
${centerForOutlook(rows)}
</table>
</body>
</html>`
}
