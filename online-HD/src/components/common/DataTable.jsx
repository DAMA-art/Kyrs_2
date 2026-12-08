import { Table } from 'antd';
import { withSorters } from '../../utils/sortableColumns';

const DataTable = ({
  columns,
  dataSource,
  loading = false,
  pagination,
  onChange,
  rowKey = 'id',
  ...rest
}) => {
  const handleChange = (page, filters, sorter, extra) => {
    if (extra?.action === 'sort') return;
    onChange?.(page, filters, sorter, extra);
  };

  return (
    <Table
      columns={withSorters(columns)}
      dataSource={dataSource}
      loading={loading}
      rowKey={rowKey}
      pagination={
        pagination
          ? {
              current: pagination.page,
              pageSize: pagination.limit,
              total: pagination.total,
              showSizeChanger: true,
              showTotal: (total) => `Всего: ${total}`,
            }
          : false
      }
      onChange={handleChange}
      scroll={{ x: 'max-content' }}
      {...rest}
      showSorterTooltip={false}
    />
  );
};

export default DataTable;