import { kampalaDate } from "./clearance.js";

/**
 * What a school may do once its plan or free trial has run out: everything
 * stays readable, but changes are refused until the Control Center renews or
 * assigns a plan. A plan with no end date never expires.
 */
const warningDays = 14;

/**
 * Works out which date governs a school: its plan's end date, or for a school
 * with no plan the trial's. `trial_end_date` overrides the platform trial
 * length, which counts from the day the school was created. A length of 0, or a
 * missing setting, means trials have no time limit. All dates are YYYY-MM-DD,
 * and access lasts through `endsOn`.
 */
export function resolveSubscription({ plan, planEndsOn, trialEndsOn, createdOn, trialDays }, today = kampalaDate()) {
  let endsOn = planEndsOn || null;
  if (!plan) {
    const days = Math.floor(Number(trialDays));
    endsOn = trialEndsOn || (createdOn && days > 0
      ? new Date(Date.parse(createdOn) + days * 86_400_000).toISOString().slice(0, 10)
      : null);
  }
  return { isTrial: !plan, endsOn, expired: Boolean(endsOn && endsOn < today) };
}

export const maxTrialExtensionDays = 365;

/**
 * The new last day after adding `days` to a trial: counted from its current
 * end, or from today if it has already ended. Returns null for an invalid
 * number of days.
 */
export function extendedTrialEnd(endsOn, days, today = kampalaDate()) {
  if (!Number.isInteger(days) || days < 1 || days > maxTrialExtensionDays) return null;
  const from = endsOn > today ? endsOn : today;
  return new Date(Date.parse(from) + days * 86_400_000).toISOString().slice(0, 10);
}

/** What the school has, as it reads mid-sentence. */
function subscriptionName(session) {
  return session.subscriptionIsTrial ? "free trial" : "subscription";
}

function remedy(session) {
  return session.subscriptionIsTrial ? "choose a plan" : "renew it";
}

function formatDate(date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", day: "numeric", month: "long", year: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** The response to send when an expired school tries to change data, else null. */
export function subscriptionBlock(session) {
  if (!session?.subscriptionExpired) return null;
  return Response.json({
    error: `Your school's Sirius ${subscriptionName(session)} ended on ${formatDate(session.subscriptionEndsOn)}, so nothing was changed. Contact Xhenvolt to ${remedy(session)}.`,
    code: "SUBSCRIPTION_EXPIRED",
  }, { status: 403 });
}

/** The workspace notice about the subscription, or null when there is none to show. */
export function getSubscriptionNotice(session, today = kampalaDate()) {
  const endsOn = session?.subscriptionEndsOn;
  if (!endsOn) return null;
  if (session.subscriptionExpired) {
    return {
      title: session.subscriptionIsTrial ? "Free trial ended" : "Subscription ended",
      readOnly: true,
      message: `Your school's ${subscriptionName(session)} ended on ${formatDate(endsOn)}. Contact Xhenvolt to ${remedy(session)}.`,
    };
  }
  const daysLeft = Math.round((Date.parse(endsOn) - Date.parse(today)) / 86_400_000);
  if (!session.isSchoolAdmin || daysLeft > warningDays) return null;
  return {
    title: session.subscriptionIsTrial ? "Free trial ending soon" : "Subscription ending soon",
    readOnly: false,
    message: `Your school's ${subscriptionName(session)} ends on ${formatDate(endsOn)}. Contact Xhenvolt to ${remedy(session)} and avoid interruption.`,
  };
}
