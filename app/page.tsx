"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Switch } from "../components/ui/switch";
import { Textarea } from "../components/ui/textarea";

// ------------------------------------------------------------
// Data model (easy to extend; prices in CHF)
// ------------------------------------------------------------
type Item = {
  id: string;
  label: string;
  price?: number;
  allowHalf?: boolean; // optional (nur Menüs haben ½-Portion)
};

type Category = {
  id: string;
  title: string;
  items: Item[];
};

const CATEGORIES: Category[] = [
  {
    id: "menu",
    title: "Menü",
    items: [
      { id: "zueri", label: "Zürcher Geschnetzeltes", price: 25, allowHalf: true },
      { id: "roesti", label: "Rösti mit Spiegelei", price: 12, allowHalf: true },
      { id: "aelpler", label: "Älplermagronen", price: 15, allowHalf: true },
    ],
  },
  {
    id: "drinks",
    title: "Getränke",
    items: [
      { id: "bier", label: "Bier", price: 5 },
      { id: "wein", label: "Weisswein", price: 6.5 },
      { id: "wasser", label: "Mineral", price: 4.5 },
      { id: "kaffee", label: "Kaffee Helvetia", price: 4 },
      { id: "cap", label: "Cappuccino (5.–)", price: 5 },
    ],
  },
  {
    id: "dessert",
    title: "Dessert",
    items: [
      { id: "kuchen", label: "Kuchen", price: 5 },
      { id: "merRahm", label: "Meringue mit Rahm", price: 6.5 },
      { id: "merGlace", label: "Meringue mit Glace", price: 7.5 },
      { id: "mousse", label: "Schoggi-Mousse", price: 5.5 },
      { id: "kirschtorte", label: "Zuger Kirschtorte", price: 7 },
    ],
  },
];
// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------
const HALF_FACTOR = 0.6; // 60% für ½ Portion (einfach änderbar)

function formatMoney(n: number) {
  return `CHF ${n.toFixed(2)}`;
}

function buildMessage(table: string, items: Array<{ qty: number; label: string }>, notes: string) {
  const list = items.map((i) => `${i.qty}× ${i.label}`).join("\n- ");
  const lines = [
    "Bestellung gesendet",
    `Tisch: ${table}`,
    "Positionen:",
    `- ${list}`,
  ];
  if (notes && notes.trim().length > 0) lines.push(`Bemerkungen: ${notes}`);
  return lines.join("\n");
}

// ------------------------------------------------------------
// UI atoms
// ------------------------------------------------------------
function ItemRow({
  label,
  price,
  qty,
  setQty,
  allowHalf = false,
  half = false,
  setHalf,
}: {
  label: string;
  price?: number;
  qty: number;
  setQty: (n: number) => void;
  allowHalf?: boolean;
  half?: boolean;
  setHalf?: (b: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0">
      <div className="min-w-0">
        <p className="font-medium truncate">{label}</p>
        {typeof price === "number" && (
          <p className="text-xs text-gray-500">{formatMoney(price)}</p>
        )}
        {allowHalf && setHalf && (
          <div className="flex items-center gap-2 mt-1 text-sm">
            <Switch checked={!!half} onCheckedChange={setHalf} id={`half-${label}`} />
            <label htmlFor={`half-${label}`} className="text-gray-600">
              ½ Portion
            </label>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          aria-label={`Weniger ${label}`}
          onClick={() => setQty(Math.max(0, (qty || 0) - 1))}
        >
          -
        </Button>
        <div className="w-10 text-center font-semibold" aria-live="polite">
          {qty || 0}
        </div>
        <Button aria-label={`Mehr ${label}`} onClick={() => setQty((qty || 0) + 1)}>
          +
        </Button>
      </div>
    </div>
  );
}

function KitchenOrder({
  order,
  onAdvance,
  onPrint,
}: {
  order: any;
  onAdvance: (id: number, next: string) => void;
  onPrint: (order: any) => void;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-3 space-y-2">
        <div className="flex justify-between text-sm">
          <span className="font-semibold">Tisch {order.table}</span>
          <span className="text-gray-500">{order.status}</span>
        </div>
        <ul className="text-sm list-disc pl-5">
          {order.items.map((it: any, idx: number) => (
            <li key={idx}>
              {it.qty}× {it.label}
            </li>
          ))}
        </ul>
        {order.notes && (
          <p className="text-xs text-gray-600">Bemerkungen: {order.notes}</p>
        )}
        <div className="flex gap-2">
          {order.status === "Neu" && (
            <Button className="flex-1" onClick={() => onAdvance(order.id, "In Arbeit")}>
              In Arbeit
            </Button>
          )}
          {order.status === "In Arbeit" && (
            <Button className="flex-1" onClick={() => onAdvance(order.id, "Bereit")}>
              Bereit
            </Button>
          )}
          <Button variant="outline" onClick={() => onPrint(order)}>
            Bon drucken
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------------
// Main component
// ------------------------------------------------------------
export default function BestellAppMockup() {
  const [mode, setMode] = useState<"service" | "kitchen">("service");

  // Persist orders (simple localStorage so Refresh behält Board)
  const [orders, setOrders] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem("schwiizer-orders");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("schwiizer-orders", JSON.stringify(orders));
    } catch {}
  }, [orders]);

  // Table & notes
  const [table, setTable] = useState("");
  const [notes, setNotes] = useState("");

  // Quantities/half flags in a single object keyed by item id
  const [qty, setQty] = useState<Record<string, number>>({});
  const [half, setHalf] = useState<Record<string, boolean>>({});

  // Build summary line items from state
  const summaryItems = useMemo(() => {
    const items: Array<{ id: string; label: string; qty: number; unitPrice?: number; isHalf?: boolean }> = [];
    for (const cat of CATEGORIES) {
      for (const it of cat.items) {
        const q = qty[it.id] || 0;
        if (!q) continue;
        const isHalf = !!half[it.id] && !!it.allowHalf;
        items.push({
          id: it.id,
          label: `${it.label}${isHalf ? " (½)" : ""}`,
          qty: q,
          unitPrice: it.price,
          isHalf,
        });
      }
    }
    return items;
  }, [qty, half]);

  const canSend = table.trim().length > 0 && summaryItems.length > 0;

  // Total calculation (½ Portion = HALF_FACTOR)
  const total = useMemo(() => {
    return summaryItems.reduce((acc, it) => {
      const p = typeof it.unitPrice === "number" ? it.unitPrice : 0;
      const eff = it.isHalf ? p * HALF_FACTOR : p;
      return acc + eff * it.qty;
    }, 0);
  }, [summaryItems]);

  function resetAll() {
    setTable("");
    setNotes("");
    setQty({});
    setHalf({});
  }

  function sendOrder() {
    const plainItems = summaryItems.map(({ label, qty }) => ({ label, qty }));
    const msg = buildMessage(table, plainItems, notes);
    alert(msg);
    const order = {
      id: Date.now(),
      nr: `#${new Date().toISOString().slice(11, 19).replaceAll(":", "")}`,
      createdAt: new Date().toISOString(),
      table,
      items: plainItems,
      notes,
      total,
      status: "Neu",
    };
    setOrders((prev) => [...prev, order]);
    resetAll();
  }

  function advanceStatus(id: number, next: string) {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: next } : o)));
  }

  function removeOrder(id: number) {
    setOrders((prev) => prev.filter((o) => o.id !== id));
  }

  function printBon(order: any) {
    const win = window.open("", "_blank", "width=420,height=600");
    if (!win) return;
    const lines = [
      "<pre style=\"font:14px/1.3 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; margin:16px\">",
      "Schwiizer Oobe – Produktionsbon",
      `Bestell-Nr.: ${order.nr}`,
      `Zeit: ${new Date(order.createdAt).toLocaleTimeString()}`,
      `Tisch: ${order.table}`,
      "",
      ...order.items.map((it: any) => `${it.qty}× ${it.label}`),
      order.notes ? "\nBemerkungen: " + order.notes : "",
      "",
      `Total: ${formatMoney(order.total || 0)}`,
      "</pre>",
    ].join("\n");
    win.document.write(`<html><head><title>Bon</title></head><body>${lines}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  // Quick helpers to wire ItemRow to object state
  const rowFor = (it: { id: string; label: string; price?: number; allowHalf?: boolean }) => (
    <ItemRow
      key={it.id}
      label={it.label}
      price={it.price}
      qty={qty[it.id] || 0}
      setQty={(n) => setQty((s) => ({ ...s, [it.id]: n }))}
      allowHalf={!!it.allowHalf}
      half={half[it.id] || false}
      setHalf={it.allowHalf ? (b) => setHalf((s) => ({ ...s, [it.id]: b })) : undefined}
    />
  );

  return (
    <div className="min-h-screen bg-red-50 flex flex-col items-center p-6">
      <h1 className="text-3xl font-bold text-red-700 mb-4">🇨🇭 Schwiizer Oobe – Bestellsystem</h1>

      <div className="flex gap-2 mb-6">
        <Button
          variant={mode === "service" ? "default" : "outline"}
          onClick={() => setMode("service")}
        >
          Service
        </Button>
        <Button
          variant={mode === "kitchen" ? "default" : "outline"}
          onClick={() => setMode("kitchen")}
        >
          Küche & Ausschank
        </Button>
      </div>

      {mode === "service" ? (
        <div className="grid w-full max-w-5xl gap-6 md:grid-cols-2">
          {/* LEFT: Entry */}
          <Card className="shadow-lg">
            <CardContent className="space-y-4 p-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-semibold">Tischnummer</label>
                  <Input
                    inputMode="numeric"
                    placeholder="z. B. 3"
                    value={table}
                    onChange={(e) => setTable(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-semibold">Bemerkungen</label>
                  <Textarea
                    rows={1}
                    placeholder="z. B. ohne Zwiebeln, extra Sauce…"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>

              {CATEGORIES.map((cat) => (
                <div key={cat.id}>
                  <h2 className="text-lg font-bold text-red-700">{cat.title}</h2>
                  {cat.items.map(rowFor)}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* RIGHT: Summary */}
          <Card className="shadow-lg">
            <CardContent className="p-4 space-y-4">
              <h2 className="text-lg font-bold text-red-700">Zusammenfassung</h2>
              <div className="text-sm text-gray-600">
                Tisch: <span className="font-semibold text-gray-800">{table || "–"}</span>
              </div>

              <div className="bg-white rounded-lg border p-3 max-h-80 overflow-auto">
                {summaryItems.length === 0 ? (
                  <p className="text-gray-400 text-sm">Noch keine Positionen hinzugefügt…</p>
                ) : (
                  <ul className="space-y-1">
                    {summaryItems.map((it) => (
                      <li key={it.id} className="flex justify-between gap-2">
                        <span>{it.label}</span>
                        <span className="font-semibold">× {it.qty}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Total</span>
                <span className="text-lg font-bold">{formatMoney(total)}</span>
              </div>

              <div className="flex gap-2">
                <Button
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                  disabled={!canSend}
                  onClick={sendOrder}
                >
                  Bestellung senden
                </Button>
                <Button className="flex-1" variant="outline" onClick={resetAll}>
                  Zurücksetzen
                </Button>
              </div>

              <p className="text-xs text-gray-400">
                Hinweis: Kinderportionen als ½ Portion markieren. Zahlung: Bar oder Twint.
              </p>
            </CardContent>
          </Card>
        </div>
      ) : (
        // --- KITCHEN DASHBOARD ---
        <div className="w-full max-w-6xl grid gap-4 md:grid-cols-3">
          {["Neu", "In Arbeit", "Bereit"].map((col) => (
            <div key={col} className="bg-white rounded-lg border p-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-red-700">{col}</h3>
                {col === "Bereit" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setOrders((prev) => prev.filter((o) => o.status !== "Bereit"))}
                    title="Bereit-Spalte leeren"
                  >
                    Leeren
                  </Button>
                )}
              </div>
              <div className="space-y-3">
                {orders.filter((o) => o.status === col).length === 0 && (
                  <p className="text-sm text-gray-400">Keine Bestellungen…</p>
                )}
                {orders
                  .filter((o) => o.status === col)
                  .map((o) => (
                    <div key={o.id} className="relative group">
                      <KitchenOrder order={o} onAdvance={advanceStatus} onPrint={printBon} />
                      <div className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 transition">
                        <Button size="icon" variant="outline" onClick={() => removeOrder(o.id)} aria-label="Bestellung löschen">
                          ×
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="mt-6 text-gray-500 text-sm">Version 1.4 – Mock‑up · Männerriege Himmelried</p>
    </div>
  );
}
