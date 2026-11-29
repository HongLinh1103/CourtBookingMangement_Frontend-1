export const salesPaymentMethods: Record<string, string> = {
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản',
  MOMO: 'MoMo',
};

export const formatSalesPaymentMethod = (code?: string) =>
  (code && (salesPaymentMethods[code] ?? code)) || '—';
