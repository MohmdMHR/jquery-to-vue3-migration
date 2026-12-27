<?php

namespace App\Http\Requests\Api\Concerns;

use App\Domain\Shared\Phone;

/** Field rules mirrored from the Zod schemas; both sides run contracts/fixtures/validation-cases.json. */
trait SharedRules
{
    /** @return list<string> */
    protected function personNameRules(): array
    {
        return ['required', 'string', 'min:2', 'max:100', 'not_regex:/[\x00-\x1F\x7F]/'];
    }

    /** @return list<mixed> */
    protected function emailRules(): array
    {
        return ['required', 'string', 'max:254', 'email:rfc'];
    }

    /** @return list<string> */
    protected function phoneRules(): array
    {
        return ['required', 'string', 'regex:'.Phone::MOROCCAN];
    }

    protected function trimAndNormalise(array $trim, array $phones = []): void
    {
        $data = [];
        foreach ($trim as $key) {
            if (is_string($this->input($key))) {
                $data[$key] = trim($this->input($key));
            }
        }
        // emails compare case-insensitively in MySQL's unique index: store them lower-case so validation agrees
        if (in_array('email', $trim, true) && is_string($this->input('email'))) {
            $data['email'] = mb_strtolower(trim($this->input('email')));
        }
        foreach ($phones as $key) {
            $data[$key] = Phone::normalise($this->input($key));
        }
        $this->merge($data);
    }
}
