import { Spin } from 'antd';

const Loading = ({ tip = 'Загрузка...' }) => {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: 200,
      }}
    >
      <Spin size="large" tip={tip} />
    </div>
  );
};

export default Loading;