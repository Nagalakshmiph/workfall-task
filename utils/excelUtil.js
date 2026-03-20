const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');

const EXCEL_PATH = path.join(__dirname, '..', 'test-data', 'employees.xlsx');
const SHEET_NAME = 'Employees';

function ensureWorkbookAndSheet() {
  // Ensure directory exists
  const dir = path.dirname(EXCEL_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // If file doesn't exist, create a template workbook with header row
  if (!fs.existsSync(EXCEL_PATH)) {
    const workbook = XLSX.utils.book_new();
    const headers = [
      'TestCaseId',
      'FirstName',
      'MiddleName',
      'LastName',
      'UpdatedFirstName',
      'UpdatedLastName',
      // Result columns can be filled later by tests
      'Status',
      'CreatedEmployeeId',
      'ErrorMessage',
    ];
    const sheet = XLSX.utils.aoa_to_sheet([headers]);
    XLSX.utils.book_append_sheet(workbook, sheet, SHEET_NAME);
    XLSX.writeFile(workbook, EXCEL_PATH);
  }
}

function loadWorkbook() {
  ensureWorkbookAndSheet();
  const workbook = XLSX.readFile(EXCEL_PATH);
  return workbook;
}

function getTestData() {
  const workbook = loadWorkbook();
  const sheet = workbook.Sheets[SHEET_NAME];
  if (!sheet) {
    throw new Error(`Sheet "${SHEET_NAME}" not found in Excel file.`);
  }

  // Read header row + data rows, keep row numbers
  const range = XLSX.utils.decode_range(sheet['!ref']);
  const headers = [];
  for (let C = range.s.c; C <= range.e.c; C++) {
    const cellAddress = XLSX.utils.encode_cell({ r: range.s.r, c: C });
    const cell = sheet[cellAddress];
    headers.push(cell ? String(cell.v).trim() : `COL${C}`);
  }

  const rows = [];
  for (let R = range.s.r + 1; R <= range.e.r; R++) {
    const rowObj = {};
    let isEmpty = true;
    for (let C = range.s.c; C <= range.e.c; C++) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
      const cell = sheet[cellAddress];
      const header = headers[C - range.s.c];
      const value = cell ? cell.v : '';
      if (value !== '' && value !== null && value !== undefined) {
        isEmpty = false;
      }
      rowObj[header] = value;
    }
    if (!isEmpty) {
      rowObj.rowNumber = R + 1; // Excel rows are 1-based
      rows.push(rowObj);
    }
  }

  return rows;
}

function writeResult(rowNumber, { status, employeeId, errorMessage }) {
  const workbook = loadWorkbook();
  const sheet = workbook.Sheets[SHEET_NAME];
  if (!sheet) {
    throw new Error(`Sheet "${SHEET_NAME}" not found in Excel file.`);
  }

  const headerRow = 1;
  const range = XLSX.utils.decode_range(sheet['!ref']);

  // Find column indices for known headers (create if missing)
  const headerMap = {};
  for (let C = range.s.c; C <= range.e.c; C++) {
    const addr = XLSX.utils.encode_cell({ r: headerRow - 1, c: C });
    const cell = sheet[addr];
    if (cell && cell.v) {
      headerMap[String(cell.v).trim()] = C;
    }
  }

  function ensureColumn(headerName) {
    if (headerMap[headerName] !== undefined) return headerMap[headerName];
    const newColIndex = Object.keys(headerMap).length + range.s.c;
    const addr = XLSX.utils.encode_cell({ r: headerRow - 1, c: newColIndex });
    sheet[addr] = { t: 's', v: headerName };
    headerMap[headerName] = newColIndex;
    // Update sheet range
    if (newColIndex > range.e.c) {
      range.e.c = newColIndex;
      sheet['!ref'] = XLSX.utils.encode_range(range);
    }
    return newColIndex;
  }

  const statusCol = ensureColumn('Status');
  const idCol = ensureColumn('CreatedEmployeeId');
  const errorCol = ensureColumn('ErrorMessage');

  function setCell(r, c, value) {
    const addr = XLSX.utils.encode_cell({ r: r - 1, c });
    sheet[addr] = { t: 's', v: value ?? '' };
  }

  if (status !== undefined) {
    setCell(rowNumber, statusCol, status);
  }
  if (employeeId !== undefined) {
    setCell(rowNumber, idCol, employeeId);
  }
  if (errorMessage !== undefined) {
    setCell(rowNumber, errorCol, errorMessage);
  }

  XLSX.writeFile(workbook, EXCEL_PATH);
}

module.exports = {
  getTestData,
  writeResult,
};

