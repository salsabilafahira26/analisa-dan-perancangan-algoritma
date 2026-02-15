import React, { useState, useEffect } from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Pie } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend);

// --- Type Definitions ---
interface Expense {
  id: number;
  name: string;
  cost: number;
  value: number; // Represents importance/priority
  category: string;
}

interface OptimizationResult {
  optimizedExpenses: Expense[];
  totalCost: number;
  remainingBudget: number;
}

interface HistoryEntry {
  id: number;
  date: string;
  result: OptimizationResult;
}

const API_URL = 'http://localhost:3001';
const CATEGORIES = ['Pendidikan', 'Makanan', 'Transportasi', 'Hiburan', 'Kebutuhan Rumah', 'Lainnya'];

// --- Chart Data Helper ---
const getChartData = (optimizedExpenses: Expense[], theme: string) => {
  const categoryCosts = optimizedExpenses.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.cost;
    return acc;
  }, {} as { [key: string]: number });

  const legendColor = theme === 'light' ? '#6c757d' : '#adb5bd';

  return {
    labels: Object.keys(categoryCosts),
    datasets: [
      {
        label: 'Biaya',
        data: Object.values(categoryCosts),
        backgroundColor: [
          'rgba(255, 99, 132, 0.7)',
          'rgba(54, 162, 235, 0.7)',
          'rgba(255, 206, 86, 0.7)',
          'rgba(75, 192, 192, 0.7)',
          'rgba(153, 102, 255, 0.7)',
          'rgba(255, 159, 64, 0.7)',
        ],
        borderColor: theme === 'light' ? '#ffffff' : '#2a343f',
        borderWidth: 2,
      },
    ],
    options: {
        plugins: {
            legend: {
                labels: {
                    color: legendColor,
                }
            }
        }
    }
  };
};

// --- Main App Component ---
function App() {
  // --- State Initialization ---
  const [budget, setBudget] = useState<number>(() => {
    const savedBudget = localStorage.getItem('studentBudget');
    return savedBudget ? parseFloat(savedBudget) : 0;
  });
  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const savedExpenses = localStorage.getItem('studentExpenses');
    return savedExpenses ? JSON.parse(savedExpenses) : [];
  });
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    const savedHistory = localStorage.getItem('studentOptimizationHistory');
    return savedHistory ? JSON.parse(savedHistory) : [];
  });

  // Form state
  const [newItemName, setNewItemName] = useState('');
  const [newItemCost, setNewItemCost] = useState('');
  const [newItemValue, setNewItemValue] = useState(5);
  const [newItemCategory, setNewItemCategory] = useState(CATEGORIES[0]);
  
  // App logic state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [result, setResult] = useState<OptimizationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  // --- Effects ---
  useEffect(() => { localStorage.setItem('studentBudget', budget.toString()); }, [budget]);
  useEffect(() => { localStorage.setItem('studentExpenses', JSON.stringify(expenses)); }, [expenses]);
  useEffect(() => { localStorage.setItem('studentOptimizationHistory', JSON.stringify(history)); }, [history]);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    // Force re-render chart on theme change
    if (result) {
        setResult({...result});
    }
  }, [theme]);


  // --- Handlers ---
  const toggleTheme = () => setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));

  const resetForm = () => {
    setNewItemName('');
    setNewItemCost('');
    setNewItemValue(5);
    setNewItemCategory(CATEGORIES[0]);
    setEditingId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = parseFloat(newItemCost);
    if (!newItemName || isNaN(cost) || cost <= 0) {
      alert('Silakan masukkan nama, biaya, kategori dan nilai prioritas yang valid.');
      return;
    }
    const expenseData = { name: newItemName, cost, value: newItemValue, category: newItemCategory };

    if (editingId !== null) {
      setExpenses(expenses.map((item) => (item.id === editingId ? { ...item, ...expenseData } : item)));
    } else {
      setExpenses([...expenses, { id: Date.now(), ...expenseData }]);
    }
    resetForm();
  };
  
  const handleStartEdit = (itemToEdit: Expense) => {
    setEditingId(itemToEdit.id);
    setNewItemName(itemToEdit.name);
    setNewItemCost(itemToEdit.cost.toString());
    setNewItemValue(itemToEdit.value);
    setNewItemCategory(itemToEdit.category);
  };

  const handleDelete = (idToDelete: number) => {
    if (window.confirm('Apakah Anda yakin ingin menghapus item ini?')) {
      setExpenses(expenses.filter((item) => item.id !== idToDelete));
    }
  };

  const handleSaveResult = () => {
    if (!result) return;
    const newHistoryEntry: HistoryEntry = { id: Date.now(), date: new Date().toLocaleString('id-ID'), result };
    setHistory([newHistoryEntry, ...history]);
    setExpenses([]); // Clear current expenses after saving to history
    alert('Hasil optimasi berhasil disimpan ke riwayat dan daftar keinginan Anda telah dikosongkan!');
  };

  const handleDeleteHistory = (idToDelete: number) => {
    if (window.confirm('Apakah Anda yakin ingin menghapus riwayat ini?')) {
      setHistory(history.filter(entry => entry.id !== idToDelete));
    }
  }

  const handleOptimize = async () => {
    if (budget <= 0 || expenses.length === 0) {
      alert('Silakan masukkan anggaran dan setidaknya satu item pengeluaran.');
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch(`${API_URL}/optimize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ budget, expenses }),
      });
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.message || 'Gagal melakukan optimasi.');
      }
      const data: OptimizationResult = await response.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  
  const totalWishlistCost = expenses.reduce((sum, item) => sum + item.cost, 0);

  // --- JSX ---
  return (
    <div className="container mt-5 mb-5">
      <header className="text-center mb-4">
        <h1>Optimasi Anggaran Bulanan Mahasiswa</h1>
        <p className="lead">Masukkan anggaran dan daftar keinginan Anda, lalu biarkan algoritma Knapsack membantu Anda memilih!</p>
        <div className="d-flex justify-content-center align-items-center gap-2">
            <button className="btn btn-outline-dark" onClick={() => setShowHistory(!showHistory)}>
              {showHistory ? 'Sembunyikan Riwayat' : 'Lihat Riwayat Optimasi'}
            </button>
            <button className="btn btn-outline-dark" onClick={toggleTheme} style={{width: '40px'}}>
                {theme === 'light' ? '🌙' : '☀️'}
            </button>
        </div>
      </header>

      <div className="row">
        {/* --- Left Column --- */}
        <div className="col-lg-5">
          {/* --- Budget Card --- */}
          <div className="card shadow-sm mb-4">
            <div className="card-body">
              <label htmlFor="budget" className="form-label fs-5">1. Anggaran Bulanan Anda (Rp)</label>
              <input type="number" id="budget" className="form-control form-control-lg" value={budget} onChange={(e) => setBudget(parseFloat(e.target.value) || 0)} placeholder="Contoh: 1000000" />
            </div>
          </div>

          {/* --- Expense Form Card --- */}
          <div className="card shadow-sm mb-4">
             <div className="card-header">
                <h5 className="mb-0">{editingId ? '✏️ Edit Item' : '📝 2. Tambah Daftar Keinginan'}</h5>
             </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                <div className="mb-3"><label htmlFor="itemCategory" className="form-label">Kategori</label><select id="itemCategory" className="form-select" value={newItemCategory} onChange={(e) => setNewItemCategory(e.target.value)}>{CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}</select></div>
                <div className="mb-3"><label htmlFor="itemName" className="form-label">Nama Barang</label><input id="itemName" type="text" className="form-control" value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="Contoh: Buku baru"/></div>
                <div className="mb-3"><label htmlFor="itemCost" className="form-label">Biaya (Rp)</label><input id="itemCost" type="number" className="form-control" value={newItemCost} onChange={(e) => setNewItemCost(e.target.value)} placeholder="Contoh: 150000"/></div>
                <div className="mb-3"><label htmlFor="itemValue" className="form-label">Prioritas (1 = Rendah, 10 = Tinggi)</label><input type="range" className="form-range" min="1" max="10" id="itemValue" value={newItemValue} onChange={(e) => setNewItemValue(parseInt(e.target.value))}/><div className="text-center fw-bold">{newItemValue}</div></div>
                <div className="d-grid gap-2"><button type="submit" className={`btn ${editingId ? 'btn-warning' : 'btn-primary'}`}>{editingId ? 'Update Item' : 'Tambah ke Daftar'}</button>{editingId && (<button type="button" className="btn btn-secondary" onClick={resetForm}>Batal Edit</button>)}</div>
              </form>
            </div>
          </div>
          
          {/* --- Wishlist Card --- */}
          <div className="card shadow-sm">
            <div className="card-header"><h5 className="mb-0">🛒 Daftar Keinginan Saat Ini</h5></div>
            <ul className="list-group list-group-flush">
              {expenses.length === 0 && <li className="list-group-item text-muted">Belum ada barang.</li>}
              {expenses.map(item => (<li key={item.id} className="list-group-item d-flex justify-content-between align-items-center"><div>{item.name} <span className="badge bg-secondary">{item.category}</span><br/><small className="text-muted">(Prioritas: {item.value})</small><br/><span className="fw-bold">Rp{item.cost.toLocaleString('id-ID')}</span></div><div><button className="btn btn-sm btn-outline-primary me-2" onClick={() => handleStartEdit(item)}>✏️</button><button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(item.id)}>🗑️</button></div></li>))}
            </ul>
            <div className="card-footer d-flex justify-content-between align-items-center active"><strong>Total Keinginan:</strong><strong className="fs-5">Rp{totalWishlistCost.toLocaleString('id-ID')}</strong></div>
          </div>
        </div>

        {/* --- Right Column --- */}
        <div className="col-lg-7">
          <div className="sticky-top" style={{ top: '2rem' }}>
            <div className="card shadow-sm">
               <div className="card-body text-center">
                  <h5 className="mb-3">3. Jalankan Optimasi</h5>
                  <p className="text-muted">Klik tombol di bawah untuk mendapatkan rekomendasi belanja terbaik sesuai anggaran.</p>
                  <button className="btn btn-success btn-lg" onClick={handleOptimize} disabled={loading}>
                    {loading ? (
                      <><span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Menganalisis...</>
                    ) : 'Temukan Rencana Belanja Terbaik!'}
                  </button>
                  {error && <div className="alert alert-danger mt-4">{error}</div>}
               </div>
            </div>
            
            {result && (
              <div className="card shadow-sm mt-4">
                <div className="card-header text-center">
                  <h4>🎉 Hasil Optimasi Anggaran 🎉</h4>
                </div>
                <div className="card-body">
                  <div className="row">
                    <div className="col-md-7">
                      <h5 className="card-title">Barang yang Direkomendasikan:</h5>
                      <ul className="list-group list-group-flush">
                        {result.optimizedExpenses.length === 0 && <li className="list-group-item text-muted">Tidak ada barang yang bisa dibeli dengan anggaran ini.</li>}
                        {result.optimizedExpenses.map(item => (<li key={item.id} className="list-group-item d-flex justify-content-between align-items-center"><div>{item.name} <span className="badge bg-secondary">{item.category}</span><br/><small className="text-muted">(Prioritas: {item.value})</small></div><span className="fw-bold">Rp{item.cost.toLocaleString('id-ID')}</span></li>))}
                      </ul>
                    </div>
                    <div className="col-md-5 d-flex align-items-center justify-content-center">
                      {result.optimizedExpenses.length > 0 && (
                        <div style={{ maxWidth: '200px' }}>
                           <Pie data={getChartData(result.optimizedExpenses, theme)} options={getChartData(result.optimizedExpenses, theme).options} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="card-footer">
                  <div className="d-flex justify-content-between"><span><strong>Total Biaya:</strong></span> <span className="fw-bold">Rp{result.totalCost.toLocaleString('id-ID')}</span></div>
                  <div className="d-flex justify-content-between text-success mt-2"><span><strong>Sisa Anggaran:</strong></span> <span className="fw-bold">Rp{result.remainingBudget.toLocaleString('id-ID')}</span></div>
                  <hr/>
                  <div className="d-grid"><button className="btn btn-info" onClick={handleSaveResult}>Simpan Hasil ke Riwayat</button></div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* --- History Section --- */}
      {showHistory && (
        <div className="mt-5">
          <hr />
          <h2 className="text-center mb-4">Riwayat Optimasi</h2>
          {history.length > 0 ? (
            <div className="accordion" id="historyAccordion">
              {history.map((entry) => (
                <div className="accordion-item" key={entry.id}>
                  <h2 className="accordion-header" id={`heading${entry.id}`}><button className="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target={`#collapse${entry.id}`} aria-expanded="false" aria-controls={`collapse${entry.id}`}>Optimasi pada: {entry.date} - Total: Rp{entry.result.totalCost.toLocaleString('id-ID')}</button></h2>
                  <div id={`collapse${entry.id}`} className="accordion-collapse collapse" aria-labelledby={`heading${entry.id}`} data-bs-parent="#historyAccordion">
                    <div className="accordion-body">
                       <ul className="list-group mb-3">{entry.result.optimizedExpenses.map(item => (<li key={item.id} className="list-group-item d-flex justify-content-between align-items-center"><div>{item.name} <span className="badge bg-secondary">{item.category}</span> <small className="text-muted">(Prioritas: {item.value})</small></div><span className="fw-bold">Rp{item.cost.toLocaleString('id-ID')}</span></li>))}</ul>
                      <p><strong>Total Biaya: </strong>Rp{entry.result.totalCost.toLocaleString('id-ID')}</p>
                      <p className="text-success"><strong>Sisa Anggaran: </strong>Rp{entry.result.remainingBudget.toLocaleString('id-ID')}</p>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDeleteHistory(entry.id)}>Hapus Riwayat Ini</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (<p className="text-center text-muted">Belum ada riwayat yang tersimpan.</p>)}
        </div>
      )}
    </div>
  );
}

export default App;
