export type EnvValidationResult = {
  ok: boolean;
  missing: string[];
  errors: string[];
  warnings: string[];
};

type EnvMap = Record<string, string | undefined>;

function hasValue(env: EnvMap, key: string) {
  return Boolean(env[key]?.trim());
}

function hasAnyValue(env: EnvMap, keys: string[]) {
  return keys.some((key) => hasValue(env, key));
}

export function getMercadoPagoAccessToken(env: EnvMap = process.env) {
  return (
    env.MERCADO_PAGO_ACCESS_TOKEN?.trim() ||
    env.MP_ACCESS_TOKEN?.trim() ||
    ""
  );
}

export function hasMercadoPagoWebhookSecret(env: EnvMap = process.env) {
  return hasAnyValue(env, ["MERCADO_PAGO_WEBHOOK_SECRET", "MP_WEBHOOK_SECRET"]);
}

export function isProductionMercadoPagoAccessToken(token: string) {
  return /^APP_USR-/.test(token);
}

export class EnvValidationError extends Error {
  constructor(public result: EnvValidationResult, message = "ENV_VALIDATION_FAILED") {
    super(message);
  }
}

export function requireProductionEnv(
  keys: string[],
  context: string,
  env: EnvMap = process.env
) {
  if ((env.NODE_ENV ?? "development") !== "production") return;

  const missing = keys.filter((key) => !hasValue(env, key));
  if (missing.length > 0) {
    throw new EnvValidationError(
      {
        ok: false,
        missing,
        errors: [],
        warnings: [],
      },
      `${context}_ENV_MISSING`
    );
  }
}

export function validateMercadoPagoRuntimeEnv(
  env: EnvMap = process.env,
  options: { requireWebhookSecret?: boolean } = {}
): EnvValidationResult {
  const production = (env.NODE_ENV ?? "development") === "production";
  const allowSandbox = env.ALLOW_SANDBOX === "1";
  const accessToken = getMercadoPagoAccessToken(env);
  const missing: string[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!accessToken) {
    missing.push("MERCADO_PAGO_ACCESS_TOKEN");
  }
  if (options.requireWebhookSecret && !hasMercadoPagoWebhookSecret(env)) {
    missing.push("MERCADO_PAGO_WEBHOOK_SECRET");
  }
  if (
    production &&
    accessToken &&
    !allowSandbox &&
    !isProductionMercadoPagoAccessToken(accessToken)
  ) {
    errors.push("MERCADO_PAGO_ACCESS_TOKEN must be a production APP_USR token.");
  }

  return {
    ok: missing.length === 0 && errors.length === 0,
    missing,
    errors,
    warnings,
  };
}

export function assertMercadoPagoRuntimeEnv(
  env: EnvMap = process.env,
  options: { requireWebhookSecret?: boolean } = {}
) {
  const result = validateMercadoPagoRuntimeEnv(env, options);
  if (!result.ok) {
    throw new EnvValidationError(result, "MERCADO_PAGO_ENV_INVALID");
  }
}

export function validateRuntimeEnv(
  env: EnvMap = process.env,
  options: { nodeEnv?: string; mercadoPagoEnabled?: boolean } = {}
): EnvValidationResult {
  const nodeEnv = options.nodeEnv ?? env.NODE_ENV ?? "development";
  const production = nodeEnv === "production";
  const missing: string[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const key of ["DATABASE_URL", "JWT_SECRET", "NEXT_PUBLIC_SITE_URL"]) {
    if (!hasValue(env, key)) missing.push(key);
  }

  const mercadoPagoEnabled =
    options.mercadoPagoEnabled ??
    (production ||
      hasAnyValue(env, ["MERCADO_PAGO_ACCESS_TOKEN", "MP_ACCESS_TOKEN"]));

  if (mercadoPagoEnabled) {
    const mpResult = validateMercadoPagoRuntimeEnv({ ...env, NODE_ENV: nodeEnv }, {
      requireWebhookSecret: production,
    });
    missing.push(...mpResult.missing);
    errors.push(...mpResult.errors);
    warnings.push(...mpResult.warnings);
  }

  const siteUrl = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (production && siteUrl?.startsWith("http://localhost")) {
    errors.push("NEXT_PUBLIC_SITE_URL must not use localhost in production.");
  }
  if (production && !hasValue(env, "CRON_SECRET")) {
    missing.push("CRON_SECRET");
  }
  if (production) {
    for (const key of ["RESEND_API_KEY", "RESEND_FROM_EMAIL"]) {
      if (!hasValue(env, key)) missing.push(key);
    }
  }

  if (!production) {
    return {
      ok: missing.length === 0 && errors.length === 0,
      missing,
      errors,
      warnings,
    };
  }

  return {
    ok: missing.length === 0 && errors.length === 0,
    missing,
    errors,
    warnings,
  };
}

export function formatEnvValidation(result: EnvValidationResult) {
  return [
    result.missing.length ? `Missing: ${result.missing.join(", ")}` : null,
    result.errors.length ? `Errors: ${result.errors.join(" ")}` : null,
    result.warnings.length ? `Warnings: ${result.warnings.join(" ")}` : null,
  ]
    .filter(Boolean)
    .join(" ");
}
