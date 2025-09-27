/**
 * Utility functions for calculating trends and comparisons
 */

export interface TrendData {
  current: number;
  previous: number;
  trend: 'up' | 'down' | 'neutral';
  percentage: number;
  period: string;
}

/**
 * Calculate trend between current and previous values
 */
export const calculateTrend = (
  current: number, 
  previous: number, 
  period: string = 'vs last week'
): TrendData => {
  if (previous === 0) {
    return {
      current,
      previous,
      trend: current > 0 ? 'up' : 'neutral',
      percentage: current > 0 ? 100 : 0,
      period
    };
  }

  const percentage = Math.round(((current - previous) / previous) * 100);
  const trend = percentage > 0 ? 'up' : percentage < 0 ? 'down' : 'neutral';

  return {
    current,
    previous,
    trend,
    percentage: Math.abs(percentage),
    period
  };
};

/**
 * Get trend icon based on trend direction
 */
export const getTrendIcon = (trend: 'up' | 'down' | 'neutral') => {
  switch (trend) {
    case 'up':
      return '↗';
    case 'down':
      return '↘';
    case 'neutral':
      return '→';
  }
};

/**
 * Get trend color class based on trend direction
 */
export const getTrendColor = (trend: 'up' | 'down' | 'neutral', isPositive: boolean = true) => {
  if (trend === 'neutral') return 'text-gray-600';
  
  // For positive metrics (like completion rate), up is good, down is bad
  // For negative metrics (like issues), up is bad, down is good
  const isGoodTrend = isPositive ? trend === 'up' : trend === 'down';
  
  return isGoodTrend ? 'text-green-600' : 'text-red-600';
};

/**
 * Format trend text for display
 */
export const formatTrendText = (trendData: TrendData, isPositive: boolean = true) => {
  const icon = getTrendIcon(trendData.trend);
  const color = getTrendColor(trendData.trend, isPositive);
  
  return {
    text: `${icon} ${trendData.percentage}% ${trendData.period}`,
    color
  };
};

/**
 * Calculate weekly comparison data
 */
export const getWeeklyComparison = async (currentData: number, dataFetcher: () => Promise<number>) => {
  try {
    const previousData = await dataFetcher();
    return calculateTrend(currentData, previousData, 'vs last week');
  } catch (error) {
    console.error('Error calculating weekly comparison:', error);
    return {
      current: currentData,
      previous: 0,
      trend: 'neutral' as const,
      percentage: 0,
      period: 'vs last week'
    };
  }
};

/**
 * Calculate daily comparison data
 */
export const getDailyComparison = async (currentData: number, dataFetcher: () => Promise<number>) => {
  try {
    const previousData = await dataFetcher();
    return calculateTrend(currentData, previousData, 'vs yesterday');
  } catch (error) {
    console.error('Error calculating daily comparison:', error);
    return {
      current: currentData,
      previous: 0,
      trend: 'neutral' as const,
      percentage: 0,
      period: 'vs yesterday'
    };
  }
};
