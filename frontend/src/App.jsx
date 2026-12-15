import { useMemo, useState } from 'react'
import './App.css'

const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 2,
})

function todayAsInputValue() {
  const today = new Date()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${today.getFullYear()}-${month}-${day}`
}

function formatDate(value) {
  if (!value) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${value}T00:00:00`))
}

function formatError(payload, status) {
  if (typeof payload === 'string') return payload
  if (payload && typeof payload === 'object') {
    return Object.entries(payload)
      .map(([field, messages]) => {
        const message = Array.isArray(messages) ? messages.join(' ') : messages
        return field === 'detail' ? message : `${field}: ${message}`
      })
      .join(' ')
  }
  return `Request gagal (${status}).`
}

function basicAuthHeader(username, password) {
  const credentials = new TextEncoder().encode(`${username}:${password}`)
  const binaryCredentials = Array.from(
    credentials,
    (byte) => String.fromCharCode(byte),
  ).join('')
  return `Basic ${window.btoa(binaryCredentials)}`
}

async function apiRequest(path, authHeader, options = {}) {
  const headers = new Headers(options.headers)
  if (authHeader) headers.set('Authorization', authHeader)
  if (options.body) headers.set('Content-Type', 'application/json')

  const response = await fetch(path, { ...options, headers })
  if (response.status === 204) return null

  const responseText = await response.text()
  let payload = null
  if (responseText) {
    try {
      payload = JSON.parse(responseText)
    } catch {
      payload = responseText
    }
  }

  if (!response.ok) {
    throw new Error(formatError(payload, response.status))
  }
  return payload
}

function Icon({ name, size = 18 }) {
  const paths = {
    plus: 'M12 5v14M5 12h14',
    calendar: 'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z',
    edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z',
    trash: 'M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6',
    logout: 'M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7',
    close: 'M18 6 6 18M6 6l12 12',
    arrowUp: 'M7 17 17 7M7 7h10v10',
    arrowDown: 'M7 7l10 10M17 7v10H7',
  }

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}

function TransactionForm({
  transaction,
  categories,
  error,
  onSave,
  onClose,
  saving,
}) {
  const [form, setForm] = useState(() => ({
    title: transaction?.title ?? '',
    transaction_type: transaction?.transaction_type ?? 'EX',
    category: transaction ? String(transaction.category) : '',
    amount: transaction?.amount ?? '',
    quantity: transaction?.quantity ?? 1,
    transaction_date: transaction?.transaction_date ?? todayAsInputValue(),
    description: transaction?.description ?? '',
  }))

  const matchingCategories = categories.filter(
    (category) => category.category_type === form.transaction_type,
  )

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function updateAmount(event) {
    const normalized = event.target.value.replace(',', '.')
    if (normalized === '' || /^\d*(\.\d{0,2})?$/.test(normalized)) {
      event.target.setCustomValidity('')
      setForm((current) => ({ ...current, amount: normalized }))
    }
  }

  function updateType(event) {
    const transactionType = event.target.value
    setForm((current) => ({
      ...current,
      transaction_type: transactionType,
      category: categories.some(
        (category) =>
          String(category.id) === current.category &&
          category.category_type === transactionType,
      )
        ? current.category
        : '',
    }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    const rawAmount = String(form.amount).trim().replace(',', '.')
    const normalizedAmount = rawAmount.startsWith('.')
      ? `0${rawAmount}`
      : rawAmount
    const numericAmount = Number(normalizedAmount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      const amountInput = event.currentTarget.elements.namedItem('amount')
      amountInput?.setCustomValidity('Total transaksi harus lebih dari 0.')
      amountInput?.reportValidity()
      return
    }

    onSave({
      ...form,
      category: Number(form.category),
      amount: normalizedAmount,
      quantity: Number(form.quantity),
    })
  }

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <section
        aria-labelledby="transaction-dialog-title"
        aria-modal="true"
        className="dialog"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">{transaction ? 'PERBARUI DATA' : 'TRANSAKSI BARU'}</p>
            <h2 id="transaction-dialog-title">
              {transaction ? 'Edit transaksi' : 'Tambah transaksi'}
            </h2>
          </div>
          <button
            aria-label="Tutup"
            className="icon-button"
            onClick={onClose}
            type="button"
          >
            <Icon name="close" />
          </button>
        </div>

        <form className="transaction-form" onSubmit={handleSubmit}>
          <label>
            Jenis transaksi
            <select
              name="transaction_type"
              onChange={updateType}
              value={form.transaction_type}
            >
              <option value="EX">Pengeluaran</option>
              <option value="IN">Pemasukan</option>
            </select>
          </label>

          <label>
            Kategori
            <select
              name="category"
              onChange={updateField}
              required
              value={form.category}
            >
              <option value="">Pilih kategori</option>
              {matchingCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Nama transaksi
            <input
              autoFocus
              maxLength="200"
              name="title"
              onChange={updateField}
              placeholder="Contoh: Belanja bulanan"
              required
              value={form.title}
            />
          </label>

          <div className="form-row">
            <label>
              Jumlah barang
              <input
                min="1"
                name="quantity"
                onChange={updateField}
                onWheel={(event) => event.currentTarget.blur()}
                required
                step="1"
                type="number"
                value={form.quantity}
              />
            </label>
            <label>
              Total transaksi (Rp)
              <input
                autoComplete="off"
                inputMode="decimal"
                name="amount"
                onChange={updateAmount}
                placeholder="0"
                required
                type="text"
                value={form.amount}
              />
            </label>
          </div>

          <label>
            Tanggal
            <input
              name="transaction_date"
              onChange={updateField}
              required
              type="date"
              value={form.transaction_date}
            />
          </label>

          <label>
            Catatan <span className="optional-label">Opsional</span>
            <textarea
              maxLength="5000"
              name="description"
              onChange={updateField}
              placeholder="Tambahkan keterangan jika perlu"
              rows="3"
              value={form.description}
            />
          </label>

          {matchingCategories.length === 0 && (
            <p className="form-hint">
              Belum ada kategori untuk jenis ini. Buat kategori di Django Admin
              terlebih dahulu.
            </p>
          )}
          {error && <p className="alert alert-error">{error}</p>}

          <div className="dialog-actions">
            <button className="button button-secondary" onClick={onClose} type="button">
              Batal
            </button>
            <button
              className="button button-primary"
              disabled={saving || matchingCategories.length === 0}
              type="submit"
            >
              {saving ? 'Menyimpan...' : 'Simpan transaksi'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function App() {
  const [authMode, setAuthMode] = useState('login')
  const [loginUsername, setLoginUsername] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [registration, setRegistration] = useState({
    username: '',
    email: '',
    password: '',
    password_confirm: '',
  })
  const [authHeader, setAuthHeader] = useState('')
  const [username, setUsername] = useState('')
  const [categories, setCategories] = useState([])
  const [transactions, setTransactions] = useState([])
  const [dateRange, setDateRange] = useState({ dateFrom: '', dateTo: '' })
  const [loginError, setLoginError] = useState('')
  const [registrationError, setRegistrationError] = useState('')
  const [registrationSuccess, setRegistrationSuccess] = useState('')
  const [error, setError] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [registrationBusy, setRegistrationBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState(null)

  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  )
  const totals = useMemo(() => {
    const sums = transactions.reduce(
      (result, transaction) => {
        const cents = Math.round(Number(transaction.amount) * 100)
        if (transaction.transaction_type === 'IN') result.incomeCents += cents
        else result.expensesCents += cents
        return result
      },
      { incomeCents: 0, expensesCents: 0 },
    )
    return {
      income: sums.incomeCents / 100,
      expenses: sums.expensesCents / 100,
      balance: (sums.incomeCents - sums.expensesCents) / 100,
    }
  }, [transactions])

  async function loadTransactions(auth, filters = dateRange) {
    setLoading(true)
    setError('')
    const query = new URLSearchParams()
    if (filters.dateFrom) query.set('date_from', filters.dateFrom)
    if (filters.dateTo) query.set('date_to', filters.dateTo)
    const suffix = query.size ? `?${query.toString()}` : ''

    try {
      const data = await apiRequest(`/api/transactions/${suffix}`, auth)
      setTransactions(data)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleLogin(event) {
    event.preventDefault()
    setLoginBusy(true)
    setLoginError('')

    try {
      const auth = basicAuthHeader(loginUsername.trim(), loginPassword)
      const loadedCategories = await apiRequest('/api/categories/', auth)
      const loadedTransactions = await apiRequest('/api/transactions/', auth)
      setAuthHeader(auth)
      setUsername(loginUsername.trim())
      setLoginPassword('')
      setCategories(loadedCategories)
      setTransactions(loadedTransactions)
    } catch (requestError) {
      setLoginError(requestError.message)
    } finally {
      setLoginBusy(false)
    }
  }

  async function handleRegistration(event) {
    event.preventDefault()
    setRegistrationBusy(true)
    setRegistrationError('')
    setRegistrationSuccess('')

    try {
      await apiRequest('/api/accounts/register/', '', {
        method: 'POST',
        body: JSON.stringify(registration),
      })
      setLoginUsername(registration.username)
      setLoginPassword('')
      setRegistration({
        username: '',
        email: '',
        password: '',
        password_confirm: '',
      })
      setAuthMode('login')
      setRegistrationSuccess('Akun berhasil dibuat. Silakan masuk.')
    } catch (requestError) {
      setRegistrationError(requestError.message)
    } finally {
      setRegistrationBusy(false)
    }
  }

  function toggleAuthMode() {
    setAuthMode((current) => (current === 'login' ? 'register' : 'login'))
    setLoginError('')
    setRegistrationError('')
    setRegistrationSuccess('')
  }

  async function handleFilter(event) {
    event.preventDefault()
    await loadTransactions(authHeader, dateRange)
  }

  async function handleSave(formData) {
    setSaving(true)
    setDialogError('')
    const isEditing = Boolean(editingTransaction)
    const path = isEditing
      ? `/api/transactions/${editingTransaction.id}/`
      : '/api/transactions/'

    try {
      await apiRequest(path, authHeader, {
        method: isEditing ? 'PATCH' : 'POST',
        body: JSON.stringify(formData),
      })
      setDialogOpen(false)
      setEditingTransaction(null)
      await loadTransactions(authHeader)
    } catch (requestError) {
      setDialogError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(transaction) {
    const confirmed = window.confirm(
      `Hapus transaksi "${transaction.title}"?`,
    )
    if (!confirmed) return

    setError('')
    try {
      await apiRequest(`/api/transactions/${transaction.id}/`, authHeader, {
        method: 'DELETE',
      })
      await loadTransactions(authHeader)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  function handleLogout() {
    setAuthHeader('')
    setUsername('')
    setLoginUsername('')
    setCategories([])
    setTransactions([])
    setDateRange({ dateFrom: '', dateTo: '' })
    setError('')
    setLoginPassword('')
  }

  if (!authHeader) {
    const isRegistering = authMode === 'register'

    return (
      <main className="login-screen">
        <div className="login-decoration login-decoration-one" />
        <div className="login-decoration login-decoration-two" />
        <section className="login-card">
          <div className="brand-lockup">
            <span className="brand-mark">N</span>
            <span>notemoney</span>
          </div>
          <p className="eyebrow">
            {isRegistering ? 'MULAI MENGELOLA KEUANGAN' : 'CATATAN KEUANGAN PRIBADI'}
          </p>
          <h1>{isRegistering ? 'Buat akunmu.' : 'Uangmu, lebih teratur.'}</h1>
          <p className="login-copy">
            {isRegistering
              ? 'Daftar sebagai pengguna biasa. Akun admin hanya dibuat oleh pengelola.'
              : 'Masuk menggunakan akun Notemoney untuk mengelola transaksi kamu.'}
          </p>
          <form
            className="login-form"
            onSubmit={isRegistering ? handleRegistration : handleLogin}
          >
            {registrationSuccess && !isRegistering && (
              <p className="alert alert-success">{registrationSuccess}</p>
            )}
            <label>
              Username
              <input
                autoComplete="username"
                onChange={(event) => {
                  if (isRegistering) {
                    setRegistration((current) => ({
                      ...current,
                      username: event.target.value,
                    }))
                  } else {
                    setLoginUsername(event.target.value)
                  }
                }}
                required
                value={isRegistering ? registration.username : loginUsername}
              />
            </label>
            {isRegistering && (
              <label>
                Email
                <input
                  autoComplete="email"
                  onChange={(event) =>
                    setRegistration((current) => ({
                      ...current,
                      email: event.target.value,
                    }))
                  }
                  required
                  type="email"
                  value={registration.email}
                />
              </label>
            )}
            <label>
              Password
              <input
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
                minLength={isRegistering ? 8 : undefined}
                onChange={(event) => {
                  if (isRegistering) {
                    setRegistration((current) => ({
                      ...current,
                      password: event.target.value,
                    }))
                  } else {
                    setLoginPassword(event.target.value)
                  }
                }}
                required
                type="password"
                value={isRegistering ? registration.password : loginPassword}
              />
            </label>
            {isRegistering && (
              <label>
                Konfirmasi password
                <input
                  autoComplete="new-password"
                  minLength={8}
                  onChange={(event) =>
                    setRegistration((current) => ({
                      ...current,
                      password_confirm: event.target.value,
                    }))
                  }
                  required
                  type="password"
                  value={registration.password_confirm}
                />
              </label>
            )}
            {loginError && !isRegistering && (
              <p className="alert alert-error">{loginError}</p>
            )}
            {registrationError && isRegistering && (
              <p className="alert alert-error" role="alert">
                {registrationError}
              </p>
            )}
            <button
              className="button button-primary login-button"
              disabled={loginBusy || registrationBusy}
              type="submit"
            >
              {isRegistering
                ? registrationBusy
                  ? 'Membuat akun...'
                  : 'Daftar'
                : loginBusy
                  ? 'Memeriksa akun...'
                  : 'Masuk'}
            </button>
          </form>
          <button className="auth-toggle" onClick={toggleAuthMode} type="button">
            {isRegistering ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}
          </button>
          <p className="login-footnote">
            Untuk penggunaan lokal. Gunakan HTTPS sebelum aplikasi dipublikasikan.
          </p>
        </section>
      </main>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a aria-label="Notemoney beranda" className="brand-lockup" href="/">
          <span className="brand-mark">N</span>
          <span>notemoney</span>
        </a>
        <p className="nav-caption">MENU</p>
        <nav className="main-nav">
          <a className="nav-link nav-link-active" href="#transactions">
            <span className="nav-indicator" />
            <span className="nav-icon">▦</span>
            Transaksi
          </a>
        </nav>
        <div className="sidebar-note">
          <span className="note-icon">✳</span>
          <strong>Langkah kecil,</strong>
          <span>keuangan lebih terkendali.</span>
        </div>
        <div className="sidebar-profile">
          <span className="avatar">{username.charAt(0).toUpperCase()}</span>
          <span className="profile-name">{username}</span>
          <button
            aria-label="Keluar"
            className="icon-button logout-button"
            onClick={handleLogout}
            title="Keluar"
            type="button"
          >
            <Icon name="logout" />
          </button>
        </div>
      </aside>

      <main className="main-area" id="transactions">
        <header className="topbar">
          <span className="topbar-label">Ruang keuanganmu</span>
          <div className="topbar-user">
            <span className="status-dot" />
            <span>{username}</span>
          </div>
        </header>

        <section className="page-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">RINGKASAN KEUANGAN</p>
              <h1>Transaksi</h1>
              <p className="page-description">
                Pantau pemasukan dan pengeluaranmu dalam satu tempat.
              </p>
            </div>
            <button
              className="button button-primary add-button"
              onClick={() => {
                setEditingTransaction(null)
                setDialogError('')
                setDialogOpen(true)
              }}
              type="button"
            >
              <Icon name="plus" />
              Tambah transaksi
            </button>
          </div>

          <section aria-label="Ringkasan transaksi" className="summary-grid">
            <article className="summary-card">
              <div className="summary-card-heading">
                <span className="summary-icon income-icon">
                  <Icon name="arrowDown" />
                </span>
                <span className="summary-label">Total pemasukan</span>
              </div>
              <strong className="summary-value">{currency.format(totals.income)}</strong>
              <span className="summary-detail">Berdasarkan transaksi yang tampil</span>
            </article>
            <article className="summary-card">
              <div className="summary-card-heading">
                <span className="summary-icon expense-icon">
                  <Icon name="arrowUp" />
                </span>
                <span className="summary-label">Total pengeluaran</span>
              </div>
              <strong className="summary-value">{currency.format(totals.expenses)}</strong>
              <span className="summary-detail">Berdasarkan transaksi yang tampil</span>
            </article>
            <article className="summary-card balance-card">
              <div className="summary-card-heading">
                <span className="summary-icon balance-icon">↗</span>
                <span className="summary-label">Selisih</span>
              </div>
              <strong className="summary-value">
                {currency.format(totals.balance)}
              </strong>
              <span className="summary-detail">Pemasukan dikurangi pengeluaran</span>
            </article>
          </section>

          <section aria-label="Filter transaksi" className="filter-card">
            <div className="filter-title">
              <span className="filter-icon">
                <Icon name="calendar" />
              </span>
              <div>
                <strong>Filter tanggal</strong>
                <span>Pilih rentang tanggal transaksi</span>
              </div>
            </div>
            <form className="filter-form" onSubmit={handleFilter}>
              <label>
                Dari tanggal
                <input
                  onChange={(event) =>
                    setDateRange((current) => ({
                      ...current,
                      dateFrom: event.target.value,
                    }))
                  }
                  type="date"
                  value={dateRange.dateFrom}
                />
              </label>
              <label>
                Sampai tanggal
                <input
                  onChange={(event) =>
                    setDateRange((current) => ({
                      ...current,
                      dateTo: event.target.value,
                    }))
                  }
                  type="date"
                  value={dateRange.dateTo}
                />
              </label>
              <div className="filter-actions">
                <button className="button button-primary filter-button" type="submit">
                  Terapkan filter
                </button>
                <button
                  className="button button-text"
                  onClick={() => {
                    const emptyRange = { dateFrom: '', dateTo: '' }
                    setDateRange(emptyRange)
                    loadTransactions(authHeader, emptyRange)
                  }}
                  type="button"
                >
                  Reset
                </button>
              </div>
            </form>
          </section>

          {error && (
            <div className="alert alert-error page-alert" role="alert">
              {error}
            </div>
          )}

          <section aria-label="Daftar transaksi" className="transactions-card">
            <div className="table-heading">
              <div>
                <h2>Semua transaksi</h2>
                <p>{transactions.length} transaksi ditampilkan</p>
              </div>
              <a
                className="admin-link"
                href="http://127.0.0.1:8000/admin/"
                rel="noreferrer"
                target="_blank"
              >
                Kelola kategori
              </a>
            </div>

            {categories.length === 0 && (
              <div className="empty-category-note">
                Belum ada kategori. Tambahkan kategori melalui Django Admin sebelum
                membuat transaksi.
              </div>
            )}

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Nama transaksi</th>
                    <th>Kategori</th>
                    <th>Jumlah barang</th>
                    <th>Tanggal</th>
                    <th>Jenis</th>
                    <th className="amount-heading">Jumlah</th>
                    <th aria-label="Aksi" />
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr key={transaction.id}>
                      <td>
                        <div className="transaction-title">{transaction.title}</div>
                        {transaction.description && (
                          <div className="transaction-description">
                            {transaction.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="category-cell">
                          <span className="category-dot" />
                          {categoryNames.get(transaction.category) ??
                            `Kategori #${transaction.category}`}
                        </span>
                      </td>
                      <td>{transaction.quantity}</td>
                      <td className="date-cell">
                        {formatDate(transaction.transaction_date)}
                      </td>
                      <td>
                        <span
                          className={`type-badge ${
                            transaction.transaction_type === 'IN'
                              ? 'type-income'
                              : 'type-expense'
                          }`}
                        >
                          {transaction.transaction_type === 'IN'
                            ? 'Pemasukan'
                            : 'Pengeluaran'}
                        </span>
                      </td>
                      <td
                        className={`amount-cell ${
                          transaction.transaction_type === 'IN'
                            ? 'amount-income'
                            : 'amount-expense'
                        }`}
                      >
                        {transaction.transaction_type === 'IN' ? '+' : '-'}
                        {currency.format(Number(transaction.amount))}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            aria-label={`Edit ${transaction.title}`}
                            className="icon-button"
                            onClick={() => {
                              setEditingTransaction(transaction)
                              setDialogError('')
                              setDialogOpen(true)
                            }}
                            title="Edit"
                            type="button"
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            aria-label={`Hapus ${transaction.title}`}
                            className="icon-button delete-button"
                            onClick={() => handleDelete(transaction)}
                            title="Hapus"
                            type="button"
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!loading && transactions.length === 0 && (
                <div className="empty-state">
                  <span className="empty-icon">
                    <Icon name="calendar" size={22} />
                  </span>
                  <strong>Belum ada transaksi</strong>
                  <span>Coba ubah filter tanggal atau tambahkan transaksi baru.</span>
                </div>
              )}
              {loading && <div className="loading-state">Memuat transaksi...</div>}
            </div>
          </section>
          <p className="footer-note">Data transaksi hanya terlihat oleh akunmu.</p>
        </section>
      </main>

      {dialogOpen && (
        <TransactionForm
          categories={categories}
          error={dialogError}
          key={editingTransaction?.id ?? 'new'}
          onClose={() => {
            setDialogOpen(false)
            setEditingTransaction(null)
            setDialogError('')
          }}
          onSave={handleSave}
          saving={saving}
          transaction={editingTransaction}
        />
      )}
    </div>
  )
}

export default App
