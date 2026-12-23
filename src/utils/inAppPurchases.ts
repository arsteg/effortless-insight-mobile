/**
 * Whether this build may show plans, checkout or any "upgrade" call to action.
 *
 * App Store guideline 3.1.1: on iOS a digital subscription must be sold through
 * Apple's In-App Purchase. Plans are paid through Razorpay, so the iOS app hides
 * every route into billing — no plan list, no checkout, no "View Plans" button —
 * and users subscribe on the website. Android (Google Play) keeps Razorpay.
 *
 * The rule also forbids buttons or links that send iOS users to an outside
 * purchase, so do not replace the hidden entry points with a link to the website.
 */

import { Platform } from 'react-native';

export const canPurchaseInApp = Platform.OS !== 'ios';

/**
 * Whether this build shows the plan-gated AI features (AI analysis, risk level
 * and score, EI Assistant).
 *
 * Guideline 3.1.1 also covers content unlocked by a purchase made elsewhere: a
 * plan bought on the website must not unlock anything in the iOS app unless the
 * same plan is sold through In-App Purchase. Paid plans are what add the AI
 * features, so iOS shows every user the same, Free-plan feature set and keeps
 * the AI features on the website and Android.
 */
export const showsPlanGatedFeatures = Platform.OS !== 'ios';

const PLAN_WORDING = /\b(plan|plans|subscription|subscribe|upgrade|trial|billing|payment|pricing|renew)\b/i;

/** Shown on iOS in place of a server message that talks about plans or payment. */
export const NEUTRAL_LIMIT_MESSAGE =
  "This isn't available for your account right now. If you need help, raise a Support Ticket.";

/**
 * On iOS, replaces a server message that mentions plans, upgrades or payment
 * (which would be a purchase call to action) with a neutral one.
 */
export function neutralizePlanMessage(message: string): string {
  if (canPurchaseInApp) return message;
  return PLAN_WORDING.test(message) ? NEUTRAL_LIMIT_MESSAGE : message;
}
