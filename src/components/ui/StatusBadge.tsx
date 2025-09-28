import React from 'react';
import { Badge } from '@/components/ui/badge';
import { StatusSyncService } from '@/lib/statusSync';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className }) => {
  const displayText = StatusSyncService.getStatusDisplayText(status);
  const variant = StatusSyncService.getStatusBadgeVariant(status);

  return (
    <Badge variant={variant} className={className}>
      {displayText}
    </Badge>
  );
};
