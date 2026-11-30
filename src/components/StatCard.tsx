import { type ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  trend?: { value: string; positive: boolean };
  color?: 'brand' | 'accent' | 'info' | 'error' | 'success';
}

const colorMap = {
  brand: 'bg-brand-50 text-brand-600',
  accent: 'bg-accent-50 text-accent-600',
  info: 'bg-info-50 text-info-600',
  error: 'bg-error-50 text-error-600',
  success: 'bg-success-50 text-success-600',
};

export function StatCard({ label, value, icon, trend, color = 'brand' }: StatCardProps) {
  return (
    <div className="card p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-earth-500">{label}</p>
          <p className="text-2xl font-bold text-earth-800 mt-1">{value}</p>
          {trend && (
            <p className={`text-xs font-medium mt-2 ${trend.positive ? 'text-brand-600' : 'text-error-600'}`}>
              {trend.value}
            </p>
          )}
        </div>
        <div className={`p-3 rounded-xl ${colorMap[color]}`}>{icon}</div>
      </div>
    </div>
  );
}
