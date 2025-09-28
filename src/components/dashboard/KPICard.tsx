import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LucideIcon } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: LucideIcon;
  trend?: {
    value: number;
    isUpward: boolean;
  };
  variant?:  'default' | 'success' | 'warning' | 'destructive';
}

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  description,
  icon: Icon,
  trend,
  variant = 'default'
}) => {
  const getVariantClasses = () => {
    switch (variant) {
      case 'success':
        return 'bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-900/20 dark:to-emerald-900/10';
      case 'warning':
        return 'bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-900/20 dark:to-amber-900/10';
      case 'destructive':
        return 'bg-gradient-to-br from-rose-50 to-rose-100/50 dark:from-rose-900/20 dark:to-rose-900/10';
      default:
        return 'bg-gradient-to-br from-muted to-background';
    }
  };

  const getAccentClasses = () => {
    switch (variant) {
      case 'success':
        return 'text-emerald-600 dark:text-emerald-400';
      case 'warning':
        return 'text-amber-600 dark:text-amber-400';
      case 'destructive':
        return 'text-rose-600 dark:text-rose-400';
      default:
        return 'text-primary';
    }
  };

  const getTrendClasses = () => (trend?.isUpward ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300');

  return (
    <Card className={`rounded-3xl shadow-soft hover:shadow-soft-md transition-all duration-300 border-border/60 ${getVariantClasses()}`}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">{title}</CardTitle>
        {Icon && (
          <div className={`h-9 w-9 rounded-2xl bg-background/70 backdrop-blur flex items-center justify-center border border-border/50 shadow-soft ${getAccentClasses()}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className={`text-3xl font-bold leading-tight ${getAccentClasses()}`}>{value}</div>
            {description && (
              <CardDescription className="mt-1">
                {description}
              </CardDescription>
            )}
          </div>
          {trend && (
            <div className={`px-3 py-1.5 rounded-full text-xs font-medium shadow-soft ${getTrendClasses()}`}>
              {trend.isUpward ? '↑' : '↓'} {Math.abs(trend.value)}%
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};