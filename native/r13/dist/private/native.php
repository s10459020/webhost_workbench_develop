<?php
declare(strict_types=1);

/* WHW R13 Native: bounded local filesystem runtime. No shell, URL proxy, SQL, or arbitrary path input. */
const WHW_NATIVE_SCHEMA = 'whw.r13.native';
const WHW_NATIVE_VERSION = '1';
const WHW_NATIVE_MAX_BODY = 65536;
const WHW_NATIVE_MAX_FILE = 262144;

function whw_fail(string $code, int $status = 400, array $details = []): never {
    throw new RuntimeException($code . ($details ? ':' . json_encode($details, JSON_UNESCAPED_SLASHES) : ''), $status);
}
function whw_root(): string {
    $root = getenv('WHW_NATIVE_ROOT');
    if (!is_string($root) || $root === '' || !is_dir($root) || is_link($root)) whw_fail('ROOT_NOT_CONFIGURED', 503);
    $real = realpath($root);
    if ($real === false) whw_fail('ROOT_NOT_CONFIGURED', 503);
    return $real;
}
function whw_fixed_resources(): array {
    return [
        'index' => ['path' => 'workspace/index.html', 'kind' => 'file', 'writable' => true],
        'config' => ['path' => 'workspace/config.json', 'kind' => 'file', 'writable' => true],
        'notes' => ['path' => 'workspace/notes.txt', 'kind' => 'file', 'writable' => true],
        'new_note' => ['path' => 'workspace/new-note.txt', 'kind' => 'file', 'writable' => true],
    ];
}
function whw_state_path(string $root): string { return $root . DIRECTORY_SEPARATOR . '.whw-r13-state.json'; }
function whw_sha(string $bytes): string { return hash('sha256', $bytes); }
function whw_atomic(string $path, string $bytes): void {
    if (strlen($bytes) > WHW_NATIVE_MAX_FILE) whw_fail('FILE_TOO_LARGE', 413);
    $tmp = $path . '.tmp-' . bin2hex(random_bytes(8));
    $fh = fopen($tmp, 'xb');
    if ($fh === false) whw_fail('WRITE_OPEN_FAILED', 500);
    try {
        if (fwrite($fh, $bytes) !== strlen($bytes) || !fflush($fh)) whw_fail('WRITE_FAILED', 500);
        if (function_exists('fsync')) @fsync($fh);
    } finally { fclose($fh); }
    if (!rename($tmp, $path)) { @unlink($tmp); whw_fail('WRITE_COMMIT_FAILED', 500); }
}
function whw_identity(string $root, array $state): array {
    $scope = 'local-root/workspace';
    $instance = 'native-' . substr(hash('sha256', $root . '|' . $scope), 0, 24);
    return [
        'instance' => $instance,
        'context' => 'whw-r13-native-local',
        'build' => 'r13-native-1',
        'provenance' => 'true-local',
        'scope' => $scope,
        'lineageId' => $state['lineageId'],
        'workId' => $state['workId'],
        'generation' => $state['generation'],
        'stateRevision' => $state['stateRevision'],
        'observationRevision' => $state['observationRevision'],
    ];
}
function whw_new_state(): array {
    $lineage = 'lineage-' . bin2hex(random_bytes(12));
    return [
        'schema' => WHW_NATIVE_SCHEMA . '.state', 'version' => WHW_NATIVE_VERSION,
        'lineageId' => $lineage, 'workId' => 'work-' . bin2hex(random_bytes(12)), 'generation' => 1,
        'observationRevision' => 'obs-1', 'stateRevision' => 'state-1', 'observationCount' => 0,
        'pending' => null, 'receipts' => [], 'history' => [], 'installedReleases' => [], 'previousReleaseId' => null,
        'release' => [
            'id' => 'r13-native-release-1', 'generation' => 1, 'source' => 'bundled trusted native profile',
            'artifactSha256' => 'recorded-by-build-manifest', 'dependencies' => ['php' => 'profile-selected'],
            'state' => 'available', 'active' => true, 'verified' => false, 'verificationId' => null,
        ],
    ];
}
function whw_load_state(string $root): array {
    $path = whw_state_path($root);
    if (!is_file($path)) return whw_new_state();
    $decoded = json_decode((string)file_get_contents($path), true, 32, JSON_THROW_ON_ERROR);
    if (!is_array($decoded) || ($decoded['schema'] ?? null) !== WHW_NATIVE_SCHEMA . '.state') whw_fail('STATE_INVALID', 500);
    return $decoded;
}
function whw_save_state(string $root, array $state): void {
    whw_atomic(whw_state_path($root), json_encode($state, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES));
}
function whw_with_lock(string $root, callable $fn): mixed {
    $lock = fopen($root . DIRECTORY_SEPARATOR . '.whw-r13-lock', 'c');
    if ($lock === false || !flock($lock, LOCK_EX)) whw_fail('LOCK_FAILED', 500);
    try { return $fn(); } finally { flock($lock, LOCK_UN); fclose($lock); }
}
function whw_resource_entry(string $root, string $id, bool $content = false): array {
    $resources = whw_fixed_resources();
    if (!isset($resources[$id])) whw_fail('RESOURCE_NOT_FOUND', 404, ['resource_id' => $id]);
    $meta = $resources[$id]; $path = $root . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $meta['path']);
    $exists = is_file($path) && !is_link($path);
    if (!$exists) return ['resource_id' => $id, 'path' => $meta['path'], 'kind' => $meta['kind'], 'present' => false, 'size' => null, 'digest' => null, 'digestAlgorithm' => 'sha-256', 'source' => 'true-local', 'scope' => 'local-root/workspace'];
    $bytes = file_get_contents($path); if (!is_string($bytes) || strlen($bytes) > WHW_NATIVE_MAX_FILE) whw_fail('RESOURCE_READ_FAILED', 500);
    $entry = ['resource_id' => $id, 'path' => $meta['path'], 'kind' => $meta['kind'], 'present' => true, 'size' => strlen($bytes), 'digest' => whw_sha($bytes), 'digestAlgorithm' => 'sha-256', 'source' => 'true-local', 'scope' => 'local-root/workspace'];
    if ($content) $entry['content_b64'] = base64_encode($bytes);
    return $entry;
}
function whw_observe(string $root, array &$state): array {
    $state['observationCount'] = (int)$state['observationCount'] + 1;
    $state['observationRevision'] = 'obs-' . $state['observationCount'] . '-' . substr(hash('sha256', json_encode(array_keys(whw_fixed_resources()))), 0, 12);
    $entries = []; $complete = true;
    foreach (array_keys(whw_fixed_resources()) as $id) { $entry = whw_resource_entry($root, $id); $complete = $complete && $entry['present']; $entries[] = $entry; }
    $state['stateRevision'] = 'state-' . $state['observationCount'] . '-' . substr(hash('sha256', json_encode($entries)), 0, 12);
    return ['schema' => WHW_NATIVE_SCHEMA . '.observation', 'version' => WHW_NATIVE_VERSION, 'source' => 'true-local', 'scope' => 'local-root/workspace', 'complete' => $complete, 'completeness' => $complete ? 'complete-fixed-scope' : 'known-fixed-scope-with-absence', 'identity' => whw_identity($root, $state), 'entries' => $entries, 'capabilities' => ['enumerate' => 'supported', 'read' => 'supported', 'preview' => 'supported', 'fingerprint' => 'supported', 'plan' => $state['release']['verified'] ? 'supported' : 'release_required', 'execute' => $state['release']['verified'] ? 'supported' : 'release_required', 'recover' => 'supported']];
}
function whw_same_identity(array $a, array $b): bool {
    foreach (['instance','context','build','provenance','scope','lineageId','workId','generation','stateRevision','observationRevision'] as $key) if (($a[$key] ?? null) !== ($b[$key] ?? null)) return false;
    return true;
}
function whw_decode_content(mixed $value): string {
    if (!is_string($value) || strlen($value) > WHW_NATIVE_MAX_FILE * 2) whw_fail('CONTENT_INVALID', 400);
    $bytes = base64_decode($value, true); if ($bytes === false || strlen($bytes) > WHW_NATIVE_MAX_FILE) whw_fail('CONTENT_INVALID', 400);
    return $bytes;
}
function whw_validate_release(array $state, array $release): void {
    if (!is_array($release) || ($release['generation'] ?? null) !== $state['release']['generation'] || ($release['id'] ?? null) !== $state['release']['id'] || !$state['release']['verified']) whw_fail('RELEASE_NOT_VERIFIED', 409);
}
function whw_release_install(array &$state): array {
    $manifestPath = __DIR__ . DIRECTORY_SEPARATOR . '..' . DIRECTORY_SEPARATOR . 'release-manifest.json';
    $sourcePath = __DIR__ . DIRECTORY_SEPARATOR . 'native.php';
    if (!is_file($manifestPath) || !is_file($sourcePath)) whw_fail('TRUSTED_RELEASE_SOURCE_MISSING', 503);
    $manifest = json_decode((string)file_get_contents($manifestPath), true, 16, JSON_THROW_ON_ERROR);
    if (($manifest['releaseId'] ?? null) !== 'r13-native-release-1' || ($manifest['trustedSource'] ?? null) !== 'repository-local tracked artifact') whw_fail('TRUSTED_RELEASE_SOURCE_INVALID', 500);
    $requestedId = $state['release']['id'];
    if (isset($GLOBALS['whw_management_release_id']) && is_string($GLOBALS['whw_management_release_id'])) $requestedId = $GLOBALS['whw_management_release_id'];
    if (!in_array($requestedId, ['r13-native-release-1', 'r13-native-release-2'], true)) whw_fail('RELEASE_ID_NOT_ALLOWED', 400);
    $release = ['id' => $requestedId, 'generation' => count($state['installedReleases']) + 1, 'source' => $manifest['trustedSource'], 'artifactSha256' => hash_file('sha256', $sourcePath), 'manifestSha256' => hash_file('sha256', $manifestPath), 'dependencies' => ['php' => PHP_VERSION, 'sapi' => PHP_SAPI, 'extensions' => $manifest['dependencies']['extensions']], 'state' => 'installed', 'active' => false, 'verified' => false, 'verificationId' => null];
    $state['installedReleases'][$release['id']] = $release;
    if (($state['release']['artifactSha256'] ?? null) === 'recorded-by-build-manifest' && $state['release']['id'] === $release['id']) { $release['active'] = true; $release['state'] = 'active-unverified'; $state['release'] = $release; $state['installedReleases'][$release['id']] = $release; }
    return $release;
}
function whw_release_switch(array &$state, string $releaseId): array {
    if (!isset($state['installedReleases'][$releaseId])) whw_fail('RELEASE_NOT_INSTALLED', 409);
    $state['previousReleaseId'] = $state['release']['id']; $state['release'] = $state['installedReleases'][$releaseId]; $state['release']['active'] = true; $state['release']['state'] = 'active-unverified'; $state['release']['verified'] = false; $state['release']['verificationId'] = null; $state['installedReleases'][$releaseId] = $state['release']; return $state['release'];
}
function whw_release_rollback(array &$state): array {
    $previous = $state['previousReleaseId']; if (!is_string($previous) || !isset($state['installedReleases'][$previous])) whw_fail('ROLLBACK_NOT_AVAILABLE', 409);
    return whw_release_switch($state, $previous);
}
function whw_release_reverify(array &$state): array {
    $sourcePath = __DIR__ . DIRECTORY_SEPARATOR . 'native.php'; $manifestPath = __DIR__ . DIRECTORY_SEPARATOR . '..' . DIRECTORY_SEPARATOR . 'release-manifest.json';
    if (($state['release']['artifactSha256'] ?? null) !== hash_file('sha256', $sourcePath) || ($state['release']['manifestSha256'] ?? null) !== hash_file('sha256', $manifestPath)) whw_fail('RELEASE_ARTIFACT_CHANGED', 409);
    $state['release']['verified'] = true; $state['release']['state'] = 'verified'; $state['release']['verificationId'] = 'ev-' . bin2hex(random_bytes(8)); return $state['release'];
}
function whw_make_plan(string $root, array &$state, array $request): array {
    if (($request['schema'] ?? null) !== WHW_NATIVE_SCHEMA . '.plan' || ($request['version'] ?? null) !== WHW_NATIVE_VERSION) whw_fail('PLAN_SCHEMA_INVALID');
    if (!isset($request['changes']) || !is_array($request['changes']) || count($request['changes']) < 1 || count($request['changes']) > count(whw_fixed_resources())) whw_fail('PLAN_CHANGES_INVALID');
    $identity = whw_identity($root, $state); if (!whw_same_identity($identity, $request['identity'] ?? [])) whw_fail('PLAN_IDENTITY_STALE', 409);
    whw_validate_release($state, $request['release'] ?? []);
    $seen = []; $changes = [];
    foreach ($request['changes'] as $change) {
        $id = $change['resource_id'] ?? null; if (!is_string($id) || isset($seen[$id]) || !isset(whw_fixed_resources()[$id])) whw_fail('PLAN_RESOURCE_INVALID'); $seen[$id] = true;
        $meta = whw_fixed_resources()[$id]; if (!$meta['writable']) whw_fail('RESOURCE_READ_ONLY', 403);
        $before = whw_resource_entry($root, $id, true); $action = $change['action'] ?? null; if (!in_array($action, ['create','replace'], true)) whw_fail('PLAN_ACTION_INVALID');
        if ($action === 'create' && $before['present']) whw_fail('CREATE_TARGET_EXISTS', 409); if ($action === 'replace' && !$before['present']) whw_fail('REPLACE_TARGET_ABSENT', 409);
        $bytes = whw_decode_content($change['content_b64'] ?? ''); $after = whw_sha($bytes); $providedBefore = $change['before_digest'] ?? null;
        if ($providedBefore !== $before['digest']) whw_fail('PLAN_BEFORE_MISMATCH', 409);
        $changes[] = ['resource_id' => $id, 'path' => $meta['path'], 'action' => $action, 'before_digest' => $before['digest'], 'before_content_b64' => $before['present'] ? $before['content_b64'] : null, 'after_digest' => $after, 'content_b64' => base64_encode($bytes), 'size' => strlen($bytes), 'digestAlgorithm' => 'sha-256'];
    }
    $plan = ['schema' => WHW_NATIVE_SCHEMA . '.plan', 'version' => WHW_NATIVE_VERSION, 'kind' => 'update', 'planId' => 'plan-' . bin2hex(random_bytes(12)), 'identity' => $identity, 'release' => $request['release'], 'changes' => $changes, 'authorization' => false, 'executionClaim' => false];
    $plan['planDigest'] = whw_sha(json_encode($plan, JSON_THROW_ON_ERROR)); return $plan;
}
function whw_execute(string $root, array &$state, array $plan): array {
    if (($plan['schema'] ?? null) !== WHW_NATIVE_SCHEMA . '.plan' || ($plan['version'] ?? null) !== WHW_NATIVE_VERSION) whw_fail('PLAN_SCHEMA_INVALID');
    $identity = whw_identity($root, $state); if (!whw_same_identity($identity, $plan['identity'] ?? [])) whw_fail('STALE_PLAN', 409); whw_validate_release($state, $plan['release'] ?? []);
    $current = []; foreach ($plan['changes'] ?? [] as $change) { $entry = whw_resource_entry($root, (string)($change['resource_id'] ?? ''), true); $current[] = $entry; if (($change['before_digest'] ?? null) !== $entry['digest']) whw_fail('BEFORE_CONTENT_CHANGED', 409); }
    foreach ($plan['changes'] as $change) { $meta = whw_fixed_resources()[$change['resource_id']]; $path = $root . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $meta['path']); if (($change['action'] ?? null) === 'delete') { if (is_file($path) && !unlink($path)) whw_fail('DELETE_FAILED', 500); continue; } if (!in_array($change['action'] ?? null, ['create','replace'], true)) whw_fail('PLAN_ACTION_INVALID'); $bytes = whw_decode_content($change['content_b64'] ?? ''); if (!is_dir(dirname($path)) && !mkdir(dirname($path), 0700, true)) whw_fail('DIRECTORY_CREATE_FAILED', 500); whw_atomic($path, $bytes); }
    $after = []; foreach ($plan['changes'] as $change) $after[] = whw_resource_entry($root, $change['resource_id']);
    $state['stateRevision'] = 'state-' . ((int)$state['observationCount'] + 1) . '-' . substr(hash('sha256', json_encode($after)), 0, 12);
    $receipt = ['schema' => WHW_NATIVE_SCHEMA . '.receipt', 'version' => WHW_NATIVE_VERSION, 'receiptId' => 'receipt-' . bin2hex(random_bytes(12)), 'planId' => $plan['planId'], 'identity' => $plan['identity'], 'resultIdentity' => whw_identity($root, $state), 'state' => ($plan['responseObserved'] ?? true) ? 'applied' : 'unknown_outcome', 'responseObserved' => (bool)($plan['responseObserved'] ?? true), 'obligation' => ($plan['responseObserved'] ?? true) ? 'none' : 'unknown', 'changes' => array_map(static fn(array $c, int $i): array => ['resource_id' => $c['resource_id'], 'action' => $c['action'], 'before_digest' => $c['before_digest'], 'before_content_b64' => $c['before_content_b64'], 'after_digest' => $after[$i]['digest']], $plan['changes'], array_keys($plan['changes']))];
    $state['receipts'][$receipt['receiptId']] = $receipt; $state['history'][] = ['planId' => $plan['planId'], 'receiptId' => $receipt['receiptId'], 'state' => 'applied']; whw_save_state($root, $state); return $receipt;
}
function whw_recovery_plan(string $root, array $state, array $receipt): array {
    if (($receipt['schema'] ?? null) !== WHW_NATIVE_SCHEMA . '.receipt' || ($receipt['state'] ?? null) !== 'unknown_outcome') whw_fail('RECOVERY_REQUIRES_UNKNOWN', 409);
    $check = whw_reconcile($root, $state, $receipt); if (($check['state'] ?? null) !== 'already_applied') whw_fail('RECOVERY_NOT_SAFE', 409);
    $changes = []; foreach ($receipt['changes'] as $change) { $restore = $change['before_content_b64'] !== null; $current = whw_resource_entry($root, $change['resource_id'], true); $changes[] = ['resource_id' => $change['resource_id'], 'path' => whw_fixed_resources()[$change['resource_id']]['path'], 'action' => $restore ? 'replace' : 'delete', 'before_digest' => $change['after_digest'], 'before_content_b64' => $current['present'] ? $current['content_b64'] : null, 'after_digest' => $restore ? whw_sha((string)base64_decode($change['before_content_b64'], true)) : null, 'content_b64' => $restore ? $change['before_content_b64'] : '', 'size' => $restore ? strlen((string)base64_decode($change['before_content_b64'], true)) : 0, 'digestAlgorithm' => 'sha-256']; }
    $plan = ['schema' => WHW_NATIVE_SCHEMA . '.plan', 'version' => WHW_NATIVE_VERSION, 'kind' => 'recovery', 'sourceReceiptId' => $receipt['receiptId'], 'planId' => 'recovery-' . bin2hex(random_bytes(12)), 'identity' => whw_identity($root, $state), 'release' => $state['release'], 'changes' => $changes, 'authorization' => false, 'executionClaim' => false]; $plan['planDigest'] = whw_sha(json_encode($plan, JSON_THROW_ON_ERROR)); return $plan;
}
function whw_reconcile(string $root, array $state, array $receipt): array {
    if (($receipt['schema'] ?? null) !== WHW_NATIVE_SCHEMA . '.receipt') whw_fail('RECEIPT_SCHEMA_INVALID');
    if (!whw_same_identity(whw_identity($root, $state), $receipt['resultIdentity'] ?? [])) return ['state' => 'blocked', 'reason' => 'WORK_IDENTITY_MISMATCH'];
    foreach ($receipt['changes'] ?? [] as $change) if (whw_resource_entry($root, $change['resource_id'])['digest'] !== ($change['after_digest'] ?? null)) return ['state' => 'not_applied_or_conflict', 'reason' => 'CURRENT_DIGEST_MISMATCH'];
    return ['state' => 'already_applied', 'reason' => 'CURRENT_DIGEST_MATCH'];
}
function whw_native_handle(array $request, string $actor = 'http'): array {
    $root = whw_root(); return whw_with_lock($root, function () use ($root, $request, $actor): array {
        $state = whw_load_state($root); $op = $request['op'] ?? null;
        if (!is_string($op)) whw_fail('OPERATION_REQUIRED');
        $catalog = ['schema' => WHW_NATIVE_SCHEMA . '.catalog', 'version' => WHW_NATIVE_VERSION, 'identity' => whw_identity($root, $state), 'components' => [
            ['id' => 'local-observer', 'status' => 'available', 'applicability' => 'fixed local workspace', 'auth' => 'none'],
            ['id' => 'release-controller', 'status' => 'controlled', 'applicability' => 'local management only', 'auth' => 'management actor'],
        ], 'operations' => [
            ['id' => 'resources.enumerate', 'status' => 'available', 'component' => 'local-observer', 'applicability' => 'fixed scope', 'auth' => 'none'],
            ['id' => 'resources.read', 'status' => 'available', 'component' => 'local-observer', 'applicability' => 'fixed resource id', 'auth' => 'none'],
            ['id' => 'resources.preview', 'status' => 'available', 'component' => 'local-observer', 'applicability' => 'fixed resource id', 'auth' => 'none'],
            ['id' => 'work.plan', 'status' => $state['release']['verified'] ? 'available' : 'release_required', 'component' => 'local-observer', 'applicability' => 'selective writable resource', 'auth' => 'csrf + release'],
            ['id' => 'work.execute', 'status' => $state['release']['verified'] ? 'available' : 'release_required', 'component' => 'local-observer', 'applicability' => 'precondition-bound local write', 'auth' => 'csrf + release'],
            ['id' => 'work.reconcile', 'status' => 'available', 'component' => 'local-observer', 'applicability' => 'persistent receipt', 'auth' => 'csrf'],
            ['id' => 'release.install', 'status' => 'controlled', 'component' => 'release-controller', 'applicability' => 'bundled trusted source', 'auth' => 'management actor'],
            ['id' => 'release.switch', 'status' => 'controlled', 'component' => 'release-controller', 'applicability' => 'installed release identity', 'auth' => 'management actor'],
            ['id' => 'release.rollback', 'status' => 'controlled', 'component' => 'release-controller', 'applicability' => 'previous release identity', 'auth' => 'management actor'],
            ['id' => 'release.reverify', 'status' => 'controlled', 'component' => 'release-controller', 'applicability' => 'management actor', 'auth' => 'management actor'],
        ], 'release' => $state['release'],
        if ($op === 'catalog') return $catalog;
        if ($op === 'observe') { $result = whw_observe($root, $state); whw_save_state($root, $state); return $result; }
        if ($op === 'read' || $op === 'preview' || $op === 'fingerprint') return whw_resource_entry($root, (string)($request['resource_id'] ?? ''), true);
        if ($op === 'plan') { if ($actor !== 'http') whw_fail('ACTOR_INVALID'); return whw_make_plan($root, $state, $request); }
        if ($op === 'execute') { if ($actor !== 'http') whw_fail('ACTOR_INVALID'); return whw_execute($root, $state, $request['plan'] ?? []); }
        if ($op === 'reconcile') return whw_reconcile($root, $state, $request['receipt'] ?? []);
        if ($op === 'recover') return whw_recovery_plan($root, $state, $request['receipt'] ?? []);
        if ($op === 'receipts') return ['receipts' => array_values($state['receipts'])];
        if ($op === 'close_unknown') { $id = (string)($request['receipt_id'] ?? ''); if (!isset($state['receipts'][$id])) whw_fail('RECEIPT_NOT_FOUND', 404); if (($state['receipts'][$id]['state'] ?? null) !== 'unknown_outcome') whw_fail('UNKNOWN_OBLIGATION_REQUIRED', 409); $state['receipts'][$id]['state'] = 'closed_unknown'; $state['receipts'][$id]['obligation'] = 'closed'; $state['receipts'][$id]['closure'] = ['reason' => 'operator-confirmed-unknown']; whw_save_state($root, $state); return $state['receipts'][$id]; }
        if (in_array($op, ['release_install', 'release_switch', 'release_rollback', 'release_reverify'], true)) { if ($actor !== 'management') whw_fail('MANAGEMENT_ONLY', 403); if ($op === 'release_install') { $GLOBALS['whw_management_release_id'] = $request['release_id'] ?? null; $result = whw_release_install($state); unset($GLOBALS['whw_management_release_id']); } elseif ($op === 'release_switch') $result = whw_release_switch($state, (string)($request['release_id'] ?? '')); elseif ($op === 'release_rollback') $result = whw_release_rollback($state); else $result = whw_release_reverify($state); whw_save_state($root, $state); return $result; }
        whw_fail('OPERATION_NOT_FOUND', 404);
    });
}
