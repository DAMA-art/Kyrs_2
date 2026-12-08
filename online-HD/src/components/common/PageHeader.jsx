import { Button, Space, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';

const { Title } = Typography;

const PageHeader = ({ title, onAdd, addText = 'Добавить', extra }) => {
  return (
    <div className="admin-page-head">
      <Title level={3} className="admin-page-title">
        {title}
      </Title>
      <Space>
        {extra}
        {onAdd && (
          <Button type="primary" icon={<PlusOutlined />} onClick={onAdd}>
            {addText}
          </Button>
        )}
      </Space>
    </div>
  );
};

export default PageHeader;