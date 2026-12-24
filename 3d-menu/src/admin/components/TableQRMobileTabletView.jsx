import React, { useState } from 'react';
import {
  Plus,
  Table2,
  QrCode,
  CircleCheck,
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  MoreVertical,
  Power,
  Pencil,
  Trash2,
  Copy,
  Eye,
  LoaderCircle,
  X,
  LayoutGrid,
  ShoppingBag,
  CreditCard,
  Coins,
  Megaphone
} from 'lucide-react';
import TableQrImage, { formatTable, formatTableId } from '../TableQrImage.jsx';
import './dashboardMobileTablet.css';
import './tableQrMobileTablet.css';

const PAGE_SIZES = [10, 20, 50];

export default function TableQRMobileTabletView({
  restaurant,
  stats = { total: 0, qrCount: 0, active: 0 },
  tableStatsMap = {},
  visible = [],
  totalFiltered = 0,
  loading = false,
  busy = '',
  search = '',
  status = 'all',
  page = 1,
  pageSize = 10,
  isDark = false,
  settlementDueCount = 0,
  onSearchChange,
  onStatusChange,
  onPageChange,
  onPageSizeChange,
  onCreateTable,
  onPreview,
  onDownload,
  onCopyLink,
  onEdit,
  onToggle,
  onRemove,
  onNavigateTab
}) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [menuRow, setMenuRow] = useState(null);

  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const first = totalFiltered === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, totalFiltered);

  const getRowStats = (row) =>
    tableStatsMap[row.id] ||
    tableStatsMap[String(row.tableNo)] ||
    tableStatsMap[formatTable(row.tableNo)] ||
    tableStatsMap[formatTableId(row.tableNo)] ||
    { todayOrders: 0, totalOrders: 0 };

  const bottomNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'orders', label: 'Order Manage', icon: ShoppingBag },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    {
      id: 'settlement',
      label: 'Settlement',
      icon: Coins,
      badge: settlementDueCount > 0 ? settlementDueCount : null
    },
    { id: 'digital-ads', label: 'Digital Ads', icon: Megaphone }
  ];

  return (
    <div className={`pm-tqr-mt ${isDark ? '' : 'pm-tqr-mt--light'}`}>
      {/* Hero Banner */}
      <section className="pm-tqr-hero">
        <div className="pm-tqr-stand" aria-hidden="true">
          <img src="/assets/table-stand-reference.png" alt="" />
        </div>
        <h2>Create &amp; Manage Table QR Codes</h2>
        <button
          type="button"
          className="pm-tqr-primary"
          onClick={onCreateTable}
          disabled={!!busy || loading}
        >
          {busy === 'create' ? <LoaderCircle className="animate-spin" size={18} /> : <Plus size={18} />}
          <span>Create Table QR</span>
        </button>
      </section>

      {/* 3-Column Stats */}
      <section className="pm-tqr-stats" aria-label="Table totals">
        <div className="pm-tqr-stat">
          <i><Table2 size={22} /></i>
          <div>
            <b>Total Tables</b>
            <strong>{stats.total}</strong>
          </div>
        </div>
        <div className="pm-tqr-stat">
          <i><QrCode size={22} /></i>
          <div>
            <b>Total QR Codes</b>
            <strong>{stats.qrCount}</strong>
          </div>
        </div>
        <div className="pm-tqr-stat">
          <i><CircleCheck size={22} /></i>
          <div>
            <b>Total Active QR</b>
            <strong>{stats.active}</strong>
          </div>
        </div>
      </section>

      {/* Tools Row */}
      <div className="pm-tqr-tools">
        <label className="pm-tqr-search">
          <Search size={19} />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
            placeholder="Search by table ID or number"
            aria-label="Search by table ID or number"
          />
        </label>

        <button
          type="button"
          className={`pm-tqr-filter-btn ${status !== 'all' ? 'is-active' : ''}`}
          onClick={() => setFilterOpen(true)}
          aria-label="Filter by status"
        >
          <SlidersHorizontal size={19} />
        </button>

        <div className="pm-tqr-status-select-wrap">
          <select
            className="pm-tqr-status-select"
            value={status}
            onChange={(e) => onStatusChange && onStatusChange(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <ChevronDown size={16} className="pm-tqr-select-arrow" />
        </div>
      </div>

      {/* Tables Content */}
      {loading ? (
        <div className="pm-tqr-empty">
          <LoaderCircle className="animate-spin" size={26} style={{ margin: '0 auto 8px' }} />
          <p style={{ margin: 0 }}>Loading tables…</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="pm-tqr-empty">
          <Search size={24} style={{ margin: '0 auto', opacity: 0.5 }} />
          <p>No tables match your filters.</p>
          {(search || status !== 'all') && (
            <button
              type="button"
              className="pm-tqr-outline"
              onClick={() => {
                onSearchChange && onSearchChange('');
                onStatusChange && onStatusChange('all');
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile & Portrait Tablet Card List */}
          <section className="pm-tqr-cards" aria-label="Restaurant tables">
            {visible.map((row) => {
              const s = getRowStats(row);
              return (
                <article key={row.id} className="pm-tqr-record">
                  <button
                    type="button"
                    className="pm-tqr-thumb"
                    onClick={() => onPreview && onPreview(row)}
                    aria-label={`Preview QR for ${formatTable(row.tableNo)}`}
                  >
                    <TableQrImage restaurant={restaurant} table={row} size={52} />
                  </button>

                  <div className="pm-tqr-identity">
                    <div className="pm-tqr-identity-row">
                      <h3>{formatTable(row.tableNo)}</h3>
                      <span className={`pm-tqr-badge ${row.active ? '' : 'is-off'}`}>
                        {row.active ? <CircleCheck size={13} /> : <Power size={12} />}
                        <span>{row.active ? 'Active' : 'Inactive'}</span>
                      </span>
                    </div>
                    <div className="pm-tqr-meta">
                      <span className="pm-tqr-meta-line">{formatTableId(row.tableNo)}</span>
                      <span className="pm-tqr-meta-line">
                        Today {s.todayOrders ?? 0} &middot; Total {s.totalOrders ?? 0}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="pm-tqr-primary pm-tqr-dl-btn"
                    onClick={() => onDownload && onDownload(row)}
                    disabled={!!busy}
                    aria-label={`Download QR for ${formatTable(row.tableNo)}`}
                    title="Download PNG"
                  >
                    <Download size={18} />
                  </button>

                  <button
                    type="button"
                    className="pm-tqr-more-btn"
                    onClick={() => setMenuRow(row)}
                    aria-label={`More actions for ${formatTable(row.tableNo)}`}
                  >
                    <MoreVertical size={19} />
                  </button>
                </article>
              );
            })}
          </section>

          {/* Landscape Tablet Table */}
          <div className="pm-tqr-sheet">
            <table>
              <thead>
                <tr>
                  <th>Table ID</th>
                  <th>Table No.</th>
                  <th>QR Code</th>
                  <th>Status</th>
                  <th>Orders</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const s = getRowStats(row);
                  return (
                    <tr key={row.id}>
                      <td><b>{formatTableId(row.tableNo)}</b></td>
                      <td><b>{formatTable(row.tableNo)}</b></td>
                      <td>
                        <button
                          type="button"
                          className="pm-tqr-thumb"
                          onClick={() => onPreview && onPreview(row)}
                          aria-label={`Preview QR for ${formatTable(row.tableNo)}`}
                        >
                          <TableQrImage restaurant={restaurant} table={row} size={44} />
                        </button>
                      </td>
                      <td>
                        <span className={`pm-tqr-badge ${row.active ? '' : 'is-off'}`}>
                          {row.active ? <CircleCheck size={13} /> : <Power size={12} />}
                          <span>{row.active ? 'Active' : 'Inactive'}</span>
                        </span>
                      </td>
                      <td>
                        <b>{s.totalOrders}</b>
                        <div style={{ fontSize: 11 }}>{s.todayOrders} today</div>
                      </td>
                      <td>
                        <div className="pm-tqr-sheet-actions">
                          <button
                            type="button"
                            onClick={() => onEdit && onEdit(row)}
                            disabled={!!busy}
                            title="Edit table number"
                          >
                            <Pencil size={14} /> Edit
                          </button>
                          <button
                            type="button"
                            className="pm-tqr-primary"
                            style={{ border: 0 }}
                            onClick={() => onDownload && onDownload(row)}
                            disabled={!!busy}
                            title="Download QR"
                          >
                            <Download size={14} /> QR
                          </button>
                          <button
                            type="button"
                            className={row.active ? 'is-danger' : 'is-positive'}
                            onClick={() => onToggle && onToggle(row)}
                            disabled={!!busy}
                          >
                            <Power size={14} /> {row.active ? 'Off' : 'On'}
                          </button>
                          <button
                            type="button"
                            className="is-danger"
                            onClick={() => onRemove && onRemove(row)}
                            disabled={!!busy}
                            aria-label={`Delete ${formatTable(row.tableNo)}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="pm-tqr-pages">
            <span>
              Showing <strong>{first}–{last}</strong> of <strong>{totalFiltered}</strong>
            </span>
            <div className="pm-tqr-pages-right">
              <div className="pm-tqr-pages-size">
                <select
                  value={pageSize}
                  onChange={(e) => onPageSizeChange && onPageSizeChange(Number(e.target.value))}
                  aria-label="Rows per page"
                >
                  {PAGE_SIZES.map((n) => (
                    <option key={n} value={n}>{n} / pg</option>
                  ))}
                </select>
                <ChevronDown size={13} />
              </div>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange && onPageChange(Math.max(1, page - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft size={16} />
              </button>
              <strong className="pm-tqr-page-num">{page} / {totalPages}</strong>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange && onPageChange(Math.min(totalPages, page + 1))}
                aria-label="Next page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Mobile Status Filter Sheet */}
      {filterOpen && (
        <div
          className="pm-tqr-backdrop"
          onClick={() => setFilterOpen(false)}
        >
          <div
            className="pm-tqr-sheet-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Filter tables by status"
          >
            <div className="pm-tqr-sheet-head">
              <h3>Filter by Status</h3>
              <button
                type="button"
                className="pm-tqr-sheet-close"
                onClick={() => setFilterOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="pm-tqr-menu-list">
              {[
                { value: 'all', label: 'All Statuses' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' }
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={status === opt.value ? 'is-active' : ''}
                  onClick={() => {
                    onStatusChange && onStatusChange(opt.value);
                    setFilterOpen(false);
                  }}
                >
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Row Action Menu Bottom Sheet */}
      {menuRow && (
        <div
          className="pm-tqr-backdrop"
          onClick={() => setMenuRow(null)}
        >
          <div
            className="pm-tqr-sheet-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={`Actions for ${formatTable(menuRow.tableNo)}`}
          >
            <div className="pm-tqr-sheet-head">
              <div>
                <h3>{formatTable(menuRow.tableNo)}</h3>
                <div style={{ fontSize: 12.5, color: 'var(--dim)', marginTop: 2 }}>
                  {formatTableId(menuRow.tableNo)} · {menuRow.active ? 'Active' : 'Inactive'}
                </div>
              </div>
              <button
                type="button"
                className="pm-tqr-sheet-close"
                onClick={() => setMenuRow(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="pm-tqr-menu-list">
              <button
                type="button"
                onClick={() => {
                  const target = menuRow;
                  setMenuRow(null);
                  onPreview && onPreview(target);
                }}
              >
                <Eye size={18} />
                <span>Preview QR</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = menuRow;
                  setMenuRow(null);
                  onCopyLink && onCopyLink(target);
                }}
              >
                <Copy size={18} />
                <span>Copy Menu Link</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = menuRow;
                  setMenuRow(null);
                  onDownload && onDownload(target);
                }}
              >
                <Download size={18} />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = menuRow;
                  setMenuRow(null);
                  onEdit && onEdit(target);
                }}
              >
                <Pencil size={18} />
                <span>Edit Table Number</span>
              </button>
              <button
                type="button"
                className={menuRow.active ? 'is-danger' : 'is-positive'}
                onClick={() => {
                  const target = menuRow;
                  setMenuRow(null);
                  onToggle && onToggle(target);
                }}
              >
                <Power size={18} />
                <span>{menuRow.active ? 'Deactivate Table' : 'Activate Table'}</span>
              </button>
              <button
                type="button"
                className="is-danger"
                onClick={() => {
                  const target = menuRow;
                  setMenuRow(null);
                  onRemove && onRemove(target);
                }}
              >
                <Trash2 size={18} />
                <span>Delete Table</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fixed 5-Tab Bottom Navigation Bar — Identical to Dashboard */}
      <nav className="pm-dash-bottom-nav" aria-label="Quick access">
        <div>
          {bottomNavItems.map((item) => {
            const IconComp = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className="pm-dash-nav-btn"
                onClick={() => onNavigateTab && onNavigateTab(item.id)}
              >
                <span className="pm-dash-nav-icon">
                  <IconComp size={22} />
                  {item.badge ? <i className="pm-dash-nav-badge">{item.badge}</i> : null}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
