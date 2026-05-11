export type ReceiptItem = {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

export type ReceiptData = {
  merchantName: string;
  merchantAddress?: string;
  invoiceNo: string;
  date: string;
  customerName?: string;
  currency: string;
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  discount?: number;
  total: number;
  paymentMethod?: string;
  note?: string;
};

export type PhysicsQuality = "low" | "medium" | "high";
