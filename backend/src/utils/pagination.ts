export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(rawPage?: unknown, rawLimit?: unknown, maxLimit = 60): PaginationParams {
  const pageNum = Number(rawPage ?? 1);
  const limitNum = Number(rawLimit ?? 18);
  const page = Number.isFinite(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;
  const limit = Number.isFinite(limitNum) && limitNum >= 1 ? Math.min(Math.floor(limitNum), maxLimit) : 18;
  return { page, limit, skip: (page - 1) * limit };
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function toPaginatedResult<T>(items: T[], total: number, params: PaginationParams): PaginatedResult<T> {
  return {
    items,
    total,
    page: params.page,
    limit: params.limit,
    totalPages: Math.max(1, Math.ceil(total / params.limit)),
  };
}
