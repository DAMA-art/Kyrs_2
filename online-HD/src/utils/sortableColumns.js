const ACTION_TITLES = new Set(['', 'Действия', 'Сменить статус']);

const columnValue = (record, column) => {
  if (typeof column.sortValue === 'function') return column.sortValue(record);
  if (!column.dataIndex) return '';
  const value = record[column.dataIndex];
  if (Array.isArray(value)) {
    return value
      .map((item) => item?.title || item?.role_name || item?.genre_name || item)
      .filter(Boolean)
      .join(', ');
  }
  if (value && typeof value === 'object') return '';
  return value ?? '';
};

const compareValues = (left, right) => {
  const empty = (value) => value === '' || value === null || value === undefined;
  if (empty(left) && empty(right)) return 0;
  if (empty(left)) return 1;
  if (empty(right)) return -1;

  if (typeof left === 'boolean' || typeof right === 'boolean') {
    return Number(Boolean(left)) - Number(Boolean(right));
  }

  const leftText = String(left).trim();
  const rightText = String(right).trim();
  const numeric = /^-?\d+(\.\d+)?$/;
  if (numeric.test(leftText) && numeric.test(rightText)) {
    return Number(leftText) - Number(rightText);
  }

  const leftDate = Date.parse(leftText);
  const rightDate = Date.parse(rightText);
  if (!Number.isNaN(leftDate) && !Number.isNaN(rightDate) && /\d{4}-\d{2}-\d{2}|T\d{2}:/.test(leftText)) {
    return leftDate - rightDate;
  }

  return leftText.localeCompare(rightText, 'ru', { numeric: true, sensitivity: 'base' });
};

const quietSorter = {
  showSorterTooltip: false,
  sortIcon: () => null,
};

export const withSorters = (columns = []) => columns.map((column) => {
  const title = typeof column.title === 'string' ? column.title.trim() : '';
  if (ACTION_TITLES.has(title)) return column;
  if (column.sorter) return { ...column, ...quietSorter };
  return {
    ...column,
    ...quietSorter,
    sorter: (left, right) => compareValues(columnValue(left, column), columnValue(right, column)),
    defaultSortOrder: title === 'ID' ? 'ascend' : undefined,
    sortDirections: ['ascend', 'descend'],
  };
});
