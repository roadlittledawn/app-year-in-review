export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set`);
  return value;
}

export function reviewYear(): number {
  const year = Number(env("REVIEW_YEAR"));
  if (!Number.isInteger(year)) throw new Error("REVIEW_YEAR must be a year");
  return year;
}

export const awsConfig = () => ({
  region: env("YIR_AWS_REGION"),
  credentials: { accessKeyId: env("YIR_AWS_ACCESS_KEY_ID"), secretAccessKey: env("YIR_AWS_SECRET_ACCESS_KEY") },
});
