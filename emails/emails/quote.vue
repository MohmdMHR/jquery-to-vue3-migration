<!--
  Quote email. Built by Maizzle into legacy/resources/views/emails/quote.blade.php.
  Blade expressions sit inside Raw blocks so Vue leaves them alone; Blade escapes them at send time.
-->
<template>
  <!-- explicit Html/Head/Body instead of Layout: no web-font request from the customer's inbox (privacy) -->
  <Html lang="en">
    <Head />
    <Body class="bg-gray-100 font-sans">
      <Tailwind>
    <Container class="max-w-xl bg-white p-6">
      <Heading class="text-2xl text-gray-900">Your quote <Raw>{{ $quote->reference }}</Raw></Heading>
      <Text class="text-gray-600">Hello <Raw>{{ $quote->customer->name }}</Raw>,</Text>
      <Text class="text-gray-600">Thank you for your request. Here is a summary of your quote. Amounts are in Moroccan dirhams (MAD).</Text>

      <Raw>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0;font-family:Arial,sans-serif;font-size:14px;color:#111827">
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
        </table>
      </Raw>

      <Button href="https://example.test/portal" class="bg-blue-700">View it in your portal</Button>
      <Text class="text-sm text-gray-600">This is a demo email from a portfolio project. No real company or customer is involved.</Text>
    </Container>
      </Tailwind>
    </Body>
  </Html>
</template>
