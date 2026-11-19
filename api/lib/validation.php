<?php
declare(strict_types=1);

/**
 * Small validator. Collects per-field messages in the same shape the front end expects:
 * { "fields": { "email": ["Enter a valid email"] } }
 */
final class Validator
{
    public array $out = [];
    private array $errors = [];

    public function __construct(private array $in) {}

    private function raw(string $f): mixed
    {
        $v = $this->in[$f] ?? null;
        return is_string($v) ? trim($v) : $v;
    }

    private static function blank(mixed $v): bool
    {
        return $v === null || $v === '';
    }

    public function error(string $f, string $message): self
    {
        $this->errors[$f][] = $message;
        return $this;
    }

    public function hasError(string $f): bool
    {
        return isset($this->errors[$f]);
    }

    public function reqText(string $f, int $max = 200): self
    {
        $v = $this->raw($f);
        if (!is_string($v) || $v === '') return $this->error($f, 'Required');
        if (mb_strlen($v) > $max) return $this->error($f, "Max $max characters");
        $this->out[$f] = $v;
        return $this;
    }

    public function optText(string $f, int $max = 200): self
    {
        $v = $this->raw($f);
        $this->out[$f] = null;
        if (self::blank($v)) return $this;
        if (!is_string($v)) return $this->error($f, 'Invalid value');
        if (mb_strlen($v) > $max) return $this->error($f, "Max $max characters");
        $this->out[$f] = $v;
        return $this;
    }

    public function email(string $f): self
    {
        $v = $this->raw($f);
        if (!is_string($v) || $v === '') return $this->error($f, 'Required');
        $v = mb_strtolower($v);
        if (mb_strlen($v) > 200 || !filter_var($v, FILTER_VALIDATE_EMAIL)) return $this->error($f, 'Enter a valid email');
        $this->out[$f] = $v;
        return $this;
    }

    public function password(string $f, int $min = 8): self
    {
        $v = $this->in[$f] ?? null; // not trimmed
        if (!is_string($v) || $v === '') return $this->error($f, 'Required');
        if ($min > 1 && strlen($v) < $min) return $this->error($f, "At least $min characters");
        if (strlen($v) > 200) return $this->error($f, 'Too long');
        $this->out[$f] = $v;
        return $this;
    }

    public function enum(string $f, array $allowed, ?string $default = null): self
    {
        $v = $this->raw($f);
        if (self::blank($v) && $default !== null) {
            $this->out[$f] = $default;
            return $this;
        }
        if (!in_array($v, $allowed, true)) return $this->error($f, 'Choose one');
        $this->out[$f] = $v;
        return $this;
    }

    public function optEnum(string $f, array $allowed): self
    {
        $v = $this->raw($f);
        $this->out[$f] = null;
        if (self::blank($v)) return $this;
        if (!in_array($v, $allowed, true)) return $this->error($f, 'Choose one');
        $this->out[$f] = $v;
        return $this;
    }

    public function number(string $f, bool $required, float $min, float $max, bool $int = false, bool $positive = false): self
    {
        $v = $this->raw($f);
        $this->out[$f] = null;
        if (self::blank($v)) return $required ? $this->error($f, 'Required') : $this;
        if (is_bool($v) || !is_numeric($v)) return $this->error($f, 'Must be a number');
        $n = (float) $v;
        if ($int && floor($n) != $n) return $this->error($f, 'Must be a whole number');
        if ($positive && $n <= 0) return $this->error($f, 'Must be more than 0');
        if ($n < $min || $n > $max) return $this->error($f, 'Number is out of range');
        $this->out[$f] = $int ? (int) $n : $n;
        return $this;
    }

    public function bool(string $f, bool $default): self
    {
        $v = $this->in[$f] ?? null;
        $this->out[$f] = is_bool($v) ? $v : $default;
        return $this;
    }

    public function date(string $f): self
    {
        $v = $this->raw($f);
        if (!is_string($v) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
            return $this->error($f, 'Pick a date');
        }
        $this->out[$f] = $v;
        return $this;
    }

    // Responds 400 with field messages if anything failed, otherwise returns the clean values
    public function validated(): array
    {
        if ($this->errors) fail('Please check the highlighted fields.', 400, $this->errors);
        return $this->out;
    }
}
