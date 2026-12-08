import { Layout, Button, Space } from 'antd';
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/authStore';

const { Header: AntHeader } = Layout;

const Header = ({ collapsed, setCollapsed }) => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  return (
    <AntHeader className="admin-header">
      <Space>
        <Button
          type="text"
          icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          onClick={() => setCollapsed(!collapsed)}
        />
        {!user?.roles?.includes('marketer') && (
          <Button type="primary" onClick={() => navigate('/watch')}>На сайт</Button>
        )}
      </Space>
    </AntHeader>
  );
};

export default Header;
