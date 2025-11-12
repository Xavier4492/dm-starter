<?php

namespace App\Services;

class CryptoService
{
    private string $key;

    public function __construct(string $key)
    {
        if (strlen($key) < 32) {
            throw new \InvalidArgumentException('ENCRYPTION_KEY must be at least 32 chars');
        }
        $this->key = hash('sha256', $key, true);
    }

    public function encrypt(string $plain): string
    {
        $iv = random_bytes(12);
        $cipher = openssl_encrypt($plain, 'aes-256-gcm', $this->key, OPENSSL_RAW_DATA, $iv, $tag);
        return base64_encode($iv.$tag.$cipher);
    }

    public function decrypt(string $b64): string
    {
        $raw = base64_decode($b64, true);
        if ($raw === false || strlen($raw) < 29) {
            throw new \RuntimeException('Invalid ciphertext');
        }
        $iv = substr($raw, 0, 12);
        $tag = substr($raw, 12, 16);
        $data = substr($raw, 28);
        $plain = openssl_decrypt($data, 'aes-256-gcm', $this->key, OPENSSL_RAW_DATA, $iv, $tag);
        if ($plain === false) throw new \RuntimeException('Decrypt failed');
        return $plain;
    }
}
