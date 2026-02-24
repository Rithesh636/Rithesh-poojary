export type AlertFrequency = 'Only Once' | 'Once Per Bar' | 'Once Per Bar Close';

export interface AlertConfig {
  id?: string;
  condition: string;
  frequency: AlertFrequency;
  webhookEnabled: boolean;
  webhookUrl?: string;
  message?: string;
  createdAt?: string;
}

export interface PricePoint {
  time: number;
  value: number;
}
