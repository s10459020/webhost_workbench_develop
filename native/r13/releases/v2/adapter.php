<?php
declare(strict_types=1);

return [
    'adapterId' => 'r13-adapter-v2',
    'implementation' => 'sha256-streamed',
    'fingerprint' => static function (string $bytes): string { $ctx = hash_init('sha256'); hash_update($ctx, $bytes); return hash_final($ctx); },
    'applyOracle' => static function (string $before, string $after): string { $copy = ''; foreach (str_split($after, 8192) as $chunk) $copy .= $chunk; return $copy; },
    'recoverOracle' => static function (string $before, string $after): string { $copy = ''; foreach (str_split($before, 8192) as $chunk) $copy .= $chunk; return $copy; },
];
