import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { ReceiptScene } from "./components/Receipt3D/ReceiptScene";
import type { PhysicsQuality, ReceiptItem } from "./components/Receipt3D/receiptTypes";
import { sampleReceipt } from "./sampleData";

type Draft = {
  merchantName: string;
  merchantAddress: string;
  invoiceNo: string;
  date: string;
  customerName: string;
  currency: string;
  paymentMethod: string;
  note: string;
  taxRate: number;
  discount: number;
  items: ReceiptItem[];
};

export function App() {
  const [draft, setDraft] = useState<Draft>({
    merchantName: sampleReceipt.merchantName,
    merchantAddress: sampleReceipt.merchantAddress ?? "",
    invoiceNo: sampleReceipt.invoiceNo,
    date: sampleReceipt.date,
    customerName: sampleReceipt.customerName ?? "",
    currency: sampleReceipt.currency,
    paymentMethod: sampleReceipt.paymentMethod ?? "",
    note: sampleReceipt.note ?? "",
    taxRate: 8,
    discount: sampleReceipt.discount ?? 0,
    items: sampleReceipt.items,
  });
  const [quality, setQuality] = useState<PhysicsQuality>("medium");
  const [resetSignal, setResetSignal] = useState(0);

  const receiptData = useMemo(() => {
    const items = draft.items.map((item) => ({
      ...item,
      quantity: normalizeNumber(item.quantity),
      unitPrice: normalizeNumber(item.unitPrice),
      total: normalizeNumber(item.quantity) * normalizeNumber(item.unitPrice),
    }));
    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    const tax = subtotal * (normalizeNumber(draft.taxRate) / 100);
    const discount = normalizeNumber(draft.discount);

    return {
      merchantName: draft.merchantName || "Merchant",
      merchantAddress: draft.merchantAddress,
      invoiceNo: draft.invoiceNo || "INV-LOCAL",
      date: draft.date,
      customerName: draft.customerName,
      currency: draft.currency || "USD",
      items,
      subtotal,
      tax,
      discount,
      total: Math.max(0, subtotal + tax - discount),
      paymentMethod: draft.paymentMethod,
      note: draft.note,
    };
  }, [draft]);

  const setField = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const updateItem = <K extends keyof ReceiptItem>(id: string, key: K, value: ReceiptItem[K]) => {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, [key]: value } : item)),
    }));
  };

  const addItem = () => {
    setDraft((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          id: `item-${Date.now()}`,
          name: "New line item",
          quantity: 1,
          unitPrice: 24,
          total: 24,
        },
      ],
    }));
  };

  const removeItem = (id: string) => {
    setDraft((current) => ({
      ...current,
      items: current.items.length > 1 ? current.items.filter((item) => item.id !== id) : current.items,
    }));
  };

  return (
    <main className="app-shell">
      <section className="viewer-pane" aria-label="3D invoice preview">
        <ReceiptScene data={receiptData} quality={quality} resetSignal={resetSignal} />
      </section>

      <aside className="editor-pane" aria-label="Invoice data editor">
        <div className="editor-header">
          <div>
            <p className="eyebrow">Local receipt renderer</p>
            <h1>3D Invoice Wrapper</h1>
          </div>
          <button className="icon-button" type="button" onClick={() => setResetSignal((value) => value + 1)} title="Reset paper">
            <RotateCcw size={18} />
          </button>
        </div>

        <div className="field-grid">
          <label>
            Merchant
            <input value={draft.merchantName} onChange={(event) => setField("merchantName", event.target.value)} />
          </label>
          <label>
            Invoice no.
            <input value={draft.invoiceNo} onChange={(event) => setField("invoiceNo", event.target.value)} />
          </label>
          <label className="span-2">
            Address
            <input value={draft.merchantAddress} onChange={(event) => setField("merchantAddress", event.target.value)} />
          </label>
          <label>
            Date
            <input type="date" value={draft.date} onChange={(event) => setField("date", event.target.value)} />
          </label>
          <label>
            Customer
            <input value={draft.customerName} onChange={(event) => setField("customerName", event.target.value)} />
          </label>
          <label>
            Currency
            <select value={draft.currency} onChange={(event) => setField("currency", event.target.value)}>
              <option value="USD">USD</option>
              <option value="GBP">GBP</option>
              <option value="EUR">EUR</option>
              <option value="CNY">CNY</option>
            </select>
          </label>
          <label>
            Payment
            <input value={draft.paymentMethod} onChange={(event) => setField("paymentMethod", event.target.value)} />
          </label>
          <label>
            Tax %
            <input
              type="number"
              min="0"
              step="0.1"
              value={draft.taxRate}
              onChange={(event) => setField("taxRate", Number(event.target.value))}
            />
          </label>
          <label>
            Discount
            <input
              type="number"
              min="0"
              step="1"
              value={draft.discount}
              onChange={(event) => setField("discount", Number(event.target.value))}
            />
          </label>
        </div>

        <div className="section-title">
          <h2>Items</h2>
          <button className="icon-button" type="button" onClick={addItem} title="Add item">
            <Plus size={18} />
          </button>
        </div>

        <div className="items-list">
          {draft.items.map((item) => (
            <div className="item-row" key={item.id}>
              <input
                className="item-name"
                value={item.name}
                onChange={(event) => updateItem(item.id, "name", event.target.value)}
                aria-label="Item name"
              />
              <input
                type="number"
                min="0"
                step="1"
                value={item.quantity}
                onChange={(event) => updateItem(item.id, "quantity", Number(event.target.value))}
                aria-label="Quantity"
              />
              <input
                type="number"
                min="0"
                step="1"
                value={item.unitPrice}
                onChange={(event) => updateItem(item.id, "unitPrice", Number(event.target.value))}
                aria-label="Unit price"
              />
              <button className="icon-button muted" type="button" onClick={() => removeItem(item.id)} title="Remove item">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>

        <label className="note-field">
          Note
          <textarea value={draft.note} onChange={(event) => setField("note", event.target.value)} rows={3} />
        </label>

        <div className="footer-controls">
          <label>
            Physics
            <select value={quality} onChange={(event) => setQuality(event.target.value as PhysicsQuality)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <div className="total-readout">
            <span>Total</span>
            <strong>
              {new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: receiptData.currency,
                currencyDisplay: "narrowSymbol",
              }).format(receiptData.total)}
            </strong>
          </div>
        </div>
      </aside>
    </main>
  );
}

function normalizeNumber(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}
