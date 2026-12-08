import { useEffect, useState } from 'react';
import { Button, Select, Tag, message } from 'antd';
import { createKey, getKeys, revokeKey } from '../../api/security.api';
import DataTable from '../../components/common/DataTable';
import SearchInput from '../../components/common/SearchInput';
import { AdminCard, AdminFrame } from '../../components/admin/AdminFrame';

const POLICY = {
  admin: 'только администратор',
  staff: 'сотрудники с правом резервного копирования',
};

const EncryptionPage = () => {
  const [rows, setRows] = useState([]);
  const [algorithm, setAlgorithm] = useState('AES-256');
  const [policy, setPolicy] = useState('admin');
  const [status, setStatus] = useState('active');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getKeys();
      setRows(response.data.data || []);
    } catch {
      message.error('Не удалось загрузить ключи');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const generate = async () => {
    setSaving(true);
    try {
      const response = await createKey({ algorithm, policy });
      setRows(response.data.data || []);
      message.success('Ключ создан');
    } catch {
      message.error('Не удалось создать ключ');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (id) => {
    try {
      const response = await revokeKey(id);
      setRows(response.data.data || []);
      message.success('Ключ отозван');
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось отозвать ключ');
    }
  };

  const visible = rows.filter((row) => {
    const text = `${row.algorithm} ${POLICY[row.policy] || ''} ${row.status}`.toLowerCase();
    if (search && !text.includes(search.toLowerCase())) return false;
    if (filter && row.status !== filter) return false;
    return true;
  });

  return (
    <AdminFrame kicker="Ключи и криптография" title="Шифрование">
      <AdminCard title="Шифрование данных" hint="Пароли хранятся как bcrypt-хеш. Для копий базы используется отдельный ключ">
        <div className="admin-form-grid">
          <label>Алгоритм
            <Select value={algorithm} options={[{ value: 'bcrypt', label: 'bcrypt' }, { value: 'AES-256', label: 'AES-256' }]} onChange={setAlgorithm} />
          </label>
          <label>Политика доступа
            <Select value={policy} options={[{ value: 'admin', label: POLICY.admin }, { value: 'staff', label: POLICY.staff }]} onChange={setPolicy} />
          </label>
          <label>Статус
            <Select value={status} options={[{ value: 'active', label: 'Активен' }]} onChange={setStatus} />
          </label>
        </div>
        <div className="admin-form-actions">
          <Button type="primary" loading={saving} onClick={generate}>Сгенерировать ключ</Button>
        </div>
      </AdminCard>
      <AdminCard
        title="Управление ключами"
        hint="Список ключей с фильтром и сортировкой"
        extra={<span className="admin-count">{visible.length} из {rows.length}</span>}
      >
        <div className="admin-filters">
          <SearchInput value={search} placeholder="Алгоритм, политика..." onChange={setSearch} />
          <Select
            allowClear
            placeholder="Все статусы"
            value={filter || undefined}
            options={[{ value: 'active', label: 'Активен' }, { value: 'revoked', label: 'Отозван' }]}
            onChange={(value) => setFilter(value || '')}
          />
          <Button onClick={() => { setSearch(''); setFilter(''); }}>Сбросить</Button>
        </div>
        <DataTable
          columns={[
            { title: '№', width: 70, render: (_, __, index) => index + 1 },
            { title: 'Алгоритм', dataIndex: 'algorithm' },
            {
              title: 'Статус',
              dataIndex: 'status',
              render: (value) => <Tag className={value === 'active' ? 'admin-pill admin-pill-on' : 'admin-pill admin-pill-off'}>{value === 'active' ? 'Активен' : 'Отозван'}</Tag>,
            },
            { title: 'Политика', dataIndex: 'policy', render: (value) => POLICY[value] || value },
            { title: 'Создан', dataIndex: 'createdAt', render: (value) => (value ? new Date(value).toLocaleString('ru-RU') : '—') },
            {
              title: '',
              width: 120,
              render: (_, record) => (
                record.status === 'active'
                  ? <Button type="link" onClick={() => revoke(record.id)}>Отозвать</Button>
                  : '—'
              ),
            },
          ]}
          dataSource={visible}
          loading={loading}
          rowKey="id"
          pagination={false}
        />
      </AdminCard>
    </AdminFrame>
  );
};

export default EncryptionPage;
