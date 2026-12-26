import { ProductCategory, PaymentMethod } from '../models/pos.models';

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  return rupiahFormatter.format(amount || 0);
}

export function formatShortTime(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return '-';
  }

  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }

  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShort(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return '-';
  }

  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return '-';
  }

  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function categoryLabel(category: ProductCategory): string {
  switch (category) {
    case 'makanan':
      return 'Makanan';
    case 'minuman':
      return 'Minuman';
    case 'snack':
      return 'Snack';
  }
}

export function paymentMethodLabel(method: PaymentMethod | null): string {
  if (method === 'tunai') return 'Tunai';
  if (method === 'qris') return 'QRIS';
  return '-';
}
