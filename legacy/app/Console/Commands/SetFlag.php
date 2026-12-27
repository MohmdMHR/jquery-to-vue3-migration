<?php

namespace App\Console\Commands;

use App\Support\Flags;
use Illuminate\Console\Command;

class SetFlag extends Command
{
    protected $signature = 'flags:set {name? : e.g. quotes.vue} {state? : on|off}';

    protected $description = 'Show or flip a strangler-fig cutover flag (instant rollback, no deploy)';

    public function handle(): int
    {
        $name = $this->argument('name');
        $state = $this->argument('state');

        if ($name !== null) {
            if (! in_array($name, Flags::names(), true) || ! in_array($state, ['on', 'off'], true)) {
                $this->error('Usage: flags:set <'.implode('|', Flags::names()).'> <on|off>');

                return self::INVALID;
            }
            Flags::set($name, $state === 'on');
            $this->info("$name is now $state");
        }

        $this->table(['flag', 'state'], collect(Flags::all())->map(fn ($on, $n) => [$n, $on ? 'on (Vue)' : 'off (legacy)'])->values());

        return self::SUCCESS;
    }
}
