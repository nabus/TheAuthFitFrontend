/**
 * One shared status-color system so a status badge means the same thing everywhere in the
 * store - order history, order details, referrals and returns. Statuses are grouped by what
 * they mean rather than matched string-for-string, since each domain uses its own vocabulary
 * (order status, payment status, referral-commission status, return-request status) for what
 * are really the same handful of outcomes:
 *   green  - a good/final outcome (paid, delivered, approved, completed, eligible for payout)
 *   blue   - an in-progress step on the way there (packed, shipped)
 *   yellow - pending / waiting on something (the default, covers every "PENDING*"/"AWAITING*"
 *            status without needing to name each one)
 *   grey   - cancelled / rejected (withdrawn, not a failure)
 *   red    - failed / returned / refunded (a negative outcome after the fact)
 */
export function statusBadgeClass(status: string): string {
  switch (status) {
    case 'SUCCESS':
    case 'PAID':
    case 'DELIVERED':
    case 'APPROVED':
    case 'COMPLETED':
    case 'ELIGIBLE':
      return 'badge bg-success';
    case 'PACKED':
    case 'SHIPPED':
      return 'badge bg-primary';
    case 'CANCELLED':
    case 'REJECTED':
      return 'badge bg-secondary';
    case 'FAILED':
    case 'RETURNED':
    case 'REFUNDED':
      return 'badge bg-danger';
    default:
      // PENDING, PENDING_PAYMENT, AWAITING_DELIVERY, GRACE_PERIOD, ...
      return 'badge bg-warning text-dark';
  }
}

/** PENDING_PAYMENT -> "PENDING PAYMENT" - reads cleanly inside a small badge. */
export function statusBadgeLabel(status: string): string {
  return status.replace(/_/g, ' ');
}
