<?php
function fingerprint_fixture(string $b): string {$h=hash_init('sha256');hash_update($h,$b);return hash_final($h);}
function implementation_fixture(): string {return 'v2';}
