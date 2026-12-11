<?php
function fingerprint_fixture(string $b): string {return hash('sha256',$b);}
function implementation_fixture(): string {return 'v1';}
