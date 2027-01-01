import { kampalaDate } from "./clearance.js";

/**
 * What a school may do once its paid plan has run out: everything stays
 * readable, but changes are refused until the Control Center renews the plan.
 * A school without a plan, or on a plan with no end date, never expires here.
 */
const warningDays = 14;

/** `endsOn` is the last paid day (YYYY-MM-DD), so access lasts through it. */
export function isSubscriptionExpired({ plan, endsOn }, today = kampalaDate()) {
  return Boolean(plan && endsOn && endsOn < today);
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
    error: `Your school's Sirius subscription ended on ${formatDate(session.subscriptionEndsOn)}, so nothing was changed. Contact Xhenvolt to renew it.`,
    code: "SUBSCRIPTION_EXPIRED",
  }, { status: 403 });
}

/** The workspace notice about the subscription, or null when there is none to show. */
export function getSubscriptionNotice(session, today = kampalaDate()) {
  const endsOn = session?.subscriptionEndsOn;
  if (!endsOn) return null;
  if (session.subscriptionExpired) {
    return {
      title: "Subscription ended",
      readOnly: true,
      message: `Your school's subscription ended on ${formatDate(endsOn)}. Contact Xhenvolt to renew it.`,
    };
  }
  const daysLeft = Math.round((Date.parse(endsOn) - Date.parse(today)) / 86_400_000);
  if (!session.isSchoolAdmin || daysLeft > warningDays) return null;
  return {
    title: "Subscription ending soon",
    readOnly: false,
    message: `Your school's subscription ends on ${formatDate(endsOn)}. Contact Xhenvolt to renew it and avoid interruption.`,
  };
}
