import { useEffect, useState } from 'react';
import { Button, Input, message } from 'antd';
import { getProtection, saveProtection } from '../../api/security.api';
import DataTable from '../../components/common/DataTable';
import SearchInput from '../../components/common/SearchInput';
import { AdminCard, AdminFrame } from '../../components/admin/AdminFrame';

const OBJECTS = ['Данные зрителя', 'Платёжные данные', 'Журнал аудита', 'Резервные копии'];
const STORAGE = [
  'Хранить не дольше срока оказания услуг',
  'Хранить в защищённом контуре',
  'Хранить 365 дней',
];
const PROTECTION = [
  'Шифрование и разграничение доступа',
  'Аудит доступа и резервное копирование',
  'Доступ только у администратора',
];

const ProtectionPage = () => {
  const [rows, setRows] = useState([]);
  const [object, setObject] = useState(OBJECTS[0]);
  const [storage, setStorage] = useState(STORAGE[0]);
  const [protection, setProtection] = useState(PROTECTION[0]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getProtection();
      setRows(response.data.data || []);
    } catch {
      message.error('Не удалось загрузить требования');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const response = await saveProtection({ object, storage, protection });
      setRows(response.data.data || []);
      message.success('Требование сохранено');
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось сохранить');
    } finally {
      setSaving(false);
    }
  };

  const visible = rows.filter((row) => `${row.object} ${row.storage} ${row.protection}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <AdminFrame kicker="Требования хранения" title="Защита данных">
      <AdminCard title="Защита и хранение данных" hint="Требования к объектам базы кинотеатра">
        <div className="admin-form-grid">
          <label>Объект
            <Input value={object} list="protection-objects" onChange={(event) => setObject(event.target.value)} />
          </label>
          <label>Хранение
            <Input value={storage} onChange={(event) => setStorage(event.target.value)} />
          </label>
          <label>Защита
            <Input value={protection} onChange={(event) => setProtection(event.target.value)} />
          </label>
        </div>
        <datalist id="protection-objects">
          {OBJECTS.map((item) => <option key={item} value={item} />)}
        </datalist>
        <div className="admin-form-actions">
          <Button type="primary" loading={saving} onClick={save}>Сохранить</Button>
        </div>
      </AdminCard>
      <AdminCard
        title="Список требований"
        hint="Поиск и сортировка по объектам защиты"
        extra={<span className="admin-count">{visible.length} из {rows.length}</span>}
      >
        <div className="admin-filters">
          <SearchInput value={search} placeholder="Объект, хранение, защита..." onChange={setSearch} />
          <Button onClick={() => setSearch('')}>Сбросить</Button>
        </div>
        <DataTable
          columns={[
            { title: '№', width: 70, render: (_, __, index) => index + 1 },
            { title: 'Объект', dataIndex: 'object' },
            { title: 'Хранение', dataIndex: 'storage' },
            { title: 'Защита', dataIndex: 'protection' },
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

export default ProtectionPage;
