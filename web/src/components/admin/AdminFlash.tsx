import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

const TONES = {
  success: { className: 'alert-success', Icon: CheckCircle2 },
  error: { className: 'alert-error', Icon: AlertTriangle },
  info: { className: 'alert-info', Icon: Info },
} as const;

export function AdminFlash({
  tone,
  children,
}: {
  tone: keyof typeof TONES;
  children: React.ReactNode;
}) {
  const { className, Icon } = TONES[tone];
  return (
    <div className={`alert ${className}`} role="status">
      <Icon className="w-5 h-5 shrink-0 mt-0.5" />
      <p>{children}</p>
    </div>
  );
}
