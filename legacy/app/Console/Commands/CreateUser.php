<?php

namespace App\Console\Commands;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

/** Create a staff or portal login on a host without the demo accounts (production). */
class CreateUser extends Command
{
    protected $signature = 'users:create {email} {--staff : sales staff (quoting tool)} {--customer= : customer id for a portal login} {--name=}';

    protected $description = 'Create a staff or customer-portal login (asks for the password)';

    public function handle(): int
    {
        $email = mb_strtolower((string) $this->argument('email'));
        $staff = (bool) $this->option('staff');
        $customerId = $this->option('customer');
        if ($staff === ($customerId !== null)) {
            $this->error('Choose exactly one: --staff or --customer=<id>');

            return self::INVALID;
        }
        if ($customerId !== null && ! ctype_digit((string) $customerId)) {
            $this->error('--customer must be a numeric customer id'); // MySQL would cast "1abc" to 1 (R13-04)

            return self::INVALID;
        }
        if ($customerId !== null && ! Customer::whereKey((int) $customerId)->exists()) {
            $this->error("No customer with id $customerId");

            return self::INVALID;
        }
        $password = (string) $this->secret('Password (at least 12 characters)');
        $v = Validator::make(['email' => $email, 'password' => $password], [
            'email' => ['required', 'email:rfc', 'unique:users,email'],
            'password' => ['required', 'string', 'min:12'],
        ]);
        if ($v->fails()) {
            foreach ($v->errors()->all() as $message) {
                $this->error($message);
            }

            return self::INVALID;
        }
        $user = User::create(['name' => $this->option('name') ?: $email, 'email' => $email, 'password' => $password, 'customer_id' => $customerId === null ? null : (int) $customerId]);
        $user->forceFill(['is_staff' => $staff])->save();
        $this->info(($staff ? 'Staff' : 'Portal')." login created for $email");

        return self::SUCCESS;
    }
}
