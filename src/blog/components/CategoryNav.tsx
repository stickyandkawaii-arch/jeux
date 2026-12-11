import React from 'react';
import { Search, X, Layers } from 'lucide-react';
import { Category, CategoryItem } from '../types';
import { renderCategoryIcon } from '../utils/categoryHelpers';
import { useSiteTheme } from '../../utils/siteTheme';

interface CategoryNavProps {
  categories: CategoryItem[];
  selectedCategory: Category | 'all';
  onSelectCategory: (category: Category | 'all') => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  counts: Record<string, number>;
}

export const CategoryNav: React.FC<CategoryNavProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  counts,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const isHiver = siteTheme === 'hiver';

  return (
    <div className="space-y-4 mb-8">
      {/* Category Pills & Search Row */}
      <div
        className={`flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-2 sm:p-2.5 rounded-2xl shadow-xs ${
          isNoel
            ? 'bg-[#FFFDFB] border-2 border-[#EAC8CB]'
            : isHiver
            ? 'bg-white border-2 border-[#C7DCEB]'
            : 'bg-white border border-[#D4E0DC]'
        }`}
      >
        {/* Horizontal Category Scroll */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none text-xs sm:text-sm">
          {/* "Tous les articles" pill */}
          <button
            onClick={() => onSelectCategory('all')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#21463A] text-white shadow-xs'
                : isNoel
                ? 'bg-[#FFF7F3] text-[#21463A] border border-[#F2DFD9] hover:bg-[#FFF0F1] hover:border-[#EAC8CB] hover:text-[#B82E3D]'
                : 'bg-[#FAF6EE] text-[#21463A] hover:bg-[#EEF6F3] hover:text-[#B82E3D]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Tous les articles</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                selectedCategory === 'all'
                  ? 'bg-white/20 text-white'
                  : isNoel
                  ? 'bg-white text-[#9E1E2C] border border-[#EAC8CB]'
                  : 'bg-white text-[#5C534A] border border-[#D4E0DC]'
              }`}
            >
              {counts['all'] || 0}
            </span>
          </button>

          {/* Dynamic categories */}
          {categories.map((cat) => {
            const isActive = selectedCategory === cat.name;
            const count = counts[cat.name] || 0;

            return (
              <button
                key={cat.id}
                onClick={() => onSelectCategory(cat.name)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#C62839] text-white shadow-xs'
                    : isNoel
                    ? 'bg-[#FFF7F3] text-[#21463A] border border-[#F2DFD9] hover:bg-[#FFF0F1] hover:border-[#EAC8CB] hover:text-[#B82E3D]'
                    : 'bg-[#FAF6EE] text-[#21463A] hover:bg-[#EEF6F3] hover:text-[#B82E3D]'
                }`}
              >
                {renderCategoryIcon(cat.icon, 'w-3.5 h-3.5')}
                <span>{cat.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : isNoel
                      ? 'bg-white text-[#9E1E2C] border border-[#EAC8CB]'
                      : 'bg-white text-[#5C534A] border border-[#D4E0DC]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Search Input */}
        <div className="relative shrink-0 md:w-72">
          <Search className="w-4 h-4 text-[#B82E3D]/70 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher un sticker, tuto, astuce..."
            className={`w-full pl-9 pr-8 py-2 rounded-xl text-xs sm:text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-hidden focus:ring-2 transition-all select-text border ${
              isNoel
                ? 'bg-[#FFF9F4] border-[#EAC8CB] focus:ring-[#C62839]/25'
                : 'bg-[#FAF6EE] border-[#D4E0DC] focus:ring-[#21463A]/25'
            }`}
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7672] hover:text-[#B82E3D] rounded-full cursor-pointer"
              title="Effacer la recherche"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Active Search & Filter Indicator */}
      {(searchQuery || selectedCategory !== 'all') && (
        <div className="flex items-center justify-between px-2 text-xs text-[#5C534A]">
          <div className="flex items-center gap-2 flex-wrap">
            <span>Filtre actif :</span>
            {selectedCategory !== 'all' && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold border ${
                  isNoel
                    ? 'bg-[#FFF5F5] text-[#9E1E2C] border-[#EAC8CB]'
                    : 'bg-[#EEF6F3] text-[#21463A] border-[#D4E0DC]'
                }`}
              >
                {selectedCategory}
              </span>
            )}
            {searchQuery && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FDF6E7] text-[#8F6519] font-semibold border border-[#EAD4A2]">
                « {searchQuery} »
              </span>
            )}
            <span>
              ({counts[selectedCategory]} article{counts[selectedCategory] > 1 ? 's' : ''})
            </span>
          </div>

          <button
            onClick={() => {
              onSelectCategory('all');
              onSearchChange('');
            }}
            className="text-[#C62839] hover:underline font-semibold text-xs cursor-pointer"
          >
            Réinitialiser
          </button>
        </div>
      )}
    </div>
  );
};
