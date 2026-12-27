<!DOCTYPE html>
<html lang="en" dir="ltr" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"> <head><meta charset="utf-8"> <meta name="x-apple-disable-message-reformatting"> <meta name="viewport" content="width=device-width, initial-scale=1">
</head> <body xml:lang="en" dir="ltr" style="margin: 0; padding: 0; width: 100%; height: 100%; word-break: break-word; background-color: #f3f4f6; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans', Ubuntu, Cantarell, 'Helvetica Neue', sans-serif;"><span style="display: none"><!--[if mso]>
  <xml>
    <o:OfficeDocumentSettings>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
    <w:WordDocument>
      <w:DontUseAdvancedTypographyReadingMail />
    </w:WordDocument>
  </xml>
<![endif]--></span><div role="article" aria-roledescription="email" lang="en" dir="ltr" style="font-size: medium; font-size: max(16px, 1rem)"><!--[if mso]><table role="none" cellpadding="0" cellspacing="0" style="width: 576px" align="center"><tr><td style="background-color: #fffffe; padding: 24px"><![endif]--> <div style="margin: 0 auto; max-width: 576px; background-color: #fffffe; padding: 24px;"><h1 style="margin: 0; font-size: 24px; line-height: 32px; color: #111827;">Your quote {{ $quote->reference }}</h1> <p style="margin-top: 16px; font-size: 16px; line-height: 24px; color: #4b5563;">Hello {{ $quote->customer->name }},</p> <p style="margin-top: 16px; font-size: 16px; line-height: 24px; color: #4b5563;">Thank you for your request. Here is a summary of your quote. Amounts are in Moroccan dirhams (MAD).</p> <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0;font-family:Arial,sans-serif;font-size:14px;color:#111827">
  <tr>
    <th align="left" style="padding:8px;border-bottom:2px solid #e5e7eb">Item</th>
    <th align="right" style="padding:8px;border-bottom:2px solid #e5e7eb">Qty</th>
    <th align="right" style="padding:8px;border-bottom:2px solid #e5e7eb">Amount</th>
  </tr>
  @foreach ($quote->lines as $line)
  <tr>
    <td style="padding:8px;border-bottom:1px solid #f3f4f6">{{ $line->description }}</td>
    <td align="right" style="padding:8px;border-bottom:1px solid #f3f4f6">{{ $line->quantity }}</td>
    <td align="right" style="padding:8px;border-bottom:1px solid #f3f4f6">{{ \App\Support\Money::format($line->line_total_minor) }}</td>
  </tr>
  @endforeach
  <tr><td colspan="2" align="right" style="padding:8px">Subtotal</td><td align="right" style="padding:8px">{{ \App\Support\Money::format($quote->subtotal_minor) }}</td></tr>
  @if ($quote->discount_minor > 0)
  <tr><td colspan="2" align="right" style="padding:8px">Discount</td><td align="right" style="padding:8px">-{{ \App\Support\Money::format($quote->discount_minor) }}</td></tr>
  @endif
  <tr><td colspan="2" align="right" style="padding:8px">VAT</td><td align="right" style="padding:8px">{{ \App\Support\Money::format($quote->vat_minor) }}</td></tr>
  <tr><td colspan="2" align="right" style="padding:8px;font-weight:bold">Total</td><td align="right" style="padding:8px;font-weight:bold">{{ \App\Support\Money::format($quote->total_minor) }}</td></tr>
</table> <div><a style="display: inline-block; border-radius: 4px; background-color: #1d4ed8; padding: 16px 24px; font-size: 16px; line-height: 1; color: #fffffe; text-decoration: none; mso-padding-alt: 0;" href="https://example.test/portal"><!--[if mso]><i style="mso-font-width: 150%; mso-text-raise: 31px;" hidden>&emsp;</i><![endif]--> <span style="mso-text-raise: 16px;">View it in your portal</span> <!--[if mso]><i style="mso-font-width: 150%;" hidden>&emsp;&#8203;</i><![endif]--></a></div> <p style="margin-top: 16px; font-size: 14px; line-height: 20px; color: #4b5563;">This is a demo email from a portfolio project. No real company or customer is involved.</p></div> <!--[if mso]></td></tr></table><![endif]--></div></body></html>