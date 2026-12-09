/** Error whose message is safe to show to end users (used by lib code that can't import server-only api.ts). */
export class UserFacingErrorLite extends Error {
  status = 400;
}
