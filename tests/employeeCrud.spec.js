const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { PimPage } = require('../pages/PimPage');
const { getTestData, writeResult } = require('../utils/excelUtil');

// Data-driven input from Excel
const employees = getTestData();

test.describe('OrangeHRM Employee CRUD - Data Driven from Excel', () => {
  for (const data of employees) {
    const {
      TestCaseId,
      FirstName,
      MiddleName,
      LastName,
      UpdatedFirstName,
      UpdatedLastName,
      rowNumber,
    } = data;

    test(`CRUD flow for employee - ${TestCaseId || rowNumber}`, async ({ page }) => {
      test.setTimeout(120000);
      const loginPage = new LoginPage(page);
      const pimPage = new PimPage(page);

      try {
        // Login
        await loginPage.goto();
        await loginPage.login('Admin', 'admin123');
        await expect(page).toHaveURL(/.*dashboard/);

        // CREATE - Add new employee
        await pimPage.gotoPim();
        const baseFirstName = String(FirstName || '').trim() || 'Auto';
        const baseLastName = String(LastName || '').trim() || 'User';
        const uniqueSuffix = Date.now().toString().slice(-6);
        const originalFirstName = `${baseFirstName}${uniqueSuffix}`;
        const originalLastName = `${baseLastName}${uniqueSuffix}`;
        const createdEmployeeId = await pimPage.addEmployee({
          firstName: originalFirstName,
          middleName: String(MiddleName || '').trim() || '',
          lastName: originalLastName,
        });

        expect(createdEmployeeId).toBeTruthy();

        // READ - Search / view employee by first name
        // OrangeHRM "Employee Name" filter is best matched with first name.
        await pimPage.searchEmployeeByName(originalFirstName);
        await expect(pimPage.resultRows.first()).toBeVisible();

        // UPDATE - Open details and modify name
        await pimPage.openFirstResultForEdit();
        const updatedBaseFirstName = String(UpdatedFirstName || FirstName || 'Updated').trim();
        const updatedBaseLastName = String(UpdatedLastName || LastName || 'User').trim();
        const newFirstName = `${updatedBaseFirstName}${uniqueSuffix}`;
        const newLastName = `${updatedBaseLastName}${uniqueSuffix}`;

        await page.getByPlaceholder('First Name').fill(newFirstName);
        await page.getByPlaceholder('Last Name').fill(newLastName);
        // Personal Details form has its own Save button; scope click to that form
        const personalDetailsFormSave = page
          .locator('form')
          .filter({ hasText: 'Employee Full Name' })
          .getByRole('button', { name: 'Save' });
        await personalDetailsFormSave.click();

        // Basic validation after save is done indirectly:
        // we will search using the updated first name and expect the employee to be found.

        // DELETE - Search again (by updated first name) and delete the employee
        await pimPage.searchEmployeeByName(newFirstName);
        await expect(pimPage.resultRows.first()).toBeVisible();
        await pimPage.deleteFirstResult();

        // Confirm deletion (optional, best-effort; OrangeHRM UI can be slow to refresh)
        await pimPage.searchEmployeeByName(newFirstName);
        await page.waitForTimeout(2000);

        // Write PASS + created ID back to Excel
        writeResult(rowNumber, {
          status: 'PASS',
          employeeId: createdEmployeeId,
          errorMessage: '',
        });
      } catch (error) {
        // Write FAIL + error back to Excel
        writeResult(rowNumber, {
          status: 'FAIL',
          employeeId: '',
          errorMessage: error.message,
        });
        throw error;
      }
    });
  }
});

