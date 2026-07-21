import { Check, CircleDot, XCircle, Clock, CreditCard, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export type TrackerStage = 'requested' | 'confirmed' | 'paid' | 'failed' | 'cancelled';

interface PaymentStatusTrackerProps {
  bookingStatus: string | null;
  paymentStatus: string | null;
  lastPaymentFailed?: boolean;
  onRetry?: () => void;
}

export function PaymentStatusTracker({
  bookingStatus,
  paymentStatus,
  lastPaymentFailed,
  onRetry,
}: PaymentStatusTrackerProps) {
  const cancelled = bookingStatus === 'cancelled';
  const paid = paymentStatus === 'paid' || paymentStatus === 'partial';
  const confirmed = bookingStatus === 'confirmed' || bookingStatus === 'completed' || paid;
  const failed = !paid && lastPaymentFailed && confirmed;

  const steps = [
    {
      key: 'requested',
      label: 'Requested',
      done: true,
      active: bookingStatus === 'pending',
      icon: Clock,
    },
    {
      key: 'confirmed',
      label: 'Confirmed',
      done: confirmed,
      active: confirmed && !paid && !failed,
      icon: Check,
    },
    {
      key: 'paid',
      label: failed ? 'Payment Failed' : 'Paid',
      done: paid,
      active: paid || failed,
      icon: failed ? XCircle : CreditCard,
      failed,
    },
  ];

  if (cancelled) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
        <XCircle className="h-4 w-4" />
        <span>Booking cancelled</span>
      </div>
    );
  }

  return (
    <div className="rounded-md border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isFailedStep = (step as any).failed;
          return (
            <div key={step.key} className="flex flex-1 items-center">
              <div className="flex flex-col items-center gap-1 flex-shrink-0">
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors',
                    isFailedStep
                      ? 'border-destructive bg-destructive text-destructive-foreground'
                      : step.done
                      ? 'border-primary bg-primary text-primary-foreground'
                      : step.active
                      ? 'border-primary bg-background text-primary'
                      : 'border-muted-foreground/30 bg-background text-muted-foreground'
                  )}
                >
                  {step.done && !isFailedStep ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </div>
                <span
                  className={cn(
                    'text-[10px] sm:text-xs font-medium whitespace-nowrap',
                    isFailedStep
                      ? 'text-destructive'
                      : step.done || step.active
                      ? 'text-foreground'
                      : 'text-muted-foreground'
                  )}
                >
                  {step.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={cn(
                    'mx-1 sm:mx-2 h-0.5 flex-1 rounded',
                    steps[idx + 1].done || (steps[idx + 1] as any).failed
                      ? isFailedStep || (steps[idx + 1] as any).failed
                        ? 'bg-destructive/60'
                        : 'bg-primary'
                      : 'bg-muted-foreground/20'
                  )}
                />
              )}
            </div>
          );
        })}
      </div>

      {failed && onRetry && (
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-2.5">
          <div className="flex items-start gap-2 text-xs text-destructive">
            <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>Your last payment attempt didn't go through. You can retry now.</span>
          </div>
          <Button size="sm" variant="destructive" onClick={onRetry}>
            Retry Payment
          </Button>
        </div>
      )}
    </div>
  );
}
