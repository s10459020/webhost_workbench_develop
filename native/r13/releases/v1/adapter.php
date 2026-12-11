<?php
declare(strict_types=1);

return [
    'adapterId' => 'r13-adapter-v1',
    'implementation' => 'sha256-direct',
    'fingerprint' => static fn(string $bytes): string => hash('sha256', $bytes),
    'applyOracle' => static fn(string $before, string $after): string => $after,
    'recoverOracle' => static fn(string $before, string $after): string => $before,
];
