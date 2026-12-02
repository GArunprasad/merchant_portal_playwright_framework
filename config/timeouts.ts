/** Central timeouts so nobody hard-codes waits inside tests or pages. */
export const Timeouts = {
  test: 90_000,
  expect: 10_000,
  action: 15_000,
  navigation: 30_000,
  apiRequest: 30_000,
  dynamoPoll: 30_000,
  dynamoPollInterval: 1_500,
} as const;
