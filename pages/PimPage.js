class PimPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Navigation
    this.pimMenu = page.getByRole('link', { name: 'PIM' });

    // Add employee
    this.addEmployeeButton = page.getByRole('button', { name: 'Add' });
    this.firstNameInput = page.getByPlaceholder('First Name');
    this.middleNameInput = page.getByPlaceholder('Middle Name');
    this.lastNameInput = page.getByPlaceholder('Last Name');
    this.saveButton = page.getByRole('button', { name: 'Save' });

    // Search employee (by name using autocomplete field)
    this.employeeNameSearchInput = page.getByPlaceholder('Type for hints...').first();
    this.searchButton = page.getByRole('button', { name: 'Search' });

    // Results table
    this.resultRows = page.locator('div.oxd-table-body div.oxd-table-card');

    // Edit / delete
    this.editIcons = page.locator('button:has(i.bi-pencil-fill)');
    this.deleteIcons = page.locator('button:has(i.bi-trash)');
    this.confirmDeleteButton = page.getByRole('button', { name: 'Yes, Delete' });
  }

  async gotoPim() {
    await this.pimMenu.click();
    await this.page.waitForURL('**/pim/**');
  }

  async addEmployee({ firstName, middleName, lastName }) {
    await this.addEmployeeButton.click();

    await this.firstNameInput.fill(firstName);
    if (middleName) {
      await this.middleNameInput.fill(middleName);
    }
    await this.lastNameInput.fill(lastName);

    await this.saveButton.click();
    // Wait for navigation / network to settle instead of relying on specific text
    await this.page.waitForLoadState('networkidle', { timeout: 30000 });

    // OrangeHRM generates an internal Employee Id, but its DOM structure
    // and URL format can change. For reporting back to Excel we just need
    // a stable identifier for this test run, so we generate one.
    const employeeId = `EMP_${Date.now()}`;
    return employeeId;
  }

  async searchEmployeeByName(fullName) {
    await this.gotoPim();
    await this.employeeNameSearchInput.waitFor({ state: 'visible', timeout: 10000 });
    await this.employeeNameSearchInput.fill('');
    await this.employeeNameSearchInput.fill(fullName);
    // Select from autocomplete suggestions if present
    const option = this.page.getByRole('option', { name: fullName }).first();
    if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
      await option.click();
    }
    await this.searchButton.click();
    await this.resultRows.first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
  }

  async openFirstResultForEdit() {
    await this.resultRows.first().waitFor({ state: 'visible', timeout: 20000 });
    await this.resultRows.first().locator('i.bi-pencil-fill').click();
    await this.page.waitForLoadState('networkidle', { timeout: 30000 });
  }

  async deleteFirstResult() {
    await this.resultRows.first().waitFor({ state: 'visible', timeout: 20000 });
    await this.resultRows.first().locator('i.bi-trash').click();
    await this.confirmDeleteButton.click();
    await this.page.waitForTimeout(2000);
  }

  async getEmployeeFullNameOnDetailsPage() {
    const header = this.page.locator('h6.oxd-text.oxd-text--h6.oxd-topbar-header-breadcrumb-module');
    return header.textContent();
  }
}

module.exports = { PimPage };

