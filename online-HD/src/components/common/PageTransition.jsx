import { useLocation, useOutlet } from 'react-router-dom';

const routeKey = (pathname, groupAccount) => {
  if (groupAccount && pathname.startsWith('/watch/account')) return '/watch/account';
  return pathname;
};

const PageTransition = ({ groupAccount = false }) => {
  const location = useLocation();
  const outlet = useOutlet();

  return (
    <div key={routeKey(location.pathname, groupAccount)} className="page-transition">
      {outlet}
    </div>
  );
};

export default PageTransition;
