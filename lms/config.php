<?php
/**
 * ═══════════════════════════════════════════════════════════
 *  BRILLIANT ACADEMIC MINDS — LMS Configuration
 *  Path: lms/config.php
 *
 *  SETUP:
 *  1. Create a new cPanel database (e.g. youraccount_bam_lms)
 *  2. Create a new database user with ALL PRIVILEGES
 *  3. Edit the LMS_DB_* constants below
 *  4. Import lms/install.sql via phpMyAdmin
 *  5. Open lms/install.php to verify
 *
 *  Keep this file outside version control in production.
 * ═══════════════════════════════════════════════════════════
 */

if (defined('LMS_DB_HOST')) return; // Guard against double-loading

// ── LMS Database ────────────────────────────────────────────
define('LMS_DB_HOST', 'localhost');
define('LMS_DB_PORT', '3306');
define('LMS_DB_NAME', 'wondpjye_brilliantlms');         // ← Change this
define('LMS_DB_USER', 'wondpjye_brilliantlmsuser');         // ← Change this
define('LMS_DB_PASS', 'd?!P]pD59sO&QPD7'); // ← Change this

// ── Site configuration ──────────────────────────────────────
define('LMS_SITE_URL',  'https://brilliantacademicmindsofficial.com');
define('LMS_URL',       rtrim(getenv('LMS_URL') ?: '/lms', '/'));
define('LMS_SITE_NAME', 'Brilliant Academic Minds');
define('LMS_DEBUG',     false);
date_default_timezone_set('UTC');

// ── Session name (separate from tutoring) ───────────────────
define('LMS_SESSION_NAME', 'bam_lms_session');

// ── Bridge secret (same as main site BRIDGE_SECRET) ─────────
define('LMS_BRIDGE_SECRET', 'REPLACE_WITH_A_LONG_RANDOM_SHARED_SECRET');

// ── Main site database config path (for SSO) ────────────────
// Points to the Brilliant Minds main site backend/config.php
define('BM_MAIN_CONFIG', __DIR__ . '/../backend/config.php');

// ── Helper: are credentials still placeholder? ──────────────
function lms_config_has_placeholders(): bool
{
    return LMS_DB_NAME === 'youraccount_bam_lms'
        || LMS_DB_USER === 'youraccount_lmsuser'
        || LMS_DB_PASS === 'CHANGE_THIS_TO_A_STRONG_PASSWORD';
}

// ── LMS database connection ─────────────────────────────────
function lms_db(): PDO
{
    static $db = null;
    if ($db instanceof PDO) return $db;

    if (!extension_loaded('pdo_mysql')) {
        throw new RuntimeException('pdo_mysql extension not enabled. Enable in cPanel → Select PHP Version.');
    }
    if (lms_config_has_placeholders()) {
        throw new RuntimeException('LMS database credentials are still placeholders. Update lms/config.php.');
    }

    try {
        $dsn = 'mysql:host=' . LMS_DB_HOST . ';port=' . LMS_DB_PORT
             . ';dbname=' . LMS_DB_NAME . ';charset=utf8mb4';
        $db = new PDO($dsn, LMS_DB_USER, LMS_DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        $db->exec("SET time_zone = '+00:00'");
        return $db;
    } catch (Throwable $e) {
        error_log('[BAM LMS] DB connection failed: ' . $e->getMessage());
        throw new RuntimeException(
            'Could not connect to the LMS database. Check credentials in lms/config.php.',
            0, $e
        );
    }
}

// ── Required tables ─────────────────────────────────────────
function lms_required_tables(): array
{
    return [
        'lms_users', 'lms_courses', 'lms_lessons', 'lms_enrollments',
        'lms_lesson_progress', 'lms_certificates',
    ];
}

function lms_missing_tables(PDO $db): array
{
    $stmt    = $db->query('SHOW TABLES');
    $present = [];
    foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $t) {
        $present[$t] = true;
    }
    return array_values(array_filter(lms_required_tables(), fn($t) => empty($present[$t])));
}

// ── Session management ───────────────────────────────────────
function lms_session(): void
{
    if (session_status() !== PHP_SESSION_NONE) return;
    session_name(LMS_SESSION_NAME);
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Lax',
    ]);
    if (!session_start()) {
        throw new RuntimeException('LMS could not start a PHP session.');
    }
}

// ── Get current LMS user ─────────────────────────────────────
function lms_user(): ?array
{
    lms_session();
    if (empty($_SESSION['lms_user'])) return null;
    try {
        $q = lms_db()->prepare('SELECT * FROM lms_users WHERE id = ? AND active = 1');
        $q->execute([$_SESSION['lms_user']]);
        $user = $q->fetch();
        if (!$user) { unset($_SESSION['lms_user']); return null; }
        return $user;
    } catch (Throwable $e) {
        return null;
    }
}

// ── Require logged-in user ───────────────────────────────────
function lms_require_user(): array
{
    $user = lms_user();
    if (!$user) {
        header('Location: ' . LMS_URL . '/index.php?view=login');
        exit;
    }
    return $user;
}

// ── CSRF ─────────────────────────────────────────────────────
function lms_csrf(): string
{
    lms_session();
    if (empty($_SESSION['lms_csrf'])) {
        $_SESSION['lms_csrf'] = bin2hex(random_bytes(24));
    }
    return $_SESSION['lms_csrf'];
}

/**
 * Output a hidden CSRF <input> field for a form.
 * Uses the same token name ("csrf") that lms_verify_csrf() checks against,
 * so it is a drop-in replacement for the manual
 *   <input type="hidden" name="csrf" value="<?= lms_csrf() ?>">
 * used elsewhere. Defined here (rather than inline) because several forms
 * on the admin Study Materials page call it.
 */
if (!function_exists('lms_csrf_field')) {
    function lms_csrf_field(): void
    {
        echo '<input type="hidden" name="csrf" value="' . le(lms_csrf()) . '">';
    }
}

function lms_verify_csrf(): void
{
    lms_session();
    if (!hash_equals($_SESSION['lms_csrf'] ?? '', $_POST['csrf'] ?? '')) {
        http_response_code(419);
        exit('Security token expired. Refresh the page and try again.');
    }
}

// ── Utilities ────────────────────────────────────────────────
function lms_uid(string $prefix): string
{
    return $prefix . '_' . bin2hex(random_bytes(8));
}

function le($value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function lms_is_role(array $user, array $roles): bool
{
    return in_array($user['role'], $roles, true);
}

function lms_slug(string $value): string
{
    $slug = strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '-', $value), '-'));
    return $slug !== '' ? $slug : 'course-' . bin2hex(random_bytes(3));
}

function lms_excerpt(string $value, int $length = 120): string
{
    if (function_exists('mb_strimwidth')) {
        return mb_strimwidth($value, 0, $length, '…', 'UTF-8');
    }
    return strlen($value) > $length ? substr($value, 0, $length - 3) . '...' : $value;
}

// ── SSO: provision an LMS user from main-site credentials ───
/**
 * Ensures an lms_users row exists for the given email/name.
 * Returns the lms_users record (existing or newly created).
 */
function lms_sso_provision(PDO $db, string $email, string $name, string $password = '', string $role = 'student', string $passwordHash = ''): array
{
    $email = strtolower(trim($email));
    $q = $db->prepare('SELECT * FROM lms_users WHERE email = ? AND active = 1');
    $q->execute([$email]);
    $existing = $q->fetch();
    if ($existing) return $existing;

    $parts     = preg_split('/\s+/', trim($name), 2);
    $firstName = $parts[0] ?? $name;
    $lastName  = $parts[1] ?? '';
    $initials  = strtoupper(substr($firstName, 0, 1) . substr($lastName, 0, 1));

    if ($passwordHash !== '') {
        $hash = $passwordHash;
    } elseif ($password !== '') {
        $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    } else {
        $hash = password_hash(bin2hex(random_bytes(16)), PASSWORD_BCRYPT);
    }

    $id = lms_uid('usr');
    $db->prepare("INSERT INTO lms_users (id,first_name,last_name,email,password_hash,role,avatar_initials,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,1,UTC_TIMESTAMP(),UTC_TIMESTAMP())")
       ->execute([$id, $firstName, $lastName, $email, $hash, $role, $initials]);

    $q2 = $db->prepare('SELECT * FROM lms_users WHERE id = ?');
    $q2->execute([$id]);
    return $q2->fetch();
}

/**
 * Try to authenticate via the main Brilliant Minds site users table.
 * If valid, ensures a matching lms_users record exists.
 */
function lms_sso_from_main_site(PDO $lmsDb, string $email, string $password): ?array
{
    $email = strtolower(trim($email));

    $mainConfig = BM_MAIN_CONFIG;
    if (!file_exists($mainConfig)) return null;

    try {
        if (!defined('BM_MAIN_CONFIG_LOADED')) {
            define('BM_MAIN_CONFIG_LOADED', true);
            require_once $mainConfig;
        }

        // The BM main site uses get_db() — call it
        if (!function_exists('get_db')) return null;
        $mainDb = get_db();

        $q = $mainDb->prepare('SELECT * FROM users WHERE email = ? AND status = ? LIMIT 1');
        $q->execute([$email, 'active']);
        $mainUser = $q->fetch();

        if (!$mainUser) return null;

        // BM main site stores password in 'password' column (may be bcrypt or SHA-256)
        $passwordCol = $mainUser['password'] ?? '';
        $valid = false;

        // Try bcrypt first
        if (strlen($passwordCol) >= 60 && password_verify($password, $passwordCol)) {
            $valid = true;
        }
        // Fallback: SHA-256 (legacy)
        if (!$valid && hash('sha256', $password) === $passwordCol) {
            $valid = true;
        }

        if (!$valid) return null;

        $name = trim(($mainUser['first_name'] ?? '') . ' ' . ($mainUser['last_name'] ?? ''));
        $role = ($mainUser['role'] === 'admin') ? 'admin' : 'student';

        return lms_sso_provision($lmsDb, $email, $name, '', $role, $passwordCol);
    } catch (Throwable $e) {
        error_log('[BAM LMS SSO] Main-site bridge error: ' . $e->getMessage());
        return null;
    }
}
