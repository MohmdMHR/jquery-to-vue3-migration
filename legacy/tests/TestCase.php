<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // PHP tests never depend on a front-end build: CI runs them before (or without) `vite build`
        $this->withoutVite();
    }
}
