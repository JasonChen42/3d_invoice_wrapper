import type { ReceiptData, ReceiptItem } from "./components/Receipt3D/receiptTypes";

export const sampleItems: ReceiptItem[] = [
  {
    id: "item-1",
    name: "AI invoice extraction",
    quantity: 1,
    unitPrice: 128,
    total: 128,
  },
  {
    id: "item-2",
    name: "Receipt matching workflow",
    quantity: 2,
    unitPrice: 46,
    total: 92,
  },
  {
    id: "item-3",
    name: "Payment reconciliation",
    quantity: 1,
    unitPrice: 76,
    total: 76,
  },
];

export const sampleReceipt: ReceiptData = {
  merchantName: "Northline Ledger",
  merchantAddress: "42 Market Row, London EC2A 1AA",
  invoiceNo: "INV-2026-0511",
  date: "2026-05-11",
  customerName: "Atlas Studio",
  currency: "USD",
  items: sampleItems,
  subtotal: 296,
  tax: 23.68,
  discount: 18,
  total: 301.68,
  paymentMethod: "Corporate Card",
  note: "Digital invoice wrapped as a deformable thermal receipt.",
};
