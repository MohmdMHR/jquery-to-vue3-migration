<?php

namespace App\Mail;

use App\Models\Quote;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Uses the Maizzle-built view emails/quote.blade.php (source: emails/emails/quote.vue). */
class QuoteMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Quote $quote) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Your quote {$this->quote->reference}");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.quote', with: ['quote' => $this->quote->loadMissing(['customer', 'lines'])]);
    }
}
