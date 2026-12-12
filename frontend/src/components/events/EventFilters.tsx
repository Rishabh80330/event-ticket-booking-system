import { RotateCcw, Search } from 'lucide-react';
import type { FormEvent } from 'react';
import { EVENT_CATEGORIES } from '../../constants/eventCategories';
import type { EventFilterValues } from '../../utils/eventFilterValidation';

export type { EventFilterValues };

interface EventFiltersProps {
  values: EventFilterValues;
  isSearching: boolean;
  hasActiveFilters: boolean;
  onChange: (next: EventFilterValues) => void;
  onSubmit: () => void;
  onClear: () => void;
}

const INPUT_CLASS =
  'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600';

export function EventFilters({
  values,
  isSearching,
  hasActiveFilters,
  onChange,
  onSubmit,
  onClear,
}: EventFiltersProps) {
  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function updateField<K extends keyof EventFilterValues>(field: K, value: EventFilterValues[K]) {
    onChange({
      ...values,
      [field]: value,
    });
  }

  return (
    <div role="search">
      <form
        noValidate
        onSubmit={handleFormSubmit}
        aria-label="Filter upcoming events"
        className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="block text-xs font-medium text-slate-700">
              Event name
            </label>
            <input
              id="filter-name"
              name="name"
              type="search"
              spellCheck={false}
              value={values.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Search by name"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="filter-venue" className="block text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              id="filter-venue"
              name="venue"
              type="text"
              value={values.venue}
              onChange={(e) => updateField('venue', e.target.value)}
              placeholder="Any venue"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs font-medium text-slate-700">
              Category
            </label>
            <select
              id="filter-category"
              name="category"
              value={values.category}
              onChange={(e) => updateField('category', e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">All categories</option>
              {EVENT_CATEGORIES.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-min-price" className="block text-xs font-medium text-slate-700">
                Min price
              </label>
              <input
                id="filter-min-price"
                name="minPrice"
                type="number"
                min="0"
                step="0.01"
                value={values.minPrice}
                onChange={(e) => updateField('minPrice', e.target.value)}
                placeholder="0"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="filter-max-price" className="block text-xs font-medium text-slate-700">
                Max price
              </label>
              <input
                id="filter-max-price"
                name="maxPrice"
                type="number"
                min="0"
                step="0.01"
                value={values.maxPrice}
                onChange={(e) => updateField('maxPrice', e.target.value)}
                placeholder="Any"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-start-date" className="block text-xs font-medium text-slate-700">
              Start date
            </label>
            <input
              id="filter-start-date"
              name="startDate"
              type="date"
              value={values.startDate}
              onChange={(e) => updateField('startDate', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="filter-end-date" className="block text-xs font-medium text-slate-700">
              End date
            </label>
            <input
              id="filter-end-date"
              name="endDate"
              type="date"
              value={values.endDate}
              onChange={(e) => updateField('endDate', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Search className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={onClear}
              disabled={!hasActiveFilters}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4 text-slate-500" strokeWidth={1.75} aria-hidden="true" />
              <span>Clear filters</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
