import { Component, signal, computed, effect, PLATFORM_ID, inject } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  isParent: boolean;
  parentId?: string;
  values: { [month: string]: number };
  isEditing?: boolean;
}

interface ContextMenu {
  show: boolean;
  x: number;
  y: number;
  categoryId: string;
  month: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-screen bg-gray-50 p-6">
      <div class="max-w-full mx-auto bg-white rounded-lg shadow-lg p-6">
        <h1 class="text-3xl font-bold text-gray-800 mb-6">Budget Builder</h1>
        
        <!-- Date Range Selector -->
        <div class="mb-6 flex gap-4 items-center">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Start Month</label>
            <input 
              type="month" 
              [value]="startMonth()" 
              (change)="onStartMonthChange($event)"
              class="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">End Month</label>
            <input 
              type="month" 
              [value]="endMonth()" 
              (change)="onEndMonthChange($event)"
              class="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <!-- Budget Table -->
        <div class="overflow-x-auto border border-gray-300 rounded-lg">
          <table class="w-full border-collapse">
            <thead>
              <tr class="bg-gray-100">
                <th class="border border-gray-300 px-4 py-3 text-left font-semibold text-gray-700 min-w-[200px] sticky left-0 bg-gray-100 z-10">
                  Category
                </th>
                @for (month of months(); track month) {
                  <th class="border border-gray-300 px-4 py-3 text-center font-semibold text-gray-700 min-w-[120px]">
                    {{ month }}
                  </th>
                }
                <th class="border border-gray-300 px-4 py-3 text-center font-semibold text-gray-700 min-w-[120px]">
                  Total
                </th>
                <th class="border border-gray-300 px-4 py-3 text-center font-semibold text-gray-700 min-w-[100px]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              <!-- Opening Balance -->
              <tr class="bg-blue-50 font-semibold">
                <td class="border border-gray-300 px-4 py-2 sticky left-0 bg-blue-50 z-10">
                  Opening Balance
                </td>
                @for (month of months(); track month; let i = $index) {
                  <td class="border border-gray-300 px-4 py-2 text-right">
                    {{ formatCurrency(getOpeningBalance(i)) }}
                  </td>
                }
                <td class="border border-gray-300 px-4 py-2"></td>
                <td class="border border-gray-300 px-4 py-2"></td>
              </tr>

              <!-- Income Section -->
              <tr class="bg-green-100">
                <td colspan="100%" class="border border-gray-300 px-4 py-2 font-bold text-green-800">
                  INCOME
                </td>
              </tr>
              @for (category of incomeCategories(); track category.id) {
                <tr [class.bg-green-50]="category.isParent" [class.font-semibold]="category.isParent">
                  <td class="border border-gray-300 px-4 py-2 sticky left-0 z-10" 
                      [class.bg-green-50]="category.isParent"
                      [class.bg-white]="!category.isParent"
                      [class.pl-8]="!category.isParent">
                    @if (category.isEditing) {
                      <input 
                        type="text" 
                        [(ngModel)]="category.name"
                        (blur)="category.isEditing = false"
                        (keydown.enter)="category.isEditing = false"
                        class="w-full px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                        [id]="'cat-' + category.id"
                      />
                    } @else {
                      <span (dblclick)="category.isEditing = true">{{ category.name }}</span>
                    }
                  </td>
                  @for (month of months(); track month; let i = $index) {
                    <td class="border border-gray-300 px-0 py-0">
                      @if (!category.isParent) {
                        <input 
                          type="number"
                          [(ngModel)]="category.values[month]"
                          (ngModelChange)="onValueChange()"
                          (keydown)="onKeyDown($event, category.id, month, i)"
                          (contextmenu)="onRightClick($event, category.id, month)"
                          [id]="getCellId(category.id, month)"
                          class="w-full h-full px-4 py-2 text-right border-0 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      } @else {
                        <div class="px-4 py-2 text-right font-semibold">
                          {{ formatCurrency(getParentTotal(category.id, month)) }}
                        </div>
                      }
                    </td>
                  }
                  <td class="border border-gray-300 px-4 py-2 text-right font-semibold">
                    {{ formatCurrency(getRowTotal(category.id)) }}
                  </td>
                  <td class="border border-gray-300 px-4 py-2 text-center">
                    @if (!category.isParent) {
                      <button 
                        (click)="deleteCategory(category.id)"
                        class="text-red-600 hover:text-red-800 font-medium"
                      >
                        Delete
                      </button>
                    }
                  </td>
                </tr>
              }
              <tr class="bg-green-200 font-bold">
                <td class="border border-gray-300 px-4 py-2 sticky left-0 bg-green-200 z-10">
                  Total Income
                </td>
                @for (month of months(); track month) {
                  <td class="border border-gray-300 px-4 py-2 text-right">
                    {{ formatCurrency(getTotalIncome(month)) }}
                  </td>
                }
                <td class="border border-gray-300 px-4 py-2 text-right">
                  {{ formatCurrency(getTotalIncomeAll()) }}
                </td>
                <td class="border border-gray-300 px-4 py-2"></td>
              </tr>

              <!-- Expense Section -->
              <tr class="bg-red-100">
                <td colspan="100%" class="border border-gray-300 px-4 py-2 font-bold text-red-800">
                  EXPENSES
                </td>
              </tr>
              @for (category of expenseCategories(); track category.id) {
                <tr [class.bg-red-50]="category.isParent" [class.font-semibold]="category.isParent">
                  <td class="border border-gray-300 px-4 py-2 sticky left-0 z-10"
                      [class.bg-red-50]="category.isParent"
                      [class.bg-white]="!category.isParent"
                      [class.pl-8]="!category.isParent">
                    @if (category.isEditing) {
                      <input 
                        type="text" 
                        [(ngModel)]="category.name"
                        (blur)="category.isEditing = false"
                        (keydown.enter)="category.isEditing = false"
                        class="w-full px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    } @else {
                      <span (dblclick)="category.isEditing = true">{{ category.name }}</span>
                    }
                  </td>
                  @for (month of months(); track month; let i = $index) {
                    <td class="border border-gray-300 px-0 py-0">
                      @if (!category.isParent) {
                        <input 
                          type="number"
                          [(ngModel)]="category.values[month]"
                          (ngModelChange)="onValueChange()"
                          (keydown)="onKeyDown($event, category.id, month, i)"
                          (contextmenu)="onRightClick($event, category.id, month)"
                          [id]="getCellId(category.id, month)"
                          class="w-full h-full px-4 py-2 text-right border-0 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      } @else {
                        <div class="px-4 py-2 text-right font-semibold">
                          {{ formatCurrency(getParentTotal(category.id, month)) }}
                        </div>
                      }
                    </td>
                  }
                  <td class="border border-gray-300 px-4 py-2 text-right font-semibold">
                    {{ formatCurrency(getRowTotal(category.id)) }}
                  </td>
                  <td class="border border-gray-300 px-4 py-2 text-center">
                    @if (!category.isParent) {
                      <button 
                        (click)="deleteCategory(category.id)"
                        class="text-red-600 hover:text-red-800 font-medium"
                      >
                        Delete
                      </button>
                    }
                  </td>
                </tr>
              }
              <tr class="bg-red-200 font-bold">
                <td class="border border-gray-300 px-4 py-2 sticky left-0 bg-red-200 z-10">
                  Total Expenses
                </td>
                @for (month of months(); track month) {
                  <td class="border border-gray-300 px-4 py-2 text-right">
                    {{ formatCurrency(getTotalExpenses(month)) }}
                  </td>
                }
                <td class="border border-gray-300 px-4 py-2 text-right">
                  {{ formatCurrency(getTotalExpensesAll()) }}
                </td>
                <td class="border border-gray-300 px-4 py-2"></td>
              </tr>

              <!-- Net Profit/Loss -->
              <tr class="bg-blue-100 font-bold">
                <td class="border border-gray-300 px-4 py-2 sticky left-0 bg-blue-100 z-10">
                  Net Profit / Loss
                </td>
                @for (month of months(); track month) {
                  <td class="border border-gray-300 px-4 py-2 text-right"
                      [class.text-green-600]="getNetProfit(month) > 0"
                      [class.text-red-600]="getNetProfit(month) < 0">
                    {{ formatCurrency(getNetProfit(month)) }}
                  </td>
                }
                <td class="border border-gray-300 px-4 py-2 text-right"
                    [class.text-green-600]="getNetProfitAll() > 0"
                    [class.text-red-600]="getNetProfitAll() < 0">
                  {{ formatCurrency(getNetProfitAll()) }}
                </td>
                <td class="border border-gray-300 px-4 py-2"></td>
              </tr>

              <!-- Closing Balance -->
              <tr class="bg-blue-50 font-semibold">
                <td class="border border-gray-300 px-4 py-2 sticky left-0 bg-blue-50 z-10">
                  Closing Balance
                </td>
                @for (month of months(); track month; let i = $index) {
                  <td class="border border-gray-300 px-4 py-2 text-right">
                    {{ formatCurrency(getClosingBalance(i)) }}
                  </td>
                }
                <td class="border border-gray-300 px-4 py-2"></td>
                <td class="border border-gray-300 px-4 py-2"></td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Add Category Buttons -->
        <div class="mt-4 flex gap-4">
          <button 
            (click)="addIncomeCategory()"
            class="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500"
          >
            + Add Income Category
          </button>
          <button 
            (click)="addExpenseCategory()"
            class="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            + Add Expense Category
          </button>
        </div>

        <!-- Context Menu -->
        @if (contextMenu().show) {
          <div 
            [style.left.px]="contextMenu().x"
            [style.top.px]="contextMenu().y"
            class="fixed bg-white border border-gray-300 rounded-md shadow-lg py-1 z-50"
            (click)="applyToAll()"
          >
            <button class="w-full px-4 py-2 text-left hover:bg-gray-100 focus:outline-none">
              Apply to all
            </button>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    input[type="number"]::-webkit-inner-spin-button,
    input[type="number"]::-webkit-outer-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    input[type="number"] {
      -moz-appearance: textfield;
    }
  `]
})
export class AppComponent {
  private platformId = inject(PLATFORM_ID);
  
  startMonth = signal('2025-01');
  endMonth = signal('2025-12');
  months = computed(() => this.generateMonths());
  categories = signal<Category[]>(this.initializeCategories());
  contextMenu = signal<ContextMenu>({ show: false, x: 0, y: 0, categoryId: '', month: '' });

  incomeCategories = computed(() => 
    this.categories().filter(c => c.type === 'income')
  );

  expenseCategories = computed(() => 
    this.categories().filter(c => c.type === 'expense')
  );

  constructor() {
    effect(() => {
      // Update category values when months change
      const monthsList = this.months();
      this.categories.update(cats => {
        return cats.map(cat => ({
          ...cat,
          values: this.initializeMonthValues(monthsList, cat.values)
        }));
      });
    });

    // Only run browser-specific code in the browser
    if (isPlatformBrowser(this.platformId)) {
      // Close context menu on click outside
      window.addEventListener('click', () => {
        if (this.contextMenu().show) {
          this.contextMenu.set({ show: false, x: 0, y: 0, categoryId: '', month: '' });
        }
      });

      // Focus first cell on load
      setTimeout(() => {
        const firstCell = document.querySelector('input[type="number"]') as HTMLInputElement;
        firstCell?.focus();
      }, 100);
    }
  }

  initializeCategories(): Category[] {
    const monthsList = this.generateMonths();
    return [
      // Income categories
      { id: 'inc-salary', name: 'Salary', type: 'income', isParent: true, values: this.initializeMonthValues(monthsList) },
      { id: 'inc-salary-1', name: 'Base Salary', type: 'income', isParent: false, parentId: 'inc-salary', values: this.initializeMonthValues(monthsList) },
      { id: 'inc-salary-2', name: 'Bonus', type: 'income', isParent: false, parentId: 'inc-salary', values: this.initializeMonthValues(monthsList) },
      { id: 'inc-other', name: 'Other Income', type: 'income', isParent: true, values: this.initializeMonthValues(monthsList) },
      { id: 'inc-other-1', name: 'Freelance', type: 'income', isParent: false, parentId: 'inc-other', values: this.initializeMonthValues(monthsList) },
      
      // Expense categories
      { id: 'exp-housing', name: 'Housing', type: 'expense', isParent: true, values: this.initializeMonthValues(monthsList) },
      { id: 'exp-housing-1', name: 'Rent', type: 'expense', isParent: false, parentId: 'exp-housing', values: this.initializeMonthValues(monthsList) },
      { id: 'exp-housing-2', name: 'Utilities', type: 'expense', isParent: false, parentId: 'exp-housing', values: this.initializeMonthValues(monthsList) },
      { id: 'exp-transport', name: 'Transportation', type: 'expense', isParent: true, values: this.initializeMonthValues(monthsList) },
      { id: 'exp-transport-1', name: 'Fuel', type: 'expense', isParent: false, parentId: 'exp-transport', values: this.initializeMonthValues(monthsList) },
      { id: 'exp-food', name: 'Food & Dining', type: 'expense', isParent: true, values: this.initializeMonthValues(monthsList) },
      { id: 'exp-food-1', name: 'Groceries', type: 'expense', isParent: false, parentId: 'exp-food', values: this.initializeMonthValues(monthsList) },
    ];
  }

  initializeMonthValues(monthsList: string[], existingValues: { [month: string]: number } = {}): { [month: string]: number } {
    const values: { [month: string]: number } = {};
    monthsList.forEach(month => {
      values[month] = existingValues[month] || 0;
    });
    return values;
  }

  generateMonths(): string[] {
    const start = new Date(this.startMonth() + '-01');
    const end = new Date(this.endMonth() + '-01');
    const months: string[] = [];
    
    const current = new Date(start);
    while (current <= end) {
      const monthYear = current.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      months.push(monthYear);
      current.setMonth(current.getMonth() + 1);
    }
    
    return months;
  }

  onStartMonthChange(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.startMonth.set(value);
  }

  onEndMonthChange(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.endMonth.set(value);
  }

  getCellId(categoryId: string, month: string): string {
    return `cell-${categoryId}-${month}`;
  }

  onKeyDown(event: KeyboardEvent, categoryId: string, month: string, monthIndex: number): void {
    const months = this.months();
    const categories = this.categories();
    const currentCatIndex = categories.findIndex(c => c.id === categoryId);
    
    if (event.key === 'Enter') {
      event.preventDefault();
      // Move to next row, same column
      const nextCat = categories.slice(currentCatIndex + 1).find(c => !c.isParent);
      if (nextCat) {
        setTimeout(() => {
          const nextCell = document.getElementById(this.getCellId(nextCat.id, month)) as HTMLInputElement;
          nextCell?.focus();
        }, 0);
      } else {
        // Add new category if at the end
        const currentCat = categories[currentCatIndex];
        if (currentCat.type === 'income') {
          this.addIncomeCategory();
        } else {
          this.addExpenseCategory();
        }
        setTimeout(() => {
          const newCategories = this.categories();
          const newCat = newCategories[newCategories.length - 1];
          const newCell = document.getElementById(this.getCellId(newCat.id, month)) as HTMLInputElement;
          newCell?.focus();
        }, 100);
      }
    } else if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      // Move to next column
      if (monthIndex < months.length - 1) {
        const nextMonth = months[monthIndex + 1];
        setTimeout(() => {
          const nextCell = document.getElementById(this.getCellId(categoryId, nextMonth)) as HTMLInputElement;
          nextCell?.focus();
        }, 0);
      } else {
        // Move to first column of next row
        const nextCat = categories.slice(currentCatIndex + 1).find(c => !c.isParent);
        if (nextCat) {
          setTimeout(() => {
            const nextCell = document.getElementById(this.getCellId(nextCat.id, months[0])) as HTMLInputElement;
            nextCell?.focus();
          }, 0);
        }
      }
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (monthIndex < months.length - 1) {
        const nextMonth = months[monthIndex + 1];
        setTimeout(() => {
          const nextCell = document.getElementById(this.getCellId(categoryId, nextMonth)) as HTMLInputElement;
          nextCell?.focus();
        }, 0);
      }
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (monthIndex > 0) {
        const prevMonth = months[monthIndex - 1];
        setTimeout(() => {
          const prevCell = document.getElementById(this.getCellId(categoryId, prevMonth)) as HTMLInputElement;
          prevCell?.focus();
        }, 0);
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextCat = categories.slice(currentCatIndex + 1).find(c => !c.isParent);
      if (nextCat) {
        setTimeout(() => {
          const nextCell = document.getElementById(this.getCellId(nextCat.id, month)) as HTMLInputElement;
          nextCell?.focus();
        }, 0);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevCat = categories.slice(0, currentCatIndex).reverse().find(c => !c.isParent);
      if (prevCat) {
        setTimeout(() => {
          const prevCell = document.getElementById(this.getCellId(prevCat.id, month)) as HTMLInputElement;
          prevCell?.focus();
        }, 0);
      }
    }
  }

  onRightClick(event: MouseEvent, categoryId: string, month: string): void {
    event.preventDefault();
    this.contextMenu.set({
      show: true,
      x: event.clientX,
      y: event.clientY,
      categoryId,
      month
    });
  }

  applyToAll(): void {
    const menu = this.contextMenu();
    const category = this.categories().find(c => c.id === menu.categoryId);
    if (category) {
      const value = category.values[menu.month];
      this.categories.update(cats => {
        return cats.map(cat => {
          if (cat.id === menu.categoryId) {
            const newValues = { ...cat.values };
            this.months().forEach(month => {
              newValues[month] = value;
            });
            return { ...cat, values: newValues };
          }
          return cat;
        });
      });
    }
    this.contextMenu.set({ show: false, x: 0, y: 0, categoryId: '', month: '' });
  }

  onValueChange(): void {
    // Trigger recalculation
    this.categories.set([...this.categories()]);
  }

  getParentTotal(parentId: string, month: string): number {
    return this.categories()
      .filter(c => c.parentId === parentId)
      .reduce((sum, c) => sum + (c.values[month] || 0), 0);
  }

  getRowTotal(categoryId: string): number {
    const category = this.categories().find(c => c.id === categoryId);
    if (!category) return 0;
    
    if (category.isParent) {
      return this.months().reduce((sum, month) => sum + this.getParentTotal(categoryId, month), 0);
    }
    
    return Object.values(category.values).reduce((sum, val) => sum + (val || 0), 0);
  }

  getTotalIncome(month: string): number {
    return this.incomeCategories()
      .filter(c => !c.isParent)
      .reduce((sum, c) => sum + (c.values[month] || 0), 0);
  }

  getTotalIncomeAll(): number {
    return this.months().reduce((sum, month) => sum + this.getTotalIncome(month), 0);
  }

  getTotalExpenses(month: string): number {
    return this.expenseCategories()
      .filter(c => !c.isParent)
      .reduce((sum, c) => sum + (c.values[month] || 0), 0);
  }

  getTotalExpensesAll(): number {
    return this.months().reduce((sum, month) => sum + this.getTotalExpenses(month), 0);
  }

  getNetProfit(month: string): number {
    return this.getTotalIncome(month) - this.getTotalExpenses(month);
  }

  getNetProfitAll(): number {
    return this.getTotalIncomeAll() - this.getTotalExpensesAll();
  }

  getOpeningBalance(monthIndex: number): number {
    if (monthIndex === 0) return 0;
    return this.getClosingBalance(monthIndex - 1);
  }

  getClosingBalance(monthIndex: number): number {
    const month = this.months()[monthIndex];
    return this.getOpeningBalance(monthIndex) + this.getNetProfit(month);
  }

  addIncomeCategory(): void {
    const lastIncomeParent = this.incomeCategories().filter(c => c.isParent).pop();
    const newId = `inc-custom-${Date.now()}`;
    const newCategory: Category = {
      id: newId,
      name: 'New Income',
      type: 'income',
      isParent: false,
      parentId: lastIncomeParent?.id,
      values: this.initializeMonthValues(this.months()),
      isEditing: true
    };
    
    const categories = this.categories();
    const lastIncomeIndex = categories.map(c => c.type).lastIndexOf('income');
    const newCategories = [...categories];
    newCategories.splice(lastIncomeIndex + 1, 0, newCategory);
    this.categories.set(newCategories);

    setTimeout(() => {
      const input = document.getElementById(`cat-${newId}`) as HTMLInputElement;
      input?.focus();
      input?.select();
    }, 100);
  }

  addExpenseCategory(): void {
    const lastExpenseParent = this.expenseCategories().filter(c => c.isParent).pop();
    const newId = `exp-custom-${Date.now()}`;
    const newCategory: Category = {
      id: newId,
      name: 'New Expense',
      type: 'expense',
      isParent: false,
      parentId: lastExpenseParent?.id,
      values: this.initializeMonthValues(this.months()),
      isEditing: true
    };
    
    this.categories.update(cats => [...cats, newCategory]);

    setTimeout(() => {
      const input = document.getElementById(`cat-${newId}`) as HTMLInputElement;
      input?.focus();
      input?.select();
    }, 100);
  }

  deleteCategory(categoryId: string): void {
    this.categories.update(cats => cats.filter(c => c.id !== categoryId));
  }

  formatCurrency(value: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  }
}