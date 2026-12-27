import ExcelJS from 'exceljs';
import type {
  DbBillItem,
  DbCashFund,
  DbPayment,
  DbTransaction,
} from '../types/database';
import { formatDateID } from './formatters';

interface FinanceExportPayload {
  periodName: string;
  funds: DbCashFund[];
  transactions: DbTransaction[];
  billItems: DbBillItem[];
  payments: DbPayment[];
}

const CURRENCY_FMT = '"Rp"#,##0';

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF102C3A' },
  };
  row.alignment = { vertical: 'middle', horizontal: 'left' };
  row.height = 24;
}

function autoFitColumns(sheet: ExcelJS.Worksheet) {
  sheet.columns.forEach((col) => {
    let maxLen = 14;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const len = String(cell.value ?? '').length;
      if (len + 4 > maxLen) maxLen = Math.min(len + 4, 48);
    });
    col.width = maxLen;
  });
}

export async function exportFinanceWorkbook(payload: FinanceExportPayload) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'HIMAMIA Portal';
  wb.created = new Date();

  const activeTx = payload.transactions.filter((t) => !t.archived_at);
  const incomes = activeTx.filter((t) => t.transaction_type === 'income');
  const expenses = activeTx.filter((t) => t.transaction_type === 'expense');

  const totalIncome = incomes.reduce((acc, t) => acc + Number(t.amount), 0);
  const totalExpense = expenses.reduce((acc, t) => acc + Number(t.amount), 0);
  const totalBalance = totalIncome - totalExpense;

  // 1. Sheet Ringkasan
  const wsSummary = wb.addWorksheet('Ringkasan');
  wsSummary.addRow(['LAPORAN KEUANGAN HIMAMIA UMC', `Periode ${payload.periodName}`]).font = {
    bold: true,
    size: 13,
  };
  wsSummary.addRow([]);
  styleHeaderRow(wsSummary.addRow(['Komponen', 'Nominal']));
  const rIn = wsSummary.addRow(['Total Pemasukan Organisasi (non-transfer)', totalIncome]);
  const rOut = wsSummary.addRow(['Total Pengeluaran Organisasi (non-transfer)', totalExpense]);
  const rBal = wsSummary.addRow(['Saldo Bersih Keseluruhan', totalBalance]);
  [rIn, rOut, rBal].forEach((r) => {
    r.getCell(2).numFmt = CURRENCY_FMT;
  });
  rBal.font = { bold: true };
  autoFitColumns(wsSummary);

  // 2. Sheet Tagihan
  const wsBills = wb.addWorksheet('Tagihan');
  styleHeaderRow(
    wsBills.addRow(['Judul Tagihan', 'Kas', 'Nama Pengurus', 'NIM', 'Nominal Tagihan', 'Sudah Dibayar', 'Sisa', 'Status', 'Tenggat'])
  );
  payload.billItems.forEach((bi) => {
    const due = Number(bi.amount_due);
    const paid = Number(bi.amount_paid);
    const row = wsBills.addRow([
      bi.bill?.title ?? '—',
      bi.bill?.fund?.name ?? '—',
      bi.profile?.full_name ?? '—',
      bi.profile?.nim ?? '—',
      due,
      paid,
      Math.max(0, due - paid),
      bi.payment_status === 'paid'
        ? 'Lunas'
        : bi.payment_status === 'partial'
        ? 'Dibayar Sebagian'
        : 'Belum Dibayar',
      formatDateID(bi.due_date ?? bi.bill?.due_date),
    ]);
    row.getCell(5).numFmt = CURRENCY_FMT;
    row.getCell(6).numFmt = CURRENCY_FMT;
    row.getCell(7).numFmt = CURRENCY_FMT;
  });
  if (payload.billItems.length > 0) {
    const last = payload.billItems.length + 1;
    const tot = wsBills.addRow([
      'TOTAL',
      '',
      '',
      '',
      { formula: `SUM(E2:E${last})` },
      { formula: `SUM(F2:F${last})` },
      { formula: `SUM(G2:G${last})` },
      '',
      '',
    ]);
    tot.font = { bold: true };
    [5, 6, 7].forEach((c) => (tot.getCell(c).numFmt = CURRENCY_FMT));
  }
  autoFitColumns(wsBills);

  // 3. Sheet Pembayaran
  const wsPay = wb.addWorksheet('Pembayaran');
  const itemMap = new Map(payload.billItems.map((bi) => [bi.id, bi]));
  styleHeaderRow(
    wsPay.addRow(['Tanggal', 'Judul Tagihan', 'Pengurus', 'Metode', 'Nominal', 'Catatan'])
  );
  payload.payments.forEach((p) => {
    const item = itemMap.get(p.bill_item_id);
    const row = wsPay.addRow([
      formatDateID(p.payment_date),
      item?.bill?.title ?? '—',
      item?.profile?.full_name ?? '—',
      p.method,
      Number(p.amount),
      p.note ?? '—',
    ]);
    row.getCell(5).numFmt = CURRENCY_FMT;
  });
  if (payload.payments.length > 0) {
    const last = payload.payments.length + 1;
    const tot = wsPay.addRow(['TOTAL', '', '', '', { formula: `SUM(E2:E${last})` }, '']);
    tot.font = { bold: true };
    tot.getCell(5).numFmt = CURRENCY_FMT;
  }
  autoFitColumns(wsPay);

  // 4. Sheet Pemasukan
  const wsIn = wb.addWorksheet('Pemasukan');
  styleHeaderRow(wsIn.addRow(['Tanggal', 'Kas', 'Kategori', 'Keterangan', 'Nominal']));
  incomes.forEach((t) => {
    const row = wsIn.addRow([
      formatDateID(t.transaction_date),
      t.fund?.name ?? '—',
      t.category,
      t.description,
      Number(t.amount),
    ]);
    row.getCell(5).numFmt = CURRENCY_FMT;
  });
  if (incomes.length > 0) {
    const last = incomes.length + 1;
    const tot = wsIn.addRow(['TOTAL', '', '', '', { formula: `SUM(E2:E${last})` }]);
    tot.font = { bold: true };
    tot.getCell(5).numFmt = CURRENCY_FMT;
  }
  autoFitColumns(wsIn);

  // 5. Sheet Pengeluaran
  const wsOut = wb.addWorksheet('Pengeluaran');
  styleHeaderRow(wsOut.addRow(['Tanggal', 'Kas', 'Kategori', 'Keterangan', 'Nominal']));
  expenses.forEach((t) => {
    const row = wsOut.addRow([
      formatDateID(t.transaction_date),
      t.fund?.name ?? '—',
      t.category,
      t.description,
      Number(t.amount),
    ]);
    row.getCell(5).numFmt = CURRENCY_FMT;
  });
  if (expenses.length > 0) {
    const last = expenses.length + 1;
    const tot = wsOut.addRow(['TOTAL', '', '', '', { formula: `SUM(E2:E${last})` }]);
    tot.font = { bold: true };
    tot.getCell(5).numFmt = CURRENCY_FMT;
  }
  autoFitColumns(wsOut);

  // 6. Sheet Rekap Kegiatan (per Wadah Kas)
  const wsFund = wb.addWorksheet('Rekap Kegiatan');
  styleHeaderRow(
    wsFund.addRow(['Nama Kas', 'Jenis', 'Pemasukan + Transfer Masuk', 'Pengeluaran + Transfer Keluar', 'Saldo Kas'])
  );
  payload.funds.forEach((f) => {
    const fTx = activeTx.filter((t) => t.cash_fund_id === f.id);
    const fIn = fTx
      .filter((t) => t.transaction_type === 'income' || t.transaction_type === 'transfer_in')
      .reduce((a, b) => a + Number(b.amount), 0);
    const fOut = fTx
      .filter((t) => t.transaction_type === 'expense' || t.transaction_type === 'transfer_out')
      .reduce((a, b) => a + Number(b.amount), 0);
    const row = wsFund.addRow([
      f.name,
      f.fund_type === 'main' ? 'Kas Utama' : 'Kas Kegiatan',
      fIn,
      fOut,
      fIn - fOut,
    ]);
    [3, 4, 5].forEach((c) => (row.getCell(c).numFmt = CURRENCY_FMT));
  });
  autoFitColumns(wsFund);

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan-Keuangan-HIMAMIA-${payload.periodName.replace('/', '-')}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
