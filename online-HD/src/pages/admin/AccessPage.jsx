import { useEffect, useMemo, useState } from 'react';
import { Button, Checkbox, Select, message } from 'antd';
import { getAccess, saveAccess } from '../../api/security.api';
import DataTable from '../../components/common/DataTable';
import SearchInput from '../../components/common/SearchInput';
import { AdminCard, AdminFrame } from '../../components/admin/AdminFrame';

const AccessPage = () => {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [grants, setGrants] = useState({});
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getAccess();
      const payload = response.data.data;
      setRoles(payload.roles || []);
      setPermissions(payload.permissions || []);
      setGrants(payload.grants || {});
      setRole((current) => current || payload.roles?.[0]?.role_code || '');
    } catch {
      message.error('Не удалось загрузить права');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const selected = grants[role] || [];
  const roleName = roles.find((item) => item.role_code === role)?.role_name || 'сотрудника';

  const rows = useMemo(() => permissions.filter((item) => {
    const enabled = selected.includes(item.code);
    if (search && !item.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (status === 'on' && !enabled) return false;
    if (status === 'off' && enabled) return false;
    return true;
  }), [permissions, selected, search, status]);

  const toggle = (code, checked) => {
    setGrants((current) => {
      const next = new Set(current[role] || []);
      if (checked) next.add(code);
      else next.delete(code);
      return { ...current, [role]: [...next] };
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveAccess({ role, codes: grants[role] || [] });
      message.success('Права сохранены');
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось сохранить права');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { title: 'Право', dataIndex: 'name' },
    {
      title: 'Статус',
      width: 120,
      render: (_, record) => (selected.includes(record.code) ? 'Вкл.' : 'Выкл.'),
    },
    {
      title: '',
      width: 80,
      render: (_, record) => (
        <Checkbox
          checked={selected.includes(record.code)}
          onChange={(event) => toggle(record.code, event.target.checked)}
        />
      ),
    },
  ];

  return (
    <AdminFrame
      kicker="Доступ сотрудников"
      title="Права"
      hint={`Роль «${roleName}»: отметьте права и сохраните. Сортировка — по заголовкам столбцов.`}
    >
      <AdminCard
        title="Права доступа"
        extra={<span className="admin-count">Показано {rows.length} · включено {selected.length} из {permissions.length}</span>}
      >
        <div className="admin-filters">
          <Select
            value={role || undefined}
            placeholder="Роль"
            options={roles.map((item) => ({ value: item.role_code, label: item.role_name }))}
            onChange={setRole}
          />
          <SearchInput value={search} placeholder="Найти право..." onChange={setSearch} />
          <Select
            allowClear
            placeholder="Все права"
            value={status || undefined}
            options={[
              { value: 'on', label: 'Включённые' },
              { value: 'off', label: 'Выключенные' },
            ]}
            onChange={(value) => setStatus(value || '')}
          />
          <Button onClick={() => { setSearch(''); setStatus(''); }}>Сбросить</Button>
        </div>
        <DataTable
          columns={columns}
          dataSource={rows}
          loading={loading}
          rowKey="code"
          pagination={false}
        />
        <Button type="primary" loading={saving} onClick={save} style={{ marginTop: 16 }}>
          Сохранить
        </Button>
      </AdminCard>
    </AdminFrame>
  );
};

export default AccessPage;
