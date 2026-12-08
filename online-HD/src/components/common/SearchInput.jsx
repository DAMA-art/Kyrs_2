import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

const SearchInput = ({ value, onChange, placeholder = 'Поиск...', style }) => {
  return (
    <Input
      allowClear
      prefix={<SearchOutlined />}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      style={{ width: 'min(280px, 100%)', ...style }}
    />
  );
};

export default SearchInput;