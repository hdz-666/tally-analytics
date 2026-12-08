import type { TablePaginationConfig } from "antd";

/** Table pagination with a working rows-per-page selector.
 *
 * Uses defaultPageSize, not pageSize: a fixed pageSize makes antd treat the
 * size as controlled, so picking another size in the selector did nothing.
 * The bar stays visible even on one page, so a larger size can be undone. */
export const sizeablePagination = (defaultPageSize = 25): TablePaginationConfig => ({
  defaultPageSize,
  showSizeChanger: true,
  pageSizeOptions: [10, 25, 50, 100, 200],
  showTotal: (total, [from, to]) => `${from}–${to} of ${total}`,
});
