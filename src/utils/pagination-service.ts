// ConstructIA - Pagination Service for High Traffic Optimization
// Implements efficient pagination to handle large datasets

export interface PaginationConfig {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationConfig;
}

export class PaginationService {
  /**
   * Default page size for lists
   */
  static readonly DEFAULT_PAGE_SIZE = 50;

  /**
   * Page sizes available for user selection
   */
  static readonly PAGE_SIZE_OPTIONS = [25, 50, 100, 200];

  /**
   * Calculate pagination metadata
   */
  static calculatePagination(
    totalItems: number,
    currentPage: number = 1,
    pageSize: number = this.DEFAULT_PAGE_SIZE
  ): PaginationConfig {
    const totalPages = Math.ceil(totalItems / pageSize);
    const safePage = Math.max(1, Math.min(currentPage, totalPages || 1));

    return {
      page: safePage,
      pageSize,
      totalItems,
      totalPages
    };
  }

  /**
   * Get range for Supabase query
   */
  static getRange(page: number, pageSize: number): { from: number; to: number } {
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    return { from, to };
  }

  /**
   * Paginate array (client-side pagination fallback)
   */
  static paginateArray<T>(
    items: T[],
    page: number,
    pageSize: number
  ): PaginatedResult<T> {
    const pagination = this.calculatePagination(items.length, page, pageSize);
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const data = items.slice(start, end);

    return { data, pagination };
  }
}

/**
 * React hook for pagination
 */
export function usePagination(initialPageSize: number = PaginationService.DEFAULT_PAGE_SIZE) {
  const [currentPage, setCurrentPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(initialPageSize);

  const goToPage = (page: number) => {
    setCurrentPage(page);
  };

  const nextPage = () => {
    setCurrentPage(prev => prev + 1);
  };

  const prevPage = () => {
    setCurrentPage(prev => Math.max(1, prev - 1));
  };

  const changePageSize = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1); // Reset to first page
  };

  return {
    currentPage,
    pageSize,
    goToPage,
    nextPage,
    prevPage,
    changePageSize
  };
}

// Import React for hook
import React from 'react';
