
import React, { useState, useMemo, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI } from '@google/genai';
import { CreditCard, Transaction, SpendingCategory } from './types.ts';

/**
 * VERİ SAKLAMA MANTIĞI (Storage)
 */
const CARDS_KEY = 'kartasistan_cards_v5';
const TX_KEY = 'kartasistan_tx_v5';

const storage = {
  saveCards: (cards: CreditCard[]) => localStorage.setItem(CARDS_KEY, JSON.stringify(cards)),
  loadCards: (): CreditCard[] => JSON.parse(localStorage.getItem(CARDS_KEY) || '[]'),
  saveTransactions: (txs: Transaction[]) => localStorage.setItem(TX_KEY, JSON.stringify(txs)),
  loadTransactions: (): Transaction[] => JSON.parse(localStorage.getItem(TX_KEY) || '[]'),
};

/**
 * BİLEŞENLER
 */

// Basit Buton
const Button: React.FC<any> = ({ children, variant = 'primary', className = '', ...props }) => {
  const base = "px-4 py-2 rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50 text-xs flex items-center justify-center gap-2 ";
  const variants = {
    primary: "bg-slate-900 text-white hover:bg-black shadow-lg shadow-slate-200",
    secondary: "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50",
    danger: "bg-red-50 text-red-600 hover:bg-red-100",
    success: "bg-emerald-600 text-white hover:bg-emerald-700",
    ghost: "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
  };
  return <button className={`${base} ${variants[variant]} ${className}`} {...props}>{children}</button>;
};

// Üst Özet Barı
const StatsBar: React.FC<{ cards: CreditCard[], privacyMode: boolean }> = ({ cards, privacyMode }) => {
  const totalLimit = cards.reduce((a, b) => a + b.totalLimit, 0);
  const totalUsed = cards.reduce((a, b) => a + b.usedAmount, 0);
  const remaining = totalLimit - totalUsed;
  
  const format = (val: number) => privacyMode ? '••••' : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(val);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      <div className="bg-white border border-slate-200 p-6 rounded-3xl shadow-sm">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Toplam Kullanılabilir</p>
        <p className="text-2xl font-black text-emerald-600">{format(remaining)}</p>
      </div>
      <div className="bg-white border border-slate-200 p-6 rounded-3xl shadow-sm">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Toplam Borç</p>
        <p className="text-2xl font-black text-red-500">{format(totalUsed)}</p>
      </div>
      <div className="bg-slate-900 p-6 rounded-3xl shadow-xl shadow-slate-200">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 text-white/50">Kredi Gücü</p>
        <p className="text-2xl font-black text-white">{format(totalLimit)}</p>
      </div>
    </div>
  );
};

// AI Danışman
const AIAdvisor: React.FC<{ cards: CreditCard[] }> = ({ cards }) => {
  const [advice, setAdvice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getAdvice = async () => {
    if (cards.length === 0) return;
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      const context = cards.map(c => `${c.cardName}: ${c.usedAmount}/${c.totalLimit}`).join(', ');
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Finansal veriler: ${context}. Bir mali müşavir olarak 15 kelimelik profesyonel bir tavsiye ver.`,
      });
      setAdvice(response.text || "Veriler incelendi.");
    } catch {
      setAdvice("Yapay zeka şu an meşgul.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 p-5 rounded-3xl mb-8 flex flex-col md:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${loading ? 'animate-pulse bg-indigo-500' : 'bg-slate-100'}`}>🤖</div>
        <p className="text-xs font-medium text-slate-600">{advice || "Mevcut durumunuzu analiz etmemi ister misiniz?"}</p>
      </div>
      <Button onClick={getAdvice} disabled={loading || cards.length === 0} variant="secondary" className="w-full md:w-auto">Analiz Et</Button>
    </div>
  );
};

/**
 * ANA UYGULAMA
 */
const App = () => {
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [privacyMode, setPrivacyMode] = useState(false);
  
  // Modals
  const [showCardModal, setShowCardModal] = useState(false);
  const [editingCard, setEditingCard] = useState<CreditCard | null>(null);

  useEffect(() => {
    setCards(storage.loadCards());
    setTransactions(storage.loadTransactions());
  }, []);

  useEffect(() => {
    storage.saveCards(cards);
    storage.saveTransactions(transactions);
  }, [cards, transactions]);

  const addOrUpdateCard = (cardData: any) => {
    if (editingCard) {
      setCards(cards.map(c => c.id === editingCard.id ? { ...cardData, id: c.id } : c));
    } else {
      setCards([...cards, { ...cardData, id: crypto.randomUUID(), usedAmount: Number(cardData.usedAmount) || 0 }]);
    }
    setShowCardModal(false);
    setEditingCard(null);
  };

  const deleteCard = (id: string) => {
    if (confirm('Kartı silmek istediğinize emin misiniz?')) {
      setCards(cards.filter(c => c.id !== id));
      setTransactions(transactions.filter(t => t.cardId !== id));
    }
  };

  const updateBalance = (cardId: string, amount: number) => {
    setCards(cards.map(c => c.id === cardId ? { ...c, usedAmount: c.usedAmount + amount } : c));
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
              <span className="bg-slate-900 text-white w-8 h-8 rounded-lg flex items-center justify-center text-sm">F</span>
              FirmaAsistan
            </h1>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setPrivacyMode(!privacyMode)} variant="secondary">
              {privacyMode ? '🔓 Değerleri Göster' : '🔒 Gizlilik Modu'}
            </Button>
            <Button onClick={() => { setEditingCard(null); setShowCardModal(true); }} variant="primary">
              + Yeni Kart Tanımla
            </Button>
          </div>
        </header>

        <StatsBar cards={cards} privacyMode={privacyMode} />
        <AIAdvisor cards={cards} />

        {/* EXCEL TABLO GÖRÜNÜMÜ */}
        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-black uppercase text-slate-400 tracking-widest border-b border-slate-100">
                  <th className="px-6 py-4">Kart Adı</th>
                  <th className="px-6 py-4">Banka</th>
                  <th className="px-6 py-4 text-right">Limit</th>
                  <th className="px-6 py-4 text-right">Kullanılan</th>
                  <th className="px-6 py-4 text-right">Kalan</th>
                  <th className="px-6 py-4 text-center">Son Gün</th>
                  <th className="px-6 py-4 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {cards.map(card => {
                  const rem = card.totalLimit - card.usedAmount;
                  const format = (v: number) => privacyMode ? '••••' : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(v);
                  return (
                    <tr key={card.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-5 font-bold text-slate-900">{card.cardName}</td>
                      <td className="px-6 py-5 text-slate-500 text-sm">{card.bank}</td>
                      <td className="px-6 py-5 text-right font-mono text-sm">{format(card.totalLimit)}</td>
                      <td className="px-6 py-5 text-right font-mono text-sm text-red-500 font-bold">{format(card.usedAmount)}</td>
                      <td className="px-6 py-5 text-right font-mono text-sm text-emerald-600 font-bold">{format(rem)}</td>
                      <td className="px-6 py-5 text-center">
                        <span className="bg-slate-100 px-2 py-1 rounded-md text-[10px] font-black text-slate-500">AYIN {card.dueDay}</span>
                      </td>
                      <td className="px-6 py-5 text-right">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => {
                            const val = prompt('Harcama tutarını girin (₺):');
                            if(val && !isNaN(Number(val))) updateBalance(card.id, Number(val));
                          }} className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-all text-xs" title="Harcama Ekle">💸</button>
                          
                          <button onClick={() => {
                            const val = prompt('Ödeme tutarını girin (₺):');
                            if(val && !isNaN(Number(val))) updateBalance(card.id, -Number(val));
                          }} className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition-all text-xs" title="Ödeme Yap">💳</button>
                          
                          <button onClick={() => { setEditingCard(card); setShowCardModal(true); }} className="w-8 h-8 rounded-lg bg-slate-50 text-slate-400 hover:bg-slate-900 hover:text-white transition-all text-xs">✏️</button>
                          
                          <button onClick={() => deleteCard(card.id)} className="w-8 h-8 rounded-lg bg-red-50 text-red-300 hover:bg-red-500 hover:text-white transition-all text-xs">🗑️</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {cards.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-20 text-center text-slate-300 uppercase font-black text-[10px] tracking-[0.2em]">Henüz kart eklenmedi</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL: KART EKLE/DÜZENLE */}
      {showCardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-3xl p-8 shadow-2xl animate-in zoom-in duration-200">
            <h2 className="text-xl font-black mb-6">{editingCard ? 'Kartı Düzenle' : 'Yeni Kart Kaydı'}</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              addOrUpdateCard({
                cardName: d.get('cardName'),
                bank: d.get('bank'),
                totalLimit: Number(d.get('totalLimit')),
                usedAmount: Number(d.get('usedAmount')),
                dueDay: Number(d.get('dueDay'))
              });
            }} className="space-y-4">
              <input name="cardName" defaultValue={editingCard?.cardName} placeholder="Kart Adı (Örn: Şirket Axess)" className="w-full p-4 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-slate-900 font-bold" required />
              <input name="bank" defaultValue={editingCard?.bank} placeholder="Banka" className="w-full p-4 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-slate-900 font-bold" required />
              <div className="grid grid-cols-2 gap-4">
                <input name="totalLimit" type="number" defaultValue={editingCard?.totalLimit} placeholder="Toplam Limit (₺)" className="w-full p-4 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-slate-900 font-bold" required />
                <input name="usedAmount" type="number" defaultValue={editingCard?.usedAmount} placeholder="Güncel Borç (₺)" className="w-full p-4 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-slate-900 font-bold" />
              </div>
              <input name="dueDay" type="number" min="1" max="31" defaultValue={editingCard?.dueDay || 15} placeholder="Son Ödeme Günü (1-31)" className="w-full p-4 bg-slate-50 rounded-2xl border-none outline-none focus:ring-2 focus:ring-slate-900 font-bold" required />
              <div className="flex gap-2 pt-4">
                <Button type="button" variant="secondary" onClick={() => setShowCardModal(false)} className="flex-1">Vazgeç</Button>
                <Button type="submit" variant="primary" className="flex-1">Kaydet</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
