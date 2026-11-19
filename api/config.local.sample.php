<?php
/**
 * Feed4Hope settings for shared hosting.
 * Copy this file to config.local.php (same folder) and fill in your values.
 * config.local.php holds secrets: never commit it or share it.
 */
return [
    // MySQL database (from your hosting control panel)
    'DB_HOST' => 'localhost',
    'DB_PORT' => '3306',
    'DB_NAME' => 'your_database_name',
    'DB_USER' => 'your_database_user',
    'DB_PASSWORD' => 'your_database_password',

    // First admin account - created automatically the first time someone logs in with it
    'ADMIN_EMAIL' => 'admin@example.org',
    'ADMIN_PASSWORD' => 'choose-a-strong-password',

    // Shown to donors who pledge by EFT
    'BANK_ACCOUNT_NAME' => 'Feed4Hope',
    'BANK_NAME' => 'Your Bank',
    'BANK_ACCOUNT_NUMBER' => '0000000000',
    'BANK_BRANCH_CODE' => '000000',

    // Shown to donors who drop off goods
    'DROP_OFF_ADDRESS' => 'Your drop-off address, City',

    // Public address of the site (used for Yoco's return links), no trailing slash
    'APP_URL' => 'https://www.example.org',

    // Yoco card payments - leave blank to offer EFT only
    'YOCO_SECRET_KEY' => '',
    'YOCO_WEBHOOK_SECRET' => '',
];
