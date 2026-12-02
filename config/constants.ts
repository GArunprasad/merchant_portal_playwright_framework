export const Tags = {
  sanity: '@sanity',
  regression: '@regression',
  api: '@api',
  e2e: '@e2e',
  ui: '@ui',
  merchant: '@merchant',
  staff: '@staff',
  quarantine: '@quarantine',
} as const;

export const StorageState = {
  merchantAdmin: '.auth/merchant-admin.json',
  staffUser: '.auth/staff-user.json',
} as const;

export enum MerchantStatus {
  Draft = 'DRAFT',
  PendingApproval = 'PENDING_APPROVAL',
  Active = 'ACTIVE',
  Suspended = 'SUSPENDED',
}

export enum OrderStatus {
  Created = 'CREATED',
  PendingOtp = 'PENDING_OTP',
  Paid = 'PAID',
  Failed = 'FAILED',
}

export enum TransactionType {
  InStore = 'INSTORE_PURCHASE',
  Direct = 'DIRECT',
  Pos = 'POS',
}

export enum TransactionStatus {
  Approved = 'APPROVED',
  Declined = 'DECLINED',
  Pending = 'PENDING',
}
