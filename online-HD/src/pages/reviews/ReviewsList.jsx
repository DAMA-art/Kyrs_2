import { useEffect, useState } from 'react';
import { Button, Popconfirm, Select, Space, message } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { getReviews, deleteReview } from '../../api/reviews.api';
import PageHeader from '../../components/common/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import DataTable from '../../components/common/DataTable';

const ReviewsList = () => {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [rating, setRating] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async (page = 1, limit = 20, filters = {}) => {
    const nextRating = filters.rating ?? rating;
    const nextSearch = filters.search ?? search;
    setLoading(true);
    try {
      const res = await getReviews({
        page,
        limit,
        rating: nextRating || undefined,
        search: nextSearch || undefined,
      });
      setData(res.data.data);
      setMeta(res.data.meta);
    } catch {
      message.error('Ошибка загрузки отзывов');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const columns = [
    { title: 'ID', dataIndex: 'review_id', width: 70 },
    { title: 'Контент', dataIndex: 'content_title' },
    { title: 'Пользователь', dataIndex: 'email' },
    { title: 'Оценка', dataIndex: 'rating', width: 90 },
    { title: 'Текст', dataIndex: 'review_text', ellipsis: true, render: (value) => value || '—' },
    {
      title: 'Действия',
      width: 80,
      render: (_, record) => (
        <Popconfirm
            title="Удалить отзыв?"
            onConfirm={async () => {
              await deleteReview(record.review_id);
              message.success('Отзыв удалён');
              load(meta.page, meta.limit);
            }}
          >
            <Button type="link" danger icon={<DeleteOutlined />} />
          </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Отзывы"
        extra={(
          <Space>
            <Select
              allowClear
              placeholder="Оценка"
              style={{ width: 120 }}
              value={rating || undefined}
              options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => ({ value: String(value), label: String(value) }))}
              onChange={(value) => {
                const next = value || '';
                setRating(next);
                load(1, meta.limit, { rating: next });
              }}
            />
            <SearchInput
              value={search}
              placeholder="Фильм или почта"
              onChange={(value) => {
                setSearch(value);
                load(1, meta.limit, { search: value });
              }}
            />
          </Space>
        )}
      />
      <DataTable
        columns={columns}
        dataSource={data}
        loading={loading}
        rowKey="review_id"
        pagination={meta}
        onChange={(pagination) => load(pagination.current, pagination.pageSize)}
      />
    </div>
  );
};

export default ReviewsList;
