import type { LoginQuote } from '@repo/design-system/ui/block-login-options';

/** A sample sign-in for the gallery and its tests: Fernhill, a booking product for clinics. */
export const LOGIN_BRAND = 'Fernhill';
/** The one code the gallery's stand-in server accepts. */
export const LOGIN_SAMPLE_CODE = '204816';
/** How long the stand-in server waits before it sends another code. */
export const LOGIN_RESEND_SECONDS = 30;
export const LOGIN_QUOTE: LoginQuote = {
  text: 'Our front desk stopped juggling three diaries. Patients book the room and the physio in one go.',
  caption: 'Practice manager, Mill Lane Physio',
};
