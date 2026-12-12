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
  'mt-1 block w-full rounded-xl border border-[#D5CFE3] bg-white px-3 py-2 text-sm text-[#171717] placeholder:text-[#666477]/65 transition-colors focus:border-[#6D35D4] focus:outline-none';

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
    <div role="search" className="w-full min-w-0">
      <form
        noValidate
        onSubmit={handleFormSubmit}
        aria-label="Filter upcoming events"
        className="w-full min-w-0 rounded-2xl border border-[#EAE7F0] bg-white p-3.5 shadow-xs sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="block text-xs font-semibold text-[#171717]">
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
            <label htmlFor="filter-venue" className="block text-xs font-semibold text-[#171717]">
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
            <label htmlFor="filter-category" className="block text-xs font-semibold text-[#171717]">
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

          <div className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2 sm:gap-2">
            <div>
              <label
                htmlFor="filter-min-price"
                className="block text-xs font-semibold text-[#171717]"
              >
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
              <label
                htmlFor="filter-max-price"
                className="block text-xs font-semibold text-[#171717]"
              >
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
            <label
              htmlFor="filter-start-date"
              className="block text-xs font-semibold text-[#171717]"
            >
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
            <label htmlFor="filter-end-date" className="block text-xs font-semibold text-[#171717]">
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

          <div className="flex flex-wrap items-end gap-2.5 sm:col-span-2">
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#6D35D4] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5726B8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Search className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={onClear}
              disabled={!hasActiveFilters}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D5CFE3] bg-white px-5 py-2.5 text-sm font-medium text-[#171717] transition-colors hover:border-[#6D35D4]/45 hover:bg-[#F7F6FC] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4 text-[#666477]" strokeWidth={1.85} aria-hidden="true" />
              <span>Clear filters</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
